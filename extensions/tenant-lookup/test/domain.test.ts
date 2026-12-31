import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { start } from '../src/dns.ts'
import { countSpf, reportOn, selfAndParents, summarize } from '../src/domain.ts'
import { maester, type World } from './fake.ts'

beforeEach(() => start(true))

const base = { 'contoso.com SOA': ['ns1.contoso.com. admin.contoso.com. 1 2 3 4 5'], 'contoso.com NS': ['ns1.azure-dns.com', 'ns2.azure-dns.net'] }

async function check(id: string, world: World, domain = 'contoso.com') {
  start(true)
  maester({ ...world, zone: { ...base, ...world.zone } })
  return (await reportOn(domain)).checks.find((item) => item.id === id)!
}

test('SPF: none, two, open, soft and too many lookups', async () => {
  const spf = (...records: string[]) => check('spf', { zone: { 'contoso.com TXT': records } })
  assert.equal((await spf()).status, 'bad')
  assert.match((await spf('v=spf1 -all', 'v=spf1 ~all')).summary, /2 SPF records/)
  assert.equal((await spf('v=spf1 +all')).status, 'bad')
  assert.equal((await spf('v=spf1 all')).status, 'bad')
  assert.equal((await spf('v=spf1 mx ?all')).status, 'warning')
  assert.match((await spf('v=spf1 a mx ~all')).summary, /~all.*2 of the 10/)
  assert.match((await spf(`v=spf1 ${Array.from({ length: 11 }, (_, i) => `include:s${i}.example`).join(' ')} -all`)).summary, /more than 10/)
  assert.equal((await spf('v=spf10 nothing')).status, 'bad')
})

test('SPF: counts what the includes ask for, follows a redirect, and stops at a loop', async () => {
  maester({ zone: { 'a.example TXT': ['v=spf1 include:b.example mx -all'], 'b.example TXT': ['v=spf1 include:a.example a -all'], 'r.example TXT': ['v=spf1 mx ~all'] } })
  assert.deepEqual(await countSpf('v=spf1 include:a.example -all'), { lookups: 5, redirectAll: '-all', empty: [], unread: [] })
  assert.deepEqual(await countSpf('v=spf1 redirect=r.example'), { lookups: 2, redirectAll: '~all', empty: [], unread: [] })
})

test('DMARC: each policy, a parent that covers a subdomain, and part of the mail', async () => {
  const dmarc = (record: string, domain?: string) => check('dmarc', { zone: { '_dmarc.contoso.com TXT': [record] } }, domain)
  assert.equal((await dmarc('v=DMARC1; p=reject; rua=mailto:a@b.c')).status, 'good')
  assert.match((await dmarc('v=DMARC1; p=reject')).summary, /no rua address/)
  assert.equal((await dmarc('v=DMARC1; p=none')).status, 'warning')
  assert.match((await dmarc('v=DMARC1; p=quarantine; pct=20')).summary, /only 20%/)
  assert.equal((await dmarc('v=DMARC1; p=what')).status, 'bad')
  const child = await dmarc('v=DMARC1; p=reject; sp=none', 'mail.contoso.com')
  assert.equal(child.status, 'warning')
  assert.match(child.summary, /comes from contoso.com/)
  assert.equal((await check('dmarc', {})).status, 'bad')
})

test('DNSSEC: signed, unsigned, broken and old keys', async () => {
  const ds = { 'contoso.com DS': ['2371 13 2 ABCD'] }
  const signed = await check('dnssec', { zone: ds, answers: { 'contoso.com SOA': { secure: true } } })
  assert.equal(signed.status, 'good')
  assert.match(signed.summary, /ECDSA P-256/)
  assert.equal((await check('dnssec', {})).status, 'warning')
  assert.match((await check('dnssec', { zone: { 'contoso.com DS': ['1 5 1 AB'] }, answers: { 'contoso.com SOA': { secure: true } } })).summary, /SHA-1/)
  const broken = await check('dnssec', { zone: ds, answers: { 'contoso.com SOA': { status: 2, comment: 'DNSKEY Missing' }, 'contoso.com SOA unchecked': { status: 0 } } })
  assert.equal(broken.status, 'bad')
  assert.match(broken.advice!, /DNSKEY Missing/)
  // The rest is still read, without the check that fails.
  const records = { zone: { ...ds, 'contoso.com TXT': ['v=spf1 -all'] }, answers: { 'contoso.com': { status: 2, records: [] }, 'contoso.com SOA unchecked': { status: 0 }, 'contoso.com TXT unchecked': { status: 0, records: [{ name: 'contoso.com', value: 'v=spf1 -all' }] } } }
  assert.equal((await check('spf', records)).status, 'good')
  assert.equal((await check('dnssec', { answers: { 'contoso.com SOA': { status: 2 }, 'contoso.com SOA unchecked': { status: 2 } } })).status, 'unknown')
})

