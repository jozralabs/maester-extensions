import type { DnsAnswer, DnsType } from '@maester/api'
import { ask, askOnce, failed, lines, missing, unread, values } from './dns.ts'
import * as mail from './mail.ts'
import { unknown, type Check } from './mail.ts'
import { dnsService, mailService, servicesInTxt } from './services.ts'

// What a domain's public DNS says about its mail, its DNSSEC and the services it uses. The organization's own servers aren't
// contacted here: every answer comes from public DNS.

/** Where the well-known mail services keep their keys. DNS can't list the names a domain uses. */
const SELECTORS = ['selector1', 'selector2', 'google', 'default', 'dkim', 'mail', 'k1', 'k2', 'k3', 's1', 's2', 'mimecast20190104', 'proofpoint', 'zoho', 'fm1', 'protonmail']
// Enough to pass the limit of ten, whatever the record says.
const MOST_SPF_READS = 24
/** No real name is deeper. */
const MOST_PARENTS = 5
const MICROSOFT_NAMES = ['autodiscover', 'enterpriseregistration', 'enterpriseenrollment', 'lyncdiscover', 'sip', 'msoid']
const MICROSOFT_HOST = /(^|\.)(outlook\.com|office365\.(com|us)|onmicrosoft\.com|microsoftonline(-p)?\.(com|net|us)|windows\.net)$/
/** The commercial cloud and GCC, China, then GCC High and DoD. */
const TEAMS_HOST = /\.(lync\.com|lync\.cn|skypeforbusiness\.us)$/
const TENANT_NAME = /(?:^|\.)([a-z0-9]{1,27})\.(?:onmicrosoft\.(?:com|us)|[a-z]-v1\.dkim\.mail\.microsoft)$/

export interface DomainReport {
  domain: string
  /** null: DNS didn't say. */
  exists: boolean | null
  /** The service that receives the mail, or its host when we have no name for it. */
  mail: string | null
  /** Exchange Online accepts mail for it. null: can't be told. */
  exchangeOnline: boolean | null
  dnsHost: string | null
  /** Services whose proof of ownership is in its TXT records. */
  services: string[]
  /** The records that point to Teams, each as a line. null: DNS didn't say. */
  teams: string[] | null
  /** The records that point Windows to Intune by a person's email address. null: DNS didn't say. */
  intune: string[] | null
  /** The logo for mail apps; null when it has none. */
  bimi: mail.BrandLogo | null
  /** What DNS gave no answer about, so its absence above says nothing. */
  unanswered: ('mail' | 'dnsHost' | 'services' | 'bimi')[]
  checks: Check[]
  /** Names that may be the tenant's .onmicrosoft.com one, as its records give them away. */
  tenantNames: string[]
}

/** The domain and its parents, without the top-level one. */
export function selfAndParents(domain: string): string[] {
  const labels = domain.split('.')
  return Array.from({ length: Math.min(labels.length - 1, MOST_PARENTS) }, (_, skip) => labels.slice(skip).join('.'))
}

/** The records of the domain, or of the nearest parent that has any. */
async function nearest(domain: string, type: DnsType): Promise<{ answer: DnsAnswer; at: string }> {
  const names = selfAndParents(domain)
  const answers = await Promise.all(names.map((name) => ask(name, type)))
  const index = answers.findIndex((answer) => unread(answer) || answer.records.length > 0)
  return { answer: answers[Math.max(index, 0)]!, at: names[Math.max(index, 0)]! }
}

async function findDmarc(domain: string): Promise<{ records: string[] | null; at: string | null }> {
  const names = selfAndParents(domain)
  const answers = await Promise.all(names.map((name) => ask(`_dmarc.${name}`, 'TXT')))
  for (const [index, answer] of answers.entries()) {
    if (unread(answer)) return { records: null, at: null }
    const records = values(answer).filter((value) => /^v=DMARC1/i.test(value))
    if (records.length > 0) return { records, at: names[index]! }
  }
  return { records: [], at: null }
}

