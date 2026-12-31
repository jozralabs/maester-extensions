import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { ABOUT, ABOUT_CHECK, grouped, type About, type AboutId } from '../src/about.ts'
import { readLogo } from '../src/brand.ts'
import { start } from '../src/dns.ts'
import { reportOn } from '../src/domain.ts'
import { facts } from '../src/export.ts'
import { workloads as workloadsOf, type Found, type TenantDetails } from '../src/find.ts'
import { parse } from '../src/input.ts'
import { bimi, brandLogo } from '../src/mail.ts'
import { identity, microsoft365, noMicrosoft365, type Row } from '../src/overview.ts'
import { maester, type World } from './fake.ts'

beforeEach(() => start(true))

const NAME = 'contosoltd.onmicrosoft.com'
const some = (tenant: Partial<TenantDetails> = {}, more: Partial<Found> = {}): Found => ({ asked: parse('ada@contoso.com')!, domain: 'contoso.com', tenant: { state: 'found', name: 'Contoso', ...tenant }, ...more })
const states = (rows: Row[]) => Object.fromEntries(rows.map(({ id, state, status }) => [id, `${state}: ${status}`]))
async function report(zone: Record<string, string[]>, more: World = {}) {
  start(true)
  maester({ ...more, zone: { 'contoso.com SOA': ['x'], 'contoso.com NS': ['ns1.azure-dns.com', 'ns2.azure-dns.net'], ...zone } })
  return reportOn('contoso.com')
}

test('sign-in and identity: what is on, off, a risk or not known', () => {
  const on = some({ federated: false, seamlessSso: true }, { certificateSignIn: true, workloads: { initialDomain: NAME, sharePoint: null, cloudSync: true, defenderForIdentity: false } })
  assert.deepEqual(states(identity(on, false)), { signIn: 'on: Managed by Entra ID', seamlessSso: 'warning: On', certificateSignIn: 'on: Offered', cloudSync: 'on: On', defenderForIdentity: 'off: Not set up' })
  assert.deepEqual(states(identity(some({ federated: true, federationServer: 'contoso.okta.com' }), false)), { signIn: 'federated: Okta' })
  assert.deepEqual(states(identity(some({ federated: true, federationServer: 'sso.contoso.com' }), false)), { signIn: 'federated: another service' })
  assert.deepEqual(states(identity(some({ federated: false, seamlessSso: false }), true)), { signIn: 'on: Managed by Entra ID', seamlessSso: 'off: Off', certificateSignIn: 'busy: Checking…', cloudSync: 'busy: Checking…', defenderForIdentity: 'busy: Checking…' })
  assert.deepEqual(identity({ ...some(), tenant: { state: 'notFound' } }, false), [])
})

test('Microsoft 365: from the mail records, the SharePoint address and DNS', async () => {
  const full = await report({ 'contoso.com MX': ['0 contoso-com.mail.protection.outlook.com'], 'contoso-com.mail.protection.outlook.com A': ['1.1.1.1'], 'lyncdiscover.contoso.com CNAME': ['webdir.online.lync.com'], 'enterpriseenrollment.contoso.com CNAME': ['enterpriseenrollment-s.manage.microsoft.com'] })
  const workloads = { initialDomain: NAME, sharePoint: 'contosoltd.sharepoint.com', cloudSync: null, defenderForIdentity: null }
  const rows = microsoft365(some({}, { report: full, workloads }), false)
  assert.deepEqual(states(rows), { exchange: 'on: On', sharePoint: 'on: On', teams: 'on: Set up', intune: 'old: Old record' })
  assert.equal(noMicrosoft365(rows), false)

  const none = microsoft365(some({}, { report: await report({}), workloads: { ...workloads, sharePoint: false } }), false)
  assert.deepEqual(states(none), { exchange: 'off: Off', sharePoint: 'off: Not set up', teams: 'off: Not in DNS' })
  assert.equal(noMicrosoft365(none), true)
  // Without every answer it isn't said that there is no Microsoft 365.
  assert.equal(noMicrosoft365(microsoft365(some({}, { report: await report({}), workloads: { ...workloads, initialDomain: null, sharePoint: null } }), false)), false)
  assert.equal(noMicrosoft365(microsoft365(some(), true)), false)
})

