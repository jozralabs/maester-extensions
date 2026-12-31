import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adfsServer, certificate, checkAdfs, expiry, signingExpiries, testPage, version, windowsEndpoints } from '../src/adfs.ts'
import { maester } from './fake.ts'

const NOW = Date.UTC(2026, 11, 31)

const der = (tag: number, ...content: number[]) => (content.length < 0x80 ? [tag, content.length, ...content] : [tag, 0x82, content.length >> 8, content.length & 0xff, ...content])
const date = (text: string) => der(text.length === 13 ? 0x17 : 0x18, ...Buffer.from(text))

/** The parts of a certificate up to its dates, with a key long enough for a two-byte length. */
function certificateUntil(until: string, version = true): string {
  const body = der(0x30, ...(version ? der(0xa0, ...der(2, 2)) : []), ...der(2, 1, 2, 3), ...der(0x30, 6, 1, 1), ...der(0x30, 0x31, 0), ...der(0x30, ...date('250101000000Z'), ...date(until)), ...der(4, ...Array<number>(300).fill(7)))
  return Buffer.from(der(0x30, ...body)).toString('base64')
}

const key = (certificate: string, use = 'signing', prefix = '') =>
  `<${prefix}KeyDescriptor use="${use}"><KeyInfo xmlns="http://www.w3.org/2000/09/xmldsig#"><X509Data><X509Certificate>${certificate}</X509Certificate></X509Data></KeyInfo></${prefix}KeyDescriptor>`

test('reads when a certificate expires', () => {
  assert.equal(expiry(certificateUntil('270120103000Z')), Date.UTC(2027, 0, 20, 10, 30))
  assert.equal(expiry(certificateUntil('20600120103000Z')), Date.UTC(2060, 0, 20, 10, 30))
  assert.equal(expiry(certificateUntil('270120103000Z', false)), Date.UTC(2027, 0, 20, 10, 30))
  assert.equal(expiry(certificateUntil('991231235959Z')), Date.UTC(1999, 11, 31, 23, 59, 59))
  for (const broken of ['', 'AAAA', 'not base64!', certificateUntil('270120103000Z').slice(0, 80)]) assert.equal(expiry(broken), null)
})

test('takes each signing certificate once, and no other', () => {
  const [first, second] = [certificateUntil('270120000000Z'), certificateUntil('280120000000Z')]
  const metadata = key(certificateUntil('260601000000Z'), 'encryption') + key(second) + key(first, 'signing', 'md:') + key(first)
  assert.deepEqual(signingExpiries(metadata), [Date.UTC(2027, 0, 20), Date.UTC(2028, 0, 20)])
})

test('the certificate: far off, close, close with the next one ready, expired and unreadable', () => {
  const check = (...dates: string[]) => certificate({ status: 200, body: dates.map((until) => key(certificateUntil(until))).join('') }, 'https://x', NOW)
  assert.equal(check('270601000000Z').status, 'good')
  assert.equal(check('270115000000Z').status, 'warning')
  assert.match(check('270115000000Z').summary, /15 January 2027, and no new one/)
  assert.match(check('270115000000Z', '280115000000Z').summary, /next one is ready/)
  // A next one that ends just as soon is none.
  assert.equal(check('270110000000Z', '270112000000Z').status, 'warning')
  // One that is past its date stays in the metadata for a while.
  assert.equal(check('261201000000Z', '271201000000Z').status, 'good')
  assert.equal(check('261201000000Z').status, 'bad')
  assert.equal(check().status, 'unknown')
  assert.equal(certificate(null, 'https://x', NOW).status, 'unknown')
})

test('the Windows endpoints, the test page and the version', () => {
  const [on, off, odd] = [401, 503, 200].map((status) => ({ status, body: '' }))
  assert.deepEqual([windowsEndpoints([off!, on!], ['a', 'b'])].map(({ status, records }) => [status, records]), [['bad', ['b']]])
  assert.equal(windowsEndpoints([off!, off!], ['a', 'b']).status, 'good')
  assert.equal(windowsEndpoints([off!, null], ['a', 'b']).status, 'unknown')
  assert.equal(windowsEndpoints([odd!, off!], ['a', 'b']).status, 'unknown')
  assert.equal(testPage({ status: 200, body: '<input id="idp_SignInButton">' }, 'a').status, 'info')
  assert.equal(testPage({ status: 200, body: 'An error occurred' }, 'a').status, 'good')
  assert.equal(testPage(null, 'a').status, 'unknown')
  assert.equal(testPage({ status: 503, body: '' }, 'a').status, 'unknown')
  assert.match(version({ status: 200, body: '{"issuer":"https://x/adfs"}' }, 'a').summary, /2016 or later/)
  assert.match(version({ status: 404, body: '' }, 'a').summary, /may be older/)
  assert.equal(version({ status: 200, body: 'hello' }, 'a').status, 'unknown')
})

test('asks the server only for public pages, and stops at the first one when it can\'t be reached', async () => {
  const at = 'https://sts.contoso.com'
  const metadata = `${at}/FederationMetadata/2007-06/FederationMetadata.xml`
  const world = maester({ web: { [metadata]: { body: key(certificateUntil('270601000000Z')) }, [`${at}/adfs/services/trust/13/windowstransport`]: { status: 401 } } })
  const checks = await checkAdfs('sts.contoso.com', NOW)
  assert.deepEqual(checks.map(({ id, status }) => [id, status]), [['adfsWindows', 'bad'], ['adfsCertificate', 'good'], ['adfsTestPage', 'unknown'], ['adfsVersion', 'unknown']])
  assert.ok(world.sent!.length === 5 && world.sent!.every((url) => url.startsWith(`${at}/`)))
  const away = maester({})
  await assert.rejects(checkAdfs('sts.contoso.com', NOW))
  assert.deepEqual(away.sent, [metadata])
  maester({ web: { [metadata]: { status: 503 } } })
  await assert.rejects(checkAdfs('sts.contoso.com', NOW), /answered 503/)
})

test('knows an AD FS server from another sign-in service', () => {
  const federated = (federationServer: string, federationUrl: string) => adfsServer({ federated: true, federationServer, federationUrl })
  assert.equal(federated('sts.contoso.com', 'https://sts.contoso.com/adfs/ls/?x=1'), 'sts.contoso.com')
  assert.equal(federated('contoso.okta.com', 'https://contoso.okta.com/app'), null)
  assert.equal(adfsServer({ federated: false }), null)
  assert.equal(adfsServer(null), null)
})