/** Follows the record as a receiver does, and counts the lookups it takes. */
export async function countSpf(record: string): Promise<mail.SpfCount> {
  let lookups = 0
  let redirectAll: string | null = null
  const empty: string[] = []
  const noAnswer: string[] = []
  const seen = new Set<string>()
  const queue = [{ record, redirected: true }]
  for (let next = queue.shift(); next && lookups < MOST_SPF_READS; next = queue.shift()) {
    const terms = mail.spfTerms(next.record)
    const all = mail.allOf(terms)
    if (next.redirected) redirectAll = all ?? redirectAll
    // Nothing after "all" is read, and with one a redirect isn't followed.
    for (const term of (all ? terms.slice(0, terms.indexOf(all)) : terms).map((item) => item.replace(/^[-+~?]/, ''))) {
      const name = term.split(/[:/=]/)[0]!.toLowerCase()
      if (['a', 'mx', 'ptr', 'exists'].includes(name)) lookups++
      else if (name === 'include' || (name === 'redirect' && !all)) {
        lookups++
        const target = term.slice(name.length + 1).replace(/\.$/, '').toLowerCase()
        // A name with a macro depends on the message.
        if (!target || target.includes('%') || seen.has(target) || lookups > MOST_SPF_READS) continue
        seen.add(target)
        const answer = await ask(target, 'TXT')
        const found = values(answer).find(mail.isSpf)
        if (unread(answer)) noAnswer.push(target)
        else if (!found) empty.push(target)
        else queue.push({ record: found, redirected: next.redirected && name === 'redirect' })
      }
    }
  }
  return { lookups, redirectAll, empty, unread: noAnswer }
}

const ALGORITHMS: Record<string, string> = { 8: 'RSA with SHA-256', 10: 'RSA with SHA-512', 13: 'ECDSA P-256', 14: 'ECDSA P-384', 15: 'Ed25519', 16: 'Ed448' }

/** `ds` is the DS record of the zone the domain is in. */
async function dnssec(domain: string, soa: DnsAnswer, ds: DnsAnswer): Promise<Check> {
  const base = { id: 'dnssec', title: 'DNSSEC', records: lines(ds) }
  if (failed(soa)) {
    // It answers once DNSSEC is left out, so DNSSEC is what fails.
    const open = await askOnce(domain, 'SOA', true)
    if (open.status !== 0) return unknown(base.id, base.title)
    return {
      ...base,
      status: 'bad',
      summary: "DNSSEC is broken, so resolvers that check it can't find this domain at all.",
      advice: `Compare the DS record at your registrar with the keys at your DNS host, and correct or remove it.${soa.comment ? ` The DNS service says: ${soa.comment}` : ''}`,
    }
  }
  if (unread(soa)) return unknown(base.id, base.title)
  if (soa.secure) {
    // The first two numbers of a DS record are the key's tag and its algorithm.
    const algorithms = [...new Set(values(ds).map((value) => value.split(' ')[1] ?? ''))]
    const names = algorithms.map((number) => ALGORITHMS[number]).filter(Boolean)
    return algorithms.some((number) => number === '5' || number === '7')
      ? { ...base, status: 'warning', summary: 'The domain is signed, with keys that use SHA-1.', advice: 'Move to algorithm 13 (ECDSA P-256).' }
      : { ...base, status: 'good', summary: `The domain is signed, and the signature holds.${names.length > 0 ? ` Its keys use ${names.join(' and ')}.` : ''}` }
  }
  return base.records.length > 0
    ? {
        ...base,
        status: 'warning',
        summary: "The registry says the domain is signed, but its answers couldn't be checked.",
        advice: 'Look at the DS record at your registrar and the signing at your DNS host.',
      }
    : {
        ...base,
        status: 'warning',
        summary: "The domain isn't signed, so a forged DNS answer can't be told from a real one.",
        advice: 'Turn on DNSSEC at your DNS host, then add the DS record it shows at your registrar.',
      }
}