test("DNSSEC: a signed parent registry doesn't count as the domain's own signature", async () => {
  maester({ zone: { 'contoso.co.uk SOA': ['x'], 'contoso.co.uk NS': ['ns1.example', 'ns2.example'], 'co.uk NS': ['nsa.nic.uk'], 'co.uk DS': ['1 8 2 AB'] } })
  const dnssec = (await summarize('contoso.co.uk')).checks.find(({ id }) => id === 'dnssec')!
  assert.match(dnssec.summary, /isn't signed/)
})

test('mail: a gateway in front of Exchange Online, and a domain without mail', async () => {
  maester({ zone: { ...base, 'contoso.com MX': ['10 mx1.contoso.pphosted.com'], 'contoso-com.mail.protection.outlook.com A': ['1.2.3.4'] } })
  const report = await reportOn('contoso.com')
  assert.equal(report.mail, 'Proofpoint')
  assert.equal(report.exchangeOnline, true)
  assert.match(report.checks.find(({ id }) => id === 'mx')!.advice!, /only from Proofpoint/)
  assert.equal(report.dnsHost, 'Azure DNS')
  assert.equal((await check('mx', { zone: { 'contoso.com MX': ['0 .'] } })).status, 'good')
  assert.match((await check('dane', {})).summary, /no mail server/)
})

test('DKIM: finds keys, skips one taken back, and learns the tenant name', async () => {
  const world = { zone: { ...base, 'contoso.com MX': ['0 contoso-com.mail.protection.outlook.com'], 'selector1._domainkey.contoso.com TXT': ['v=DKIM1; k=rsa; p=ABC'], 'selector2._domainkey.contoso.com TXT': ['v=DKIM1; p='] }, answers: { 'selector1._domainkey.contoso.com': { alias: 'selector1-contoso-com._domainkey.contosoinc.onmicrosoft.com' } } }
  maester(world)
  const report = await reportOn('contoso.com')
  assert.match(report.checks.find(({ id }) => id === 'dkim')!.summary, /Keys found: selector1\./)
  assert.deepEqual(report.tenantNames, ['contosoinc'])
  assert.equal((await check('dkim', { zone: { 'contoso.com MX': ['0 contoso-com.mail.protection.outlook.com'] } })).status, 'warning')
})

test('CAA: names the issuers, and an iodef record alone limits nobody', async () => {
  assert.match((await check('caa', { zone: { 'contoso.com CAA': ['0 issue "digicert.com; policy=ev"', '0 issuewild ";"'] } })).summary, /Only digicert.com/)
  assert.match((await check('caa', { zone: { 'contoso.com CAA': ['0 issue ";"'] } })).summary, /No certificate authority/)
  assert.equal((await check('caa', { zone: { 'contoso.com CAA': ['0 iodef "mailto:a@b.c"'] } })).status, 'info')
})

test('MTA-STS without its policy host is broken', async () => {
  assert.equal((await check('mtaSts', { zone: { '_mta-sts.contoso.com TXT': ['v=STSv1; id=1'] } })).status, 'bad')
  assert.equal((await check('mtaSts', { zone: { '_mta-sts.contoso.com TXT': ['v=STSv1; id=1'], 'mta-sts.contoso.com A': ['1.1.1.1'] } })).status, 'good')
})

test('a domain that does not exist, and DNS that does not answer', async () => {
  maester({})
  assert.equal((await reportOn('nothere.example')).exists, false)
  start(true)
  maester({ answers: { 'contoso.com': { status: null }, '_dmarc.contoso.com': { status: null } } })
  const report = await reportOn('contoso.com')
  assert.equal(report.exists, null)
  for (const id of ['mx', 'spf', 'dmarc', 'dnssec', 'ns', 'caa']) assert.equal(report.checks.find((item) => item.id === id)!.status, 'unknown', id)
})

test('questions go together, once each, and none after a no', async () => {
  const world = maester({ zone: base })
  await reportOn('contoso.com')
  const all = world.asked!.flat().map(({ name, type, unchecked }) => `${name} ${type} ${unchecked}`)
  assert.equal(new Set(all).size, all.length)
  assert.ok(world.asked!.length <= 4, String(world.asked!.length))
  start(true)
  const refused = maester({ refuseDns: "You didn't allow this." })
  await assert.rejects(reportOn('contoso.com'), /allow/)
  const before = refused.asked!.length
  await assert.rejects(reportOn('fabrikam.com'), /allow/)
  assert.equal(refused.asked!.length, before)
})

test('parents stop before the top-level domain', () => assert.deepEqual(selfAndParents('a.b.contoso.com'), ['a.b.contoso.com', 'b.contoso.com', 'contoso.com']))

test('SPF: a name with no SPF record is an error, one DNS did not answer for is not known, and nothing after all counts', async () => {
  const spf = (record: string, answers?: World['answers']) => check('spf', { zone: { 'contoso.com TXT': [record] }, answers })
  const gone = await spf('v=spf1 include:gone.example -all')
  assert.equal(gone.status, 'bad')
  assert.match(gone.summary, /gone.example, which has no SPF record/)
  assert.equal((await spf('v=spf1 include:quiet.example -all', { quiet: {}, 'quiet.example': { status: null } })).status, 'unknown')
  assert.equal((await spf('v=spf1 -all include:gone.example')).status, 'good')
})

test('a record that points at something that is no name leaves the other checks alone', async () => {
  const world: World = { zone: { 'contoso.com TXT': ['v=spf1 include:192.0.2.10 -all'], 'contoso.com MX': ['10 192.0.2.4'], '_dmarc.contoso.com TXT': ['v=DMARC1; p=reject'] } }
  assert.equal((await check('spf', world)).status, 'bad')
  assert.equal((await check('dmarc', world)).status, 'good')
  assert.ok(!maester(world).asked!.flat().some(({ name }) => name.includes('192.0.2')))
})

test('the mail service is the one senders try first', async () => {
  maester({ zone: { ...base, 'contoso.com MX': ['50 backup.mimecast.com', '10 contoso-com.mail.protection.outlook.com'] } })
  assert.match((await summarize('contoso.com')).mail!, /^Exchange Online/)
})
