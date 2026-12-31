import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dnsService, federationService, mailService, servicesInTxt } from '../src/services.ts'

test('names the service a domain federates with', () => {
  const cases: [string, string | null][] = [
    ['https://contoso.okta.com/app/office365/abc/sso/wsfed/passive', 'Okta'],
    ['https://login.contoso.com/app/office365/abc/sso', 'Okta'],
    ['https://sts.contoso.com/adfs/ls/', 'AD FS'],
    ['https://sso.connect.pingidentity.com/sso/idp', 'Ping Identity'],
    ['https://sso.contoso.com/idp/prp.wsf', 'PingFederate'],
    ['https://idp.contoso.edu/idp/profile/SAML2/POST/SSO', 'Shibboleth'],
    ['accounts.google.com', 'Google Workspace'],
    ['https://notokta.com/x', null],
    ['not an address', null],
  ]
  for (const [address, name] of cases) assert.equal(federationService(address), name, address)
  assert.equal(federationService(null), null)
})

test('names mail and DNS services by their host, and only theirs', () => {
  assert.equal(mailService('contoso-com.mail.protection.outlook.com'), 'Exchange Online')
  assert.equal(mailService('mx1.contoso.iphmx.com'), 'Cisco Secure Email')
  assert.equal(mailService('mimecast.com.evil.example'), null)
  assert.equal(dnsService('ns1-05.azure-dns.com'), 'Azure DNS')
  assert.equal(dnsService('ns-1.awsdns-02.co.uk'), 'Amazon Route 53')
})

test('names each service in TXT records once', () => {
  assert.deepEqual(servicesInTxt(['google-site-verification=a', 'google-site-verification=b', 'ZOOM_verify_x', 'docusign=1', 'v=spf1 -all']), ['DocuSign', 'Google', 'Zoom'])
})
