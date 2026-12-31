// Names for the hosts and records a lookup meets, so a result says "Okta" and not only a host. This is the easiest place to
// help: add a line, and a test when the match isn't obvious.

/** What to look for, and the name to show. */
type Known = [part: string, name: string]

/** Sign-in services by the host a federated domain signs in at. The host itself or anything under it. */
const FEDERATION_HOSTS: Known[] = [
  ['okta.com', 'Okta'],
  ['oktapreview.com', 'Okta'],
  ['okta-emea.com', 'Okta'],
  ['okta-gov.com', 'Okta'],
  ['okta.mil', 'Okta'],
  ['pingone.com', 'PingOne'],
  ['pingone.eu', 'PingOne'],
  ['pingone.ca', 'PingOne'],
  ['pingone.asia', 'PingOne'],
  ['pingidentity.com', 'Ping Identity'],
  ['onelogin.com', 'OneLogin'],
  ['duosecurity.com', 'Cisco Duo'],
  ['cloudflareaccess.com', 'Cloudflare Access'],
  ['accounts.google.com', 'Google Workspace'],
  ['jumpcloud.com', 'JumpCloud'],
  ['auth0.com', 'Auth0'],
  ['cyberark.cloud', 'CyberArk Identity'],
  ['idaptive.app', 'CyberArk Identity'],
  ['centrify.com', 'CyberArk Identity'],
  ['vmwareidentity.com', 'Omnissa Workspace ONE Access'],
  ['workspaceoneaccess.com', 'Omnissa Workspace ONE Access'],
  ['securid.com', 'RSA SecurID'],
  ['secureauth.com', 'SecureAuth'],
  ['miniorange.com', 'miniOrange'],
  ['rippling.com', 'Rippling'],
  ['salesforce.com', 'Salesforce'],
  ['clever.com', 'Clever'],
  ['classlink.com', 'ClassLink'],
  ['rapididentity.com', 'RapidIdentity'],
  ['oraclecloud.com', 'Oracle Identity'],
  ['thalescloud.io', 'Thales SafeNet'],
  ['safenetid.com', 'Thales SafeNet'],
  ['quicklaunch.io', 'QuickLaunch'],
  ['quicklaunchsso.com', 'QuickLaunch'],
]

/** On an organization's own host, the path of the sign-in address gives the product away. */
const FEDERATION_PATHS: Known[] = [
  ['/adfs/', 'AD FS'],
  ['/app/office365', 'Okta'],
  ['/idp/prp.wsf', 'PingFederate'],
  ['/idp/SSO.saml2', 'PingFederate'],
  ['/idp/profile/', 'Shibboleth'],
  ['/simplesaml/', 'SimpleSAMLphp'],
  ['/affwebservices/', 'Symantec SiteMinder'],
  ['/realms/', 'Keycloak'],
  ['/cas/', 'Apereo CAS'],
  ['/nidp/', 'NetIQ Access Manager'],
  ['/secureauth', 'SecureAuth'],
]

/** Mail services by the host of an MX record. */
const MAIL_HOSTS: Known[] = [
  ['mail.protection.outlook.com', 'Exchange Online'],
  ['olc.protection.outlook.com', 'Outlook.com'],
  ['mx.microsoft', 'Exchange Online'],
  ['mail.protection.office365.us', 'Exchange Online (US Government)'],
  ['mail.protection.partner.outlook.cn', 'Exchange Online (21Vianet)'],
  ['google.com', 'Google Workspace'],
  ['googlemail.com', 'Google Workspace'],
  ['smtp.goog', 'Google Workspace'],
  ['pphosted.com', 'Proofpoint'],
  ['ppe-hosted.com', 'Proofpoint Essentials'],
  ['mimecast.com', 'Mimecast'],
  ['mimecast.co.za', 'Mimecast'],
  ['mimecast-offshore.com', 'Mimecast'],
  ['iphmx.com', 'Cisco Secure Email'],
  ['messagelabs.com', 'Symantec Email Security.cloud'],
  ['barracudanetworks.com', 'Barracuda'],
  ['mailcontrol.com', 'Forcepoint'],
  ['trendmicro.com', 'Trend Micro Email Security'],
  ['trendmicro.eu', 'Trend Micro Email Security'],
  ['fireeyecloud.com', 'Trellix Email Security'],
  ['sophos.com', 'Sophos Email'],
  ['cf-emailsecurity.net', 'Cloudflare Email Security'],
  ['mx.cloudflare.net', 'Cloudflare Email Routing'],
  ['hornetsecurity.com', 'Hornetsecurity'],
  ['antispameurope.com', 'Hornetsecurity'],
  ['mailgun.org', 'Mailgun'],
  ['amazonaws.com', 'Amazon SES'],
  ['zoho.com', 'Zoho Mail'],
  ['zoho.eu', 'Zoho Mail'],
  ['protonmail.ch', 'Proton Mail'],
  ['messagingengine.com', 'Fastmail'],
  ['mail.icloud.com', 'iCloud Mail'],
  ['secureserver.net', 'GoDaddy'],
  ['mxthunder.net', 'Spamhero'],
  ['mailspamprotection.com', 'SiteGround'],
  ['ovh.net', 'OVHcloud'],
  ['yandex.net', 'Yandex'],
  ['mail.ru', 'Mail.ru'],
  ['fortimailcloud.com', 'FortiMail Cloud'],
  ['mtaroutes.com', 'Securence'],
]

