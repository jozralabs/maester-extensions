// Types for @maester/api. The guide is GUIDE.md.

export type MaesterPlace = 'page' | 'run' | 'tenant'

export interface MaesterContext {
  /** Where it was opened. */
  view: MaesterPlace
  /** The command's name, from package.json. */
  command: string | null
  /** The tenant of the run or tenant it was opened on; null on a page. */
  tenantId: string | null
  runId: string | null
}

export interface MaesterTheme {
  dark: boolean
  colors: Record<string, string>
}

export interface MaesterTenant {
  id: string
  name: string
  domain: string | null
  entraTenantId: string | null
  environment: string | null
  tags: string[]
}

export interface MaesterRun {
  id: string
  tenantId: string
  status: string
  queuedAt: string
  startedAt: string | null
  endedAt: string | null
  [property: string]: unknown
}

export interface MaesterLatestResult {
  testId: string
  title: string
  result: string
  severity?: string | null
  [property: string]: unknown
}

export interface MaesterSnapshot {
  id: string
  takenAt: string
  [property: string]: unknown
}

export interface TenantOption {
  /** Which tenant. On a run or a tenant it is that one; on a page, pass one from tenants(). */
  tenantId?: string
}

export interface GraphOptions extends TenantOption {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
}

export interface GraphPage<T> {
  value?: T[]
  '@odata.nextLink'?: string
  [property: string]: unknown
}

export interface GraphBatchRequest {
  id?: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** Under the version, such as /users?$top=5. */
  url: string
  body?: unknown
}

/** Reads every tenant the extension may use; the answer is one row per tenant. Reads only. */
export interface EveryTenant {
  tenants: 'all'
}

/** One tenant's answer to a read sent with tenants: 'all'. A tenant that can't answer says why instead of failing the read. */
export interface TenantRow<T> {
  tenantId: string
  tenantName: string
  state: 'ok' | 'needsApproval' | 'needsSignIn' | 'error'
  result?: T
  /** needsApproval: the Graph permissions this tenant's sign-in is missing. */
  missing?: string[]
  error?: string
}

export type BatchAnswer = { responses: { id: string; status: number; body?: any }[] }

export interface GraphApi {
  <T = any>(path: string, options?: GraphOptions): Promise<T>
  get<T = any>(path: string, options?: TenantOption): Promise<T>
  get<T = any>(path: string, options: EveryTenant): Promise<TenantRow<T>[]>
  all<T = any>(path: string, options?: TenantOption): Promise<T[]>
  all<T = any>(path: string, options: EveryTenant): Promise<TenantRow<T[]>[]>
  batch(requests: GraphBatchRequest[], options?: TenantOption): Promise<BatchAnswer>
  batch(requests: GraphBatchRequest[], options: EveryTenant): Promise<TenantRow<BatchAnswer>[]>
  post<T = any>(path: string, body?: unknown, options?: TenantOption): Promise<T>
  put<T = any>(path: string, body?: unknown, options?: TenantOption): Promise<T>
  patch<T = any>(path: string, body?: unknown, options?: TenantOption): Promise<T>
  delete<T = any>(path: string, options?: TenantOption): Promise<T>
}

export declare const context: () => Promise<MaesterContext>
/** Permission: tenants. */
export declare const tenants: () => Promise<MaesterTenant[]>
/** Permission: results. */
export declare const runs: { (options?: TenantOption): Promise<MaesterRun[]>; (options: EveryTenant): Promise<TenantRow<MaesterRun[]>[]> }
/** Permission: results. A run's results file, without this computer's name, the sign-in or the settings. */
export declare const results: (runId?: string) => Promise<any>
/** Permission: results. */
export declare const latestResults: {
  (options?: TenantOption): Promise<MaesterLatestResult[]>
  (options: EveryTenant): Promise<TenantRow<MaesterLatestResult[]>[]>
}
/** Permission: snapshots. */
export declare const snapshots: { (options?: TenantOption): Promise<MaesterSnapshot[]>; (options: EveryTenant): Promise<TenantRow<MaesterSnapshot[]>[]> }
export declare const snapshot: (snapshotId: string, options?: TenantOption) => Promise<any>
/** Permission: send:<host>, or send for a host that is only known later. The person allows each of those the first time. */
export declare const send: (
  url: string,
  options?: { method?: 'GET' | 'POST'; headers?: Record<string, string>; body?: string },
) => Promise<{ status: number; body: string }>
/** Permission: saveFile. .csv, .docx, .json, .md, .pdf, .png, .pptx, .txt or .xlsx, up to 50 MB. */
export declare const saveFile: (name: string, data: BlobPart) => Promise<void>
/** Permission: settings. One JSON object of up to 64 KB. */
export declare const settings: { get<T = Record<string, unknown>>(): Promise<T>; set(value: Record<string, unknown>): Promise<void> }
export type SqlParams = unknown[] | Record<string, unknown>

/** Permission: store. The extension's own SQL database (SQLite), up to 100 MB, kept through updates and removed with it. */
export declare const store: {
  query<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T[]>
  exec(sql: string, params?: SqlParams): Promise<{ changes: number; lastInsertRowid: number }>
  /** All of them in one transaction, or none. */
  batch(statements: { sql: string; params?: SqlParams }[]): Promise<{ changes: number; lastInsertRowid: number }>
  /** Step N runs once, when the database is at version N - 1. Add steps; never change one that has shipped. */
  migrate(steps: string[]): Promise<{ from: number; to: number }>
}