function caa(answer: DnsAnswer): Check {
  const base = { id: 'caa', title: 'Certificate issuers (CAA)', records: lines(answer) }
  if (unread(answer)) return unknown(base.id, base.title)
  if (base.records.length === 0)
    return { ...base, status: 'info', summary: 'Any certificate authority may issue certificates for this domain.', advice: 'Add CAA records that name the ones you use.' }
  // `issue ";"` lets nobody. A record that only says where to report (iodef) limits nobody.
  const issue = values(answer).flatMap((value) => /\bissue(?:wild)?\s+"?([^";]*)/i.exec(value)?.[1]?.trim() ?? [])
  const issuers = [...new Set(issue.filter(Boolean))]
  if (issue.length === 0) return { ...base, status: 'info', summary: 'The CAA records name no certificate authority, so any may issue certificates.', advice: 'Add an issue record for each one you use.' }
  return { ...base, status: 'good', summary: issuers.length === 0 ? 'No certificate authority may issue certificates for this domain.' : `Only ${issuers.join(', ')} may issue certificates.` }
}

function nameServers(answer: DnsAnswer): Check {
  const hosts = values(answer)
  const base = { id: 'ns', title: 'Name servers', records: lines(answer) }
  if (unread(answer)) return unknown(base.id, base.title)
  if (hosts.length === 0) return { ...base, status: 'bad', summary: 'The domain has no name servers.', advice: 'Check that the domain is registered and set up at your DNS host.' }
  if (hosts.length === 1) return { ...base, status: 'warning', summary: 'There is only one name server. When it stops, so does the domain.', advice: 'Add a second one.' }
  const names = [...new Set(hosts.map(dnsService).filter(Boolean))]
  return { ...base, status: 'good', summary: `${hosts.length} name servers${names.length > 0 ? ` at ${names.join(' and ')}` : ''}.` }
}

interface Pointer {
  name: string
  target: string
  answered: boolean
}

const TEAMS = 'Teams and Skype for Business'
const INTUNE = 'Intune enrollment'
const NAMES_OF: Record<string, string[]> = { [TEAMS]: ['lyncdiscover', 'sip'], [INTUNE]: ['enterpriseenrollment'] }

function useOf(target: string): string | null {
  if (target.startsWith('enterpriseregistration.')) return 'device registration'
  if (target.startsWith('enterpriseenrollment') || target.endsWith('.manage.microsoft.com')) return INTUNE
  if (TEAMS_HOST.test(target)) return TEAMS
  if (!MICROSOFT_HOST.test(target)) return null
  return target.startsWith('autodiscover') ? 'Outlook setup' : 'sign-in'
}

function microsoft(domain: string, texts: string[], pointers: { name: string; target: string }[]): Check {
  const uses = new Set<string>()
  const records: string[] = []
  for (const text of texts.filter((value) => /^MS=/i.test(value))) {
    uses.add('domain verified with Microsoft')
    records.push(`${domain} TXT ${text}`)
  }
  for (const { name, target } of pointers) {
    const use = useOf(target)
    if (!use) continue
    uses.add(use)
    records.push(`${name} CNAME ${target}`)
  }
  return { id: 'microsoft', title: 'Microsoft 365 records', status: 'info', summary: uses.size === 0 ? 'None found.' : `Found records for: ${[...uses].join(', ')}.`, records }
}

/** The CNAME records for one use, as lines; null when there is none and DNS didn't answer for one. */
function pointing(pointers: Pointer[], use: string): string[] | null {
  const found = pointers.filter(({ target }) => useOf(target) === use).map(({ name, target }) => `${name} CNAME ${target}`)
  return found.length === 0 && pointers.some(({ name, answered }) => !answered && NAMES_OF[use]!.some((label) => name.startsWith(`${label}.`))) ? null : found
}

/** The mail servers, the one senders try first at the start: DNS gives them in any order. */
const mailHosts = (mx: DnsAnswer) =>
  values(mx)
    .map((value) => value.split(' '))
    .map(([preference, host = '']) => ({ preference: Number(preference), host: host.replace(/\.$/, '') }))
    .filter(({ host }) => host)
    .sort((a, b) => a.preference - b.preference || a.host.localeCompare(b.host))
    .map(({ host }) => host)

/** The few answers a table of domains needs: who receives the mail, SPF, DMARC and DNSSEC. */
export type DomainSummary = Pick<DomainReport, 'domain' | 'exists' | 'mail' | 'checks'>