/** DNS hosts by the name server. */
const DNS_HOSTS: Known[] = [
  ['cloudflare.com', 'Cloudflare'],
  ['googledomains.com', 'Google Cloud DNS'],
  ['google.com', 'Google'],
  ['domaincontrol.com', 'GoDaddy'],
  ['akam.net', 'Akamai'],
  ['ultradns.com', 'UltraDNS'],
  ['ultradns.net', 'UltraDNS'],
  ['ultradns.org', 'UltraDNS'],
  ['ultradns.biz', 'UltraDNS'],
  ['nsone.net', 'NS1'],
  ['dynect.net', 'Oracle Dyn'],
  ['dnsmadeeasy.com', 'DNS Made Easy'],
  ['dnsimple.com', 'DNSimple'],
  ['registrar-servers.com', 'Namecheap'],
  ['digitalocean.com', 'DigitalOcean'],
  ['ovh.net', 'OVHcloud'],
  ['gandi.net', 'Gandi'],
  ['cscdns.net', 'CSC'],
  ['cscdns.uk', 'CSC'],
  ['markmonitor.com', 'MarkMonitor'],
  ['worldnic.com', 'Network Solutions'],
  ['ui-dns.com', 'IONOS'],
  ['ui-dns.de', 'IONOS'],
  ['wixdns.net', 'Wix'],
  ['squarespacedns.com', 'Squarespace'],
  ['vercel-dns.com', 'Vercel'],
  ['hetzner.com', 'Hetzner'],
  ['transip.net', 'TransIP'],
  ['bdm.microsoftonline.com', 'Microsoft 365'],
  ['dnspod.net', 'DNSPod'],
  ['alidns.com', 'Alibaba Cloud DNS'],
  ['infoblox.com', 'Infoblox'],
  ['rackspace.com', 'Rackspace'],
]

/** Services that asked the owner to prove they own the domain, by how their TXT record starts. */
const TXT_STARTS: Known[] = [
  ['adobe-', 'Adobe'],
  ['atlassian-', 'Atlassian'],
  ['apple-domain-verification', 'Apple'],
  ['google-site-verification', 'Google'],
  ['docusign=', 'DocuSign'],
  ['facebook-domain-verification', 'Meta'],
  ['dropbox-domain-verification', 'Dropbox'],
  ['zoom_verify', 'Zoom'],
  ['slack-domain-verification', 'Slack'],
  ['webexdomainverification', 'Webex'],
  ['cisco-ci-domain-verification', 'Cisco'],
  ['openai-domain-verification', 'OpenAI'],
  ['anthropic-domain-verification', 'Anthropic'],
  ['miro-verification', 'Miro'],
  ['notion-domain-verification', 'Notion'],
  ['1password-site-verification', '1Password'],
  ['onetrust-domain-verification', 'OneTrust'],
  ['stripe-verification', 'Stripe'],
  ['shopify-verification', 'Shopify'],
  ['hubspot-', 'HubSpot'],
  ['asv=', 'ServiceNow'],
  ['knowbe4-site-verification', 'KnowBe4'],
  ['teamviewer-sso-verification', 'TeamViewer'],
  ['smartsheet-site-validation', 'Smartsheet'],
  ['mongodb-site-verification', 'MongoDB'],
  ['postman-domain-verification', 'Postman'],
  ['jamf-site-verification', 'Jamf'],
  ['citrix-verification-code', 'Citrix'],
  ['canva-site-verification', 'Canva'],
  ['figma-domain-verification', 'Figma'],
  ['autodesk-domain-verification', 'Autodesk'],
  ['box-domain-verification', 'Box'],
  ['status-page-domain-verification', 'Statuspage'],
  ['lastpass-verification', 'LastPass'],
  ['globalsign-domain-verification', 'GlobalSign'],
  ['krisp-domain-verification', 'Krisp'],
  ['intersight=', 'Cisco Intersight'],
  ['drift-domain-verification', 'Drift'],
  ['docker-verification', 'Docker'],
  ['cursor-domain-verification', 'Cursor'],
]

const byHost = (host: string, known: Known[]) => {
  const name = host.toLowerCase()
  return known.find(([part]) => name === part || name.endsWith(`.${part}`))?.[1] ?? null
}

/** The service a federated domain signs in with, from its sign-in address; null for one we can't name. */
export function federationService(address: string | null | undefined): string | null {
  if (!address) return null
  try {
    const url = new URL(address.includes('://') ? address : `https://${address}`)
    const path = url.pathname.toLowerCase()
    return byHost(url.hostname, FEDERATION_HOSTS) ?? FEDERATION_PATHS.find(([part]) => path.includes(part.toLowerCase()))?.[1] ?? null
  } catch {
    return null
  }
}

export const mailService = (host: string) => byHost(host, MAIL_HOSTS)

export function dnsService(host: string): string | null {
  if (/^ns-.*\.awsdns-/i.test(host)) return 'Amazon Route 53'
  if (/\.azure-dns\./i.test(host)) return 'Azure DNS'
  return byHost(host, DNS_HOSTS)
}

export const servicesInTxt = (records: string[]): string[] =>
  [...new Set(records.flatMap((record) => TXT_STARTS.filter(([part]) => record.toLowerCase().startsWith(part.toLowerCase())).map(([, name]) => name)))].sort((a, b) =>
    a.localeCompare(b, 'en', { sensitivity: 'base' }),
  )