test("what DNS didn't answer is never shown as missing", async () => {
  const silent = { status: 2, records: [] }
  const quiet = await report({}, { answers: { 'default._bimi.contoso.com': silent, 'contoso.com MX': silent, 'contoso.com TXT': silent } })
  assert.deepEqual(quiet.unanswered, ['mail', 'services', 'bimi'])
  assert.deepEqual((await report({})).unanswered, [])

  maester({ tenants: { [NAME]: { tenantId: 'x' } }, answers: { 'contosoltd.sharepoint.com': silent } })
  assert.equal((await workloadsOf({ state: 'found', tenantId: 'x' }, NAME, [])).sharePoint, null)
  start(true)
  maester({ tenants: { [NAME]: { tenantId: 'x' } } })
  assert.equal((await workloadsOf({ state: 'found', tenantId: 'x' }, NAME, [])).sharePoint, false)
})

test('Teams in the US Government and China clouds', async () => {
  for (const host of ['sipdir.online.gov.skypeforbusiness.us', 'sipdir.online.dod.skypeforbusiness.us', 'sipdir.online.partner.lync.cn'])
    assert.equal((await report({ 'sip.contoso.com CNAME': [host] })).teams?.length, 1, host)
})

test('a dialog has words for everything the page shows', async () => {
  for (const about of Object.values<About>(ABOUT)) for (const [, address] of about.links ?? []) assert.match(address, /^https:\/\/(learn\.microsoft\.com|bimigroup\.org)\//)
  const checks = (await report({})).checks
  for (const { id } of [...checks, { id: 'adfsWindows' }, { id: 'adfsCertificate' }, { id: 'adfsTestPage' }, { id: 'adfsVersion' }]) assert.ok(ABOUT_CHECK[id]?.what, id)
  assert.equal(grouped(checks).flatMap(([, items]) => items).length, checks.length)
  const means = (id: AboutId, state: string) => assert.ok((ABOUT[id] as About).means?.[state as 'on'], `${id} ${state}`)
  for (const id of ['certificateSignIn', 'cloudSync', 'defenderForIdentity', 'exchange', 'sharePoint', 'teams', 'brandLogo'] as const) for (const state of ['on', 'off']) means(id, state)
  for (const [id, state] of [['signIn', 'on'], ['signIn', 'federated'], ['seamlessSso', 'warning'], ['seamlessSso', 'off'], ['intune', 'old'], ['noAdministrator', 'warning']] as const) means(id, state)
})

test('the logo for mail apps', async () => {
  const record = (value: string) => ({ name: 'default._bimi.contoso.com', type: 'TXT' as const, status: 0, secure: false, records: [{ name: 'x', value }], alias: null, comment: null, resolver: 'x' })
  assert.deepEqual(brandLogo(record('v=BIMI1; l=https://contoso.com/a.svg; a=https://contoso.com/a.pem')), { address: 'https://contoso.com/a.svg', certificate: true })
  assert.deepEqual(brandLogo(record('v=BIMI1; l=; a=')), { address: null, certificate: false })
  assert.equal(brandLogo(record('v=BIMI1; l=http://contoso.com/a.svg'))!.address, null)
  for (const broken of ['https://', 'https://a b/x.svg', 'https://a:99999/x.svg']) assert.equal(brandLogo(record(`v=BIMI1; l=${broken}`))!.address, null)
  assert.equal(brandLogo(record('something else')), null)
  assert.equal(bimi(record('v=BIMI1; l=;')).status, 'info')
  assert.equal(bimi(record('v=BIMI1; l=https://contoso.com/a.svg')).status, 'good')

  maester({ web: { 'https://a/logo.svg': { body: '<?xml version="1.0"?><svg xmlns="x"><script>1</script></svg>' }, 'https://a/page': { body: '<html>' }, 'https://a/gone': { status: 404, body: '<svg>' }, 'https://a/large': { body: `<svg>${'x'.repeat(600_000)}</svg>` } } })
  assert.match(await readLogo('https://a/logo.svg'), /^data:image\/svg\+xml,%3C%3Fxml/)
  for (const address of ['https://a/page', 'https://a/gone', 'https://a/large']) await assert.rejects(readLogo(address), /no logo/)
})

test('the files say the same as the page', async () => {
  const rows = Object.fromEntries(facts(some({ unmanaged: true }, { report: await report({}), workloads: { initialDomain: NAME, sharePoint: 'contosoltd.sharepoint.com', cloudSync: null, defenderForIdentity: null } })))
  assert.equal(rows.Administrator, 'None (unmanaged tenant)')
  assert.equal(rows['SharePoint admin center'], 'contosoltd-admin.sharepoint.com')
  assert.equal(rows.Teams, 'No DNS records point to Teams')
  assert.ok(!('Administrator' in Object.fromEntries(facts(some({ unmanaged: false })))))
})
