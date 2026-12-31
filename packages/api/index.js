// @maester/api: what an extension calls. Each function asks Maester Pro through maester.js, the script Desktop puts in
// every extension's frame; Desktop checks every request against what the person approved. Nothing here is a rule.

const MAX_PAGES = 200

function host() {
  const maester = globalThis.maester
  if (!maester) throw new Error('This runs inside Maester Pro. maester.js is missing: open the extension from Desktop.')
  return maester
}

/** Where the command was opened: { view, command, tenantId, runId }. */
export const context = () => host().context

export const tenants = () => host().tenants()
export const runs = (options) => host().runs(options)
export const results = (runId) => host().results(runId)
export const latestResults = (options) => host().latestResults(options)
export const snapshots = (options) => host().snapshots(options)
export const snapshot = (snapshotId, options) => host().snapshot(snapshotId, options)
export const send = (url, options) => host().send(url, options)
export const saveFile = (name, data) => host().saveFile(name, data)
export const settings = Object.freeze({ get: () => host().getSettings(), set: (value) => host().setSettings(value) })

/** The extension's own SQL database (permission "store"). Placeholders: ?1, ?2 with a list, or $name with an object. */
export const store = Object.freeze({
  query: (sql, params) => host().store.query(sql, params),
  exec: (sql, params) => host().store.exec(sql, params),
  /** All of them in one transaction, or none. */
  batch: (statements) => host().store.batch(statements),
  /** Step N runs once, when the database is at version N - 1. Add steps; never change one that has shipped. */
  migrate: (steps) => host().store.migrate(steps),
})

/** The tenants' backups, read only (permission "backups"). */
export const backups = Object.freeze({
  list: (options) => host().backups.list(options),
  changes: (options) => host().backups.changes(options),
  objects: (backupId, options) => host().backups.objects(backupId, options),
  object: (sha256, options) => host().backups.object(sha256, options),
  compare: (from, to, options) => host().backups.compare(from, to, options),
})

/** What a tenant is, from public Microsoft endpoints (permission "lookup"). 300 lookups a minute; 10 about an account. */
export const lookup = Object.freeze({
  tenant: (domainOrTenantId) => host().lookup.tenant(domainOrTenantId),
  realm: (email) => host().lookup.realm(email),
  domains: (domain) => host().lookup.domains(domain),
  subscription: (subscriptionId) => host().lookup.subscription(subscriptionId),
  details: (domainOrId) => host().lookup.details(domainOrId),
  cloudSync: (initialDomain) => host().lookup.cloudSync(initialDomain),
  certificateSignIn: (signInName) => host().lookup.certificateSignIn(signInName),
})

/** Public DNS records, with DNSSEC checked (permission "dns"). Up to 60 questions at once, answered in the same order. */
export const dns = Object.freeze({ query: (questions) => host().dns.query(questions) })

/** What Maester Pro opens for the person. A tenant needs the permission "tenants"; a link needs none. */
export const app = Object.freeze({
  /** Add tenant, filled in with a domain or tenant ID. The person finishes it. */
  addTenant: (domainOrTenantId) => host().app.addTenant(domainOrTenantId),
  /** The page of a tenant from tenants(). */
  openTenant: (id) => host().app.openTenant(id),
  /** An https link in the person's browser, when they select it. Resolves to whether it was opened. */
  openLink: (url) => host().app.openLink(url),
})
export const onTheme = (listener) => host().onTheme(listener)

/** The rows of a first page and of every page after it, following @odata.nextLink. */
async function rest(first, options, path) {
  const rows = [...(first?.value ?? [])]
  let next = first?.['@odata.nextLink']
  for (let page = 1; next; page++) {
    if (page === MAX_PAGES) throw new Error(`More than ${MAX_PAGES} pages of ${path}.`)
    const answer = await host().graph(next, options)
    rows.push(...(answer?.value ?? []))
    next = answer?.['@odata.nextLink']
  }
  return rows
}

const request = (method) => (path, body, options) => host().graph(path, { ...options, method, body })

/**
 * Microsoft Graph. A GET, or a $batch of GETs, reads. POST, PUT, PATCH and DELETE need "write": true in package.json, and
 * Desktop shows each one to the person, who confirms it before it is sent.
 */
export const graph = Object.freeze(
  Object.assign((path, options) => host().graph(path, options), {
    get: (path, options) => host().graph(path, options),
    /** Every row of a collection, following @odata.nextLink. */
    all: async (path, options) => {
      // Every tenant: each tenant's row holds all its pages.
      if (options?.tenants === 'all') {
        const first = await host().graph(path, options)
        // Four tenants at a time, as Desktop reads them.
        const rows = [...first]
        let next = 0
        const worker = async () => {
          while (next < rows.length) {
            const index = next++
            const row = rows[index]
            if (row.state !== 'ok') continue
            try {
              rows[index] = { ...row, result: await rest(row.result, { tenantId: row.tenantId }, path) }
            } catch (error) {
              // A later page that fails is this tenant's error, not the whole report's.
              rows[index] = { ...row, state: 'error', result: undefined, error: error instanceof Error ? error.message : String(error) }
            }
          }
        }
        await Promise.all(Array.from({ length: Math.min(4, rows.length) }, worker))
        return rows
      }
      return rest(await host().graph(path, options), options, path)
    },
    /** Up to 20 requests in one. All GET is a read; one change makes the whole batch a change to confirm. */
    batch: (requests, options) =>
      host().graph('/$batch', {
        ...options,
        method: 'POST',
        body: { requests: requests.map((item, index) => ({ id: String(item.id ?? index + 1), method: item.method ?? 'GET', url: item.url, body: item.body })) },
      }),
    post: request('POST'),
    put: request('PUT'),
    patch: request('PATCH'),
    delete: (path, options) => host().graph(path, { ...options, method: 'DELETE' }),
  }),
)