async function basics(domain: string) {
  const [soa, mx, txt, ns, dmarc] = await Promise.all([askOnce(domain, 'SOA'), ask(domain, 'MX'), ask(domain, 'TXT'), nearest(domain, 'NS'), findDmarc(domain)])
  const hosts = mailHosts(mx)
  const receives = hosts.length > 0
  const provider = hosts[0] ? mailService(hosts[0]) : null
  const spf = unread(txt) ? null : values(txt).filter(mail.isSpf)
  // DNSSEC is set for a whole zone, and the zone is where the name servers are.
  const [count, ds] = await Promise.all([spf?.length === 1 ? countSpf(spf[0]!) : { lookups: 0, redirectAll: null, empty: [], unread: [] }, ask(ns.at, 'DS')])
  return {
    mx,
    txt,
    ns: ns.answer,
    hosts,
    receives,
    provider,
    exists: unread(soa) && unread(mx) ? null : !missing(soa) || receives,
    spf: mail.spf(spf, domain, count, receives),
    dmarc: mail.dmarc(dmarc.records, domain, dmarc.at, receives),
    dnssec: await dnssec(domain, soa, ds),
  }
}

export async function summarize(domain: string): Promise<DomainSummary> {
  const found = await basics(domain)
  return { domain, exists: found.exists, mail: found.provider ?? found.hosts[0] ?? null, checks: found.exists === false ? [] : [found.spf, found.dmarc, found.dnssec] }
}

export async function reportOn(domain: string): Promise<DomainReport> {
  const [found, caaAnswer, dkim, sts, stsHost, tls, bimi, pointers, exchange] = await Promise.all([
    basics(domain),
    nearest(domain, 'CAA'),
    Promise.all(SELECTORS.map(async (selector) => ({ selector, answer: await ask(`${selector}._domainkey.${domain}`, 'TXT') }))),
    ask(`_mta-sts.${domain}`, 'TXT'),
    ask(`mta-sts.${domain}`, 'A'),
    ask(`_smtp._tls.${domain}`, 'TXT'),
    ask(`default._bimi.${domain}`, 'TXT'),
    Promise.all(
      MICROSOFT_NAMES.map(async (name): Promise<Pointer> => {
        const answer = await ask(`${name}.${domain}`, 'CNAME')
        return { name: `${name}.${domain}`, target: values(answer)[0] ?? '', answered: !unread(answer) }
      }),
    ),
    // A name with a hyphen gets a longer address that can't be worked out from the domain.
    domain.includes('-') ? null : ask(`${domain.replaceAll('.', '-')}.mail.protection.outlook.com`, 'A'),
  ])
  const { hosts, receives, provider } = found
  const microsoftMail = provider?.startsWith('Exchange Online') ?? false
  const exchangeOnline = microsoftMail ? true : exchange && !unread(exchange) ? exchange.records.length > 0 : null
  const texts = values(found.txt)
  const servers = values(found.ns)
  return {
    domain,
    exists: found.exists,
    mail: provider ?? hosts[0] ?? null,
    exchangeOnline,
    dnsHost: servers.map(dnsService).find(Boolean) ?? servers[0] ?? null,
    services: servicesInTxt(texts),
    teams: pointing(pointers, TEAMS),
    intune: pointing(pointers, INTUNE),
    bimi: mail.brandLogo(bimi),
    unanswered: (
      [
        ['mail', found.mx],
        ['dnsHost', found.ns],
        ['services', found.txt],
        ['bimi', bimi],
      ] as const
    ).flatMap(([what, answer]) => (unread(answer) ? [what] : [])),
    checks: [
      mail.mx(found.mx, hosts, provider, exchangeOnline),
      found.spf,
      mail.dkim(dkim, microsoftMail),
      found.dmarc,
      found.dnssec,
      mail.mtaSts(sts, stsHost, domain, receives),
      mail.dane(receives ? await ask(`_25._tcp.${hosts[0]}`, 'TLSA') : null, hosts[0] ?? null),
      mail.tlsReports(tls),
      mail.bimi(bimi),
      caa(caaAnswer.answer),
      nameServers(found.ns),
      microsoft(domain, texts, pointers),
    ],
    // The key's own CNAME, and where Autodiscover points: selector1-contoso-com._domainkey.contoso.onmicrosoft.com.
    tenantNames: [...new Set([...dkim.map(({ answer }) => answer.alias ?? ''), ...pointers.map(({ target }) => target)].flatMap((target) => TENANT_NAME.exec(target)?.[1] ?? []))],
  }
}
