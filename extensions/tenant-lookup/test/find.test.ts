import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { start } from '../src/dns.ts'
import { csv, facts, json, markdown, noTenant } from '../src/export.ts'
import { find, initialDomain, namesFor, signIn, type Found } from '../src/find.ts'
import { parse } from '../src/input.ts'
import { maester } from './fake.ts'

beforeEach(() => start(true))

const TENANT = { state: 'found' as const, tenantId: '3b7e4170-8348-4aa4-bfae-06a3e1867469', name: 'Contoso Ltd', cloud: 'global' as const, region: 'EU', federated: true, federationServer: 'contoso.okta.com', federationUrl: 'https://contoso.okta.com/app' }

test('puts the tenant, its own domain and what that leads to together', async () => {
  maester({ tenants: { 'contoso.com': TENANT, 'contosoltd.onmicrosoft.com': { tenantId: TENANT.tenantId }, 'contoso.onmicrosoft.com': { tenantId: 'another' } }, zone: { 'contosoltd.sharepoint.com A': ['1.1.1.1'], 'contosoltd.atp.azure.com A': ['1.1.1.1'] } })
  const steps: Found[] = []
  const found = await find(parse('ada@contoso.com')!, (step) => steps.push(step))
  assert.deepEqual(found.workloads, { initialDomain: 'contosoltd.onmicrosoft.com', sharePoint: 'contosoltd.sharepoint.com', defenderForIdentity: true, cloudSync: true })
  assert.equal(found.certificateSignIn, false)
  assert.ok(steps.length >= 3)
  const rows = Object.fromEntries(facts(found))
  assert.equal(rows['Sign-in'], 'Federated with Okta (contoso.okta.com)')
  assert.equal(rows['Certificate sign-in'], 'Not offered to ada@contoso.com')
  assert.equal(rows.Region, 'Europe')
})

test("a tenant's own domain counts only when Microsoft says it is the same tenant", async () => {
  maester({ tenants: { 'contoso.onmicrosoft.com': { tenantId: 'another' } } })
  assert.equal(await initialDomain(TENANT, 'contoso.com', []), null)
  assert.deepEqual(namesFor('con-toso.com', 'Contoso Pty Ltd'), ['contoso', 'contosoptyltd', 'contosopty'])
})

test('shows the tenant when DNS is not allowed', async () => {
  maester({ tenants: { 'contoso.com': TENANT }, refuseDns: "You didn't allow this." })
  const found = await find(parse('contoso.com')!, () => {})
  assert.equal(found.tenant?.name, 'Contoso Ltd')
  assert.equal(found.dnsProblem, "You didn't allow this.")
})

test('says why there is no tenant', async () => {
  maester({ tenants: { 'outlook.com': { state: 'personal' } } })
  assert.match(noTenant(await find(parse('fabrikam.com')!, () => {}))!, /No Microsoft tenant uses fabrikam.com/)
  assert.match(noTenant(await find(parse('outlook.com')!, () => {}))!, /personal accounts/)
  assert.match(noTenant(await find(parse(TENANT.tenantId)!, () => {}))!, /this ID/)
})

test('sign-in in words', () => {
  assert.equal(signIn({ federated: false }), 'Managed by Microsoft Entra ID')
  assert.equal(signIn({ federated: true, federationServer: 'sso.contoso.com' }), 'Federated with sso.contoso.com')
  assert.equal(signIn({}), null)
})

test('saved files carry text from DNS safely', () => {
  const found: Found = { asked: parse('contoso.com')!, domain: 'contoso.com', tenant: { ...TENANT, name: '=HYPERLINK("x")|<b>', logoUrl: 'data:image/png;base64,AAAA' } }
  assert.match(csv([found]), /"'=HYPERLINK\(""x""\)\|<b>"/)
  assert.match(markdown(found), /# =HYPERLINK\("x"\)\\\|\\<b\\>/)
  assert.doesNotMatch(json([found]), /base64/)
  assert.equal(JSON.parse(json([found])).tenant.tenantId, TENANT.tenantId)
})
