import { graph, lookup, type TenantDetails } from '@maester/api'
import { ask, missing, unread } from './dns.ts'
import { reportOn, summarize, type DomainReport, type DomainSummary } from './domain.ts'
import type { Asked } from './input.ts'
import type { Check } from './mail.ts'
import { federationService } from './services.ts'

export type { TenantDetails }

/** How a domain signs in, in words, with the service's name. null: Microsoft didn't say. */
export function signIn(tenant: Pick<TenantDetails, 'federated' | 'federationServer' | 'federationUrl'>): string | null {
  if (tenant.federated == null) return null
  if (!tenant.federated) return 'Managed by Microsoft Entra ID'
  const service = federationService(tenant.federationUrl ?? tenant.federationServer)
  if (!service) return `Federated with ${tenant.federationServer ?? 'another service'}`
  return `Federated with ${service}${tenant.federationServer ? ` (${tenant.federationServer})` : ''}`
}

/** The same for a table, where a row has little room. */
export const signInShort = (tenant: Parameters<typeof signIn>[0]) =>
  tenant.federated == null ? null : tenant.federated ? `Federated with ${federationService(tenant.federationUrl ?? tenant.federationServer) ?? tenant.federationServer ?? 'another service'}` : 'Managed'

const CLOUDS = { global: 'Commercial', gcc: 'US Government (GCC)', gccHigh: 'US Government (GCC High)', dod: 'US Government (DoD)', china: 'China (21Vianet)' }
export const cloudName = (cloud: TenantDetails['cloud']) => (cloud ? CLOUDS[cloud] : null)

const REGIONS: Record<string, string> = { NA: 'North America', EU: 'Europe', AS: 'Asia Pacific', OC: 'Oceania', SA: 'South America', AF: 'Africa', ME: 'Middle East', WW: 'Worldwide', USGOV: 'US Government' }
export const regionName = (region: string | null | undefined) => (region ? (REGIONS[region.toUpperCase()] ?? region) : null)

/** What the tenant's own .onmicrosoft.com name leads to. */
export interface Workloads {
  initialDomain: string | null
  /** false: it has none. null: can't be told. */
  sharePoint: string | false | null
  /** null: can't be told. */
  defenderForIdentity: boolean | null
  cloudSync: boolean | null
}

/** Names worth a try as the tenant's .onmicrosoft.com one. */
export function namesFor(domain: string | null, organization: string | null | undefined): string[] {
  const words = (organization ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  const names = [domain?.split('.')[0]!.replaceAll('-', ''), words.join(''), words[0], words.length > 2 ? words.slice(0, 2).join('') : undefined]
  return [...new Set(names.filter((name): name is string => !!name && name.length > 2 && name.length < 28))]
}

/** Each name counts only when Microsoft says it is the same tenant, so the answer is never a guess. */
export async function initialDomain(tenant: TenantDetails, domain: string | null, seen: string[]): Promise<string | null> {
  if (tenant.state !== 'found' || !tenant.tenantId) return null
  const suffix = tenant.cloud === 'gccHigh' || tenant.cloud === 'dod' ? '.onmicrosoft.us' : '.onmicrosoft.com'
  if (domain?.endsWith(suffix) && domain.split('.').length === 3) return domain
  const names = [...new Set([...seen, ...namesFor(domain, tenant.name)])].slice(0, 6).map((name) => name + suffix)
  const answers = await Promise.all(names.map((name) => lookup.tenant(name).catch(() => null)))
  return names.find((_, index) => answers[index]?.tenantId?.toLowerCase() === tenant.tenantId!.toLowerCase()) ?? null
}

export async function workloads(tenant: TenantDetails, domain: string | null, seen: string[]): Promise<Workloads> {
  const initial = await initialDomain(tenant, domain, seen)
  const found: Workloads = { initialDomain: initial, sharePoint: null, defenderForIdentity: null, cloudSync: null }
  if (!initial) return found
  const sync = lookup.cloudSync(initial).catch(() => null)
  // Both addresses are the commercial cloud's.
  if (initial.endsWith('.onmicrosoft.com')) {
    const name = initial.slice(0, -'.onmicrosoft.com'.length)
    const [defender, sharePoint] = await Promise.all([ask(`${name}.atp.azure.com`, 'A'), ask(`${name}.sharepoint.com`, 'A')]).catch(() => [null, null])
    found.defenderForIdentity = unread(defender) ? null : !missing(defender)
    found.sharePoint = unread(sharePoint) ? null : !missing(sharePoint) && `${name}.sharepoint.com`
  }
  found.cloudSync = (await sync)?.on ?? null
  return found
}

export const adminCenter = (sharePoint: string) => sharePoint.replace('.sharepoint.', '-admin.sharepoint.')

export interface Found {
  asked: Asked
  tenant: TenantDetails | null
  /** The domain the DNS answers are about; null for an ID. */
  domain: string | null
  /** Why something could not be looked up. */
  problem?: string
  dnsProblem?: string
  report?: DomainReport
  summary?: DomainSummary
  workloads?: Workloads
  /** Whether the sign-in name is offered a certificate. */
  certificateSignIn?: boolean | null
  /** What its AD FS server shows, once the person asked for it. */
  adfs?: Check[]
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Everything about one value. `step` gets what is known each time more arrives. */
export async function find(asked: Asked, step: (found: Found) => void): Promise<Found> {
  let found: Found = { asked, tenant: null, domain: asked.kind === 'id' ? null : asked.value }
  const add = (more: Partial<Found>) => step((found = { ...found, ...more }))
  const tenant = lookup.details(asked.value).then(
    (details) => (add({ tenant: details }), details),
    (error) => (add({ problem: messageOf(error) }), null),
  )
  const report = found.domain
    ? reportOn(found.domain).then(
        (result) => (add({ report: result }), result),
        (error) => (add({ dnsProblem: messageOf(error) }), null),
      )
    : null
  const certificate = asked.signInName ? lookup.certificateSignIn(asked.signInName).then(({ on }) => add({ certificateSignIn: on }), () => {}) : null
  const [details, dns] = await Promise.all([tenant, report, certificate])
  if (details?.state === 'found') add({ workloads: await workloads(details, found.domain, dns?.tenantNames ?? []) })
  return found
}

/** What a row of a table shows. */
export async function findShort(asked: Asked): Promise<Found> {
  const domain = asked.kind === 'id' ? null : asked.value
  const [tenant, summary] = await Promise.allSettled([lookup.details(asked.value), domain ? summarize(domain) : Promise.resolve(undefined)])
  return {
    asked,
    domain,
    tenant: tenant.status === 'fulfilled' ? tenant.value : null,
    problem: tenant.status === 'rejected' ? messageOf(tenant.reason) : undefined,
    summary: summary.status === 'fulfilled' ? summary.value : undefined,
    dnsProblem: summary.status === 'rejected' ? messageOf(summary.reason) : undefined,
  }
}

/** Runs `work` on each item, a few at a time. */
export async function inTurn<T>(items: T[], atOnce: number, work: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(atOnce, items.length) }, async () => {
      for (let index = next++; index < items.length; index = next++) await work(items[index]!, index)
    }),
  )
}

/** The domains of a tenant that is connected in Maester Pro, from Microsoft Graph. */
export async function domainsFromGraph(tenantId: string): Promise<string[]> {
  const domains = await graph.all<{ id: string; isVerified?: boolean }>('/domains?$select=id,isVerified', { tenantId })
  return domains.filter(({ isVerified }) => isVerified !== false).map(({ id }) => id.toLowerCase()).sort()
}