/** Permission: backups. Read only: an extension never starts, restores or deletes a backup. */
export declare const backups: {
  list(options?: TenantOption): Promise<any[]>
  list(options: EveryTenant): Promise<TenantRow<any[]>[]>
  changes(options?: TenantOption & { days?: number }): Promise<any[]>
  changes(options: EveryTenant & { days?: number }): Promise<TenantRow<any[]>[]>
  objects(backupId: string, options?: TenantOption & { type?: string }): Promise<any[]>
  object(sha256: string, options?: TenantOption): Promise<any>
  /** Two backups; comparing with the tenant now is done in Desktop. */
  compare(fromBackupId: string, toBackupId: string, options?: TenantOption): Promise<any>
}

/** What Microsoft says publicly about a tenant. Only state is set unless it was found. */
export interface TenantDetails {
  /** personal: a domain of Microsoft's own personal accounts, such as outlook.com. unavailable: Microsoft didn't answer. */
  state: 'found' | 'notFound' | 'personal' | 'unavailable'
  tenantId?: string | null
  /** The domain asked for; null for an ID. How it signs in belongs to this domain, so it is null for an ID too. */
  domain?: string | null
  name?: string | null
  cloud?: 'global' | 'gcc' | 'gccHigh' | 'dod' | 'china' | null
  /** As Microsoft names it, such as EU or NA. */
  region?: string | null
  federated?: boolean | null
  /** The host a federated domain signs in at. */
  federationServer?: string | null
  /** The same address with its path, without the query. */
  federationUrl?: string | null
  /** The logos as data: addresses, for an <img>. */
  logoUrl?: string | null
  bannerUrl?: string | null
  /** The sign-in page's background color. */
  color?: string | null
  seamlessSso?: boolean | null
  /** Nobody is its administrator: Microsoft made the tenant when someone signed up with a work email. */
  unmanaged?: boolean | null
  /** The Azure subscription whose ID was asked for. */
  subscriptionId?: string | null
}

export type DnsType = 'A' | 'NS' | 'CNAME' | 'SOA' | 'PTR' | 'MX' | 'TXT' | 'AAAA' | 'SRV' | 'DS' | 'DNSKEY' | 'TLSA' | 'HTTPS' | 'CAA'

export interface DnsQuestion {
  name: string
  type: DnsType
  /** Asks for the records even where DNSSEC says they can't be trusted. */
  unchecked?: boolean
}

export interface DnsAnswer {
  name: string
  type: DnsType
  /** DNS's own code: 0 answered (also with no records), 2 failed, 3 no such name. null: DNS could not be reached. */
  status: number | null
  /** DNSSEC was checked and holds. */
  secure: boolean
  records: { name: string; value: string }[]
  /** Where the name points, when it is a CNAME. */
  alias: string | null
  /** What the DNS service says about a failure. */
  comment: string | null
  resolver: string | null
}

/** Permission: dns. Asks Cloudflare's public DNS, or Google's. The person allows it the first time. */
export declare const dns: { query(questions: DnsQuestion[]): Promise<DnsAnswer[]> }

export declare const app: {
  /** Permission: tenants. */
  addTenant(domainOrTenantId: string): Promise<void>
  /** Permission: tenants. */
  openTenant(id: string): Promise<void>
  /**
   * Opens an https link in the person's browser. Call it when they select something. microsoft.com and aka.ms open at once; for
   * any other site Maester Pro shows the address and asks first. Resolves to false when the person says no.
   */
  openLink(url: string): Promise<boolean>
}

/** Permission: lookup. Public Microsoft endpoints that say what a tenant is; no sign-in is used. 300 lookups a minute, and 10 about an account. */
export declare const lookup: {
  /** A domain or tenant id: whether it is an Entra tenant, its id, cloud and region. */
  tenant(domainOrTenantId: string): Promise<{ found: boolean; tenantId?: string | null; cloud?: string | null; region?: string | null; subRegion?: string | null; graphHost?: string | null }>
  /** How an email's domain signs in: Managed or Federated, the brand name and the federation server. */
  realm(email: string): Promise<{ found: boolean; type: string | null; domain: string | null; brand: string | null; cloud: string | null; federationServer: string | null }>
  /** The other domains of the tenant a domain belongs to. */
  domains(domain: string): Promise<{ found: boolean; domains: string[] }>
  /** The tenant an Azure subscription belongs to. */
  subscription(subscriptionId: string): Promise<{ found: boolean; tenantId: string | null }>
  /** Everything Maester Pro finds when a tenant is added, from a domain, a tenant ID or an Azure subscription ID. */
  details(domainOrId: string): Promise<TenantDetails>
  /** Whether Entra Connect cloud sync is set up, from the tenant's .onmicrosoft.com domain. on is null when Microsoft didn't say. */
  cloudSync(initialDomain: string): Promise<{ on: boolean | null; throttled: boolean }>
  /** Whether this account is offered a certificate at sign-in. */
  certificateSignIn(signInName: string): Promise<{ on: boolean | null; throttled: boolean }>
}

export declare const onTheme: (listener: (theme: MaesterTheme) => void) => void
/** Microsoft Graph, under "graph" in package.json. */
export declare const graph: GraphApi
