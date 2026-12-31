import { cloudName, regionName, signIn, type Found } from './find.ts'
import type { Check } from './mail.ts'
import type { RowState } from './overview.ts'

// What each thing on the page is, in plain words, for the dialog that opens when the person selects it.

const LEARN = 'https://learn.microsoft.com/'

export type Link = [text: string, address: string]

export interface About {
  title: string
  /** What it is. */
  what: string
  /** What this answer means, a paragraph each. The key is the row's state. */
  means?: Partial<Record<RowState, string[]>>
  /** Where the answer comes from. A check shows its records instead. */
  how?: string
  links?: Link[]
}

const SIGN_IN_PAGE = "Microsoft's public sign-in page says so for the domain."
const MAIL_RECORDS: Link = ['DNS records for Microsoft 365', `${LEARN}microsoft-365/networking/external-domain-name-system-records`]

export const ABOUT = {
  signIn: {
    title: 'Sign-in',
    what: 'Where people at this organization type their password. A managed domain signs in at Microsoft Entra ID itself. A federated domain sends people to another sign-in service, which checks them and vouches for them to Entra ID.',
    means: {
      on: ['Entra ID checks each sign-in itself.'],
      federated: ['People are sent to another service to sign in, so the security of that service decides who gets in.'],
    },
    how: SIGN_IN_PAGE,
    links: [['What is federation with Microsoft Entra ID?', `${LEARN}entra/identity/hybrid/connect/whatis-fed`]],
  },
  seamlessSso: {
    title: 'Seamless single sign-on',
    what: 'Signs people in to Microsoft 365 without a password when they are on a company computer, joined to Active Directory and on the company network.',
    means: {
      warning: [
        'It is on, and probably not needed. It was made for Windows 7 and 8.1. Newer Windows devices that are joined to or registered with Entra ID sign in without it.',
        "It is also a risk. It relies on one computer account in Active Directory, AZUREADSSOACC. Someone who gets hold of that account's key can sign in as other people. Microsoft recommends turning it off when no older devices use it.",
      ],
      off: ['It is off. That is normal where people use Windows 10 or later, which has a newer way to do the same.'],
    },
    how: SIGN_IN_PAGE,
    links: [
      ['Turn off Seamless SSO if there is no usage', `${LEARN}entra/fundamentals/zero-trust-protect-identities#turn-off-seamless-sso-if-there-is-no-usage`],
      ['How to turn it off', `${LEARN}entra/identity/hybrid/connect/how-to-connect-sso-faq#how-can-i-disable-seamless-sso`],
    ],
  },
  certificateSignIn: {
    title: 'Certificate sign-in',
    what: 'Lets people sign in to Entra ID with a certificate, such as one on a smart card, in place of a password.',
    means: { on: ['The sign-in page offers a certificate to this sign-in name.'], off: ["The sign-in page doesn't offer a certificate to this sign-in name."] },
    how: "Microsoft's public sign-in page. The answer says nothing about whether the account exists.",
    links: [['What is certificate-based authentication?', `${LEARN}entra/identity/authentication/concept-certificate-based-authentication`]],
  },
  cloudSync: {
    title: 'Cloud sync',
    what: 'Microsoft Entra Cloud Sync copies users, groups and contacts from Active Directory to Entra ID. A small agent runs on a server, and the settings are kept in the cloud.',
    means: {
      on: ['The tenant has been set up for it, so it probably has an on-premises Active Directory.'],
      off: ['No sign of it. The organization may still sync with the older tool, Microsoft Entra Connect.'],
    },
    how: "Cloud sync makes a service account with a fixed name, and Microsoft's public sign-in page says whether that account exists.",
    links: [['What is Microsoft Entra Cloud Sync?', `${LEARN}entra/identity/hybrid/cloud-sync/what-is-cloud-sync`]],
  },
  defenderForIdentity: {
    title: 'Defender for Identity',
    what: 'Watches Active Directory for signs of an attack, such as stolen passwords or someone moving from computer to computer. It uses sensors on the domain controllers.',
    means: { on: ['The tenant has a Defender for Identity workspace.'], off: ["No workspace was found under the tenant's name."] },
    how: "Each workspace has its own public address, made from the tenant's name.",
    links: [['Defender for Identity overview', `${LEARN}defender-for-identity/what-is`]],
  },
  exchange: {
    title: 'Exchange Online',
    what: "Microsoft's cloud service for mail, calendars and contacts.",
    means: { on: ['It accepts mail for this domain.'], off: ["It doesn't accept mail for this domain. The tenant may use it for another domain."] },
    how: "The domain's mail records, and whether Exchange Online has an address for the domain.",
    links: [['Exchange Online', `${LEARN}exchange/exchange-online`]],
  },
  sharePoint: {
    title: 'SharePoint',
    what: "Holds the organization's sites and shared files. OneDrive and the files in Teams are kept in it too.",
    means: { on: ['The tenant has a SharePoint address.'], off: ['No SharePoint address was found.'] },
    how: "Whether the address made from the tenant's name exists.",
    links: [['Introduction to SharePoint and OneDrive', `${LEARN}sharepoint/introduction`]],
  },
  teams: {
    title: 'Teams',
    what: 'Chat, meetings and calls. Its DNS records help people in other organizations and older apps find it.',
    means: { on: ["The domain's DNS records point to Teams."], off: ['No DNS records point to Teams. Many organizations use Teams without them.'] },
    how: "The domain's DNS records.",
    links: [MAIL_RECORDS],
  },
  intune: {
    title: 'Intune',
    what: "Intune manages the organization's computers and phones.",
    means: {
      old: [
        "The organization probably uses Intune, or did. The domain has a DNS record that helped Windows find Intune from a person's email address.",
        "Microsoft is ending that way to enroll (message center post MC1509780). Leaving the record does no harm. Autopilot and enrollment through Entra ID don't need it.",
      ],
    },
    how: "The enterpriseenrollment record in the domain's DNS.",
    links: [['Set up automatic enrollment for Windows', `${LEARN}intune/device-enrollment/windows/enable-automatic-mdm`]],
  },
  noAdministrator: {
    title: 'No administrator',
    what: 'Microsoft made this tenant when someone signed up for a service, such as Power BI, with their work email. Nobody was made its administrator, so nobody manages its people or security settings. Microsoft calls this an unmanaged tenant.',
    means: { warning: ['This tenant has no administrator. If the domain is yours, you can take the tenant over by proving that you own the domain.'] },
    how: SIGN_IN_PAGE,
    links: [['Take over an unmanaged tenant', `${LEARN}entra/identity/users/domains-admin-takeover`]],
  },
  tenantId: {
    title: 'Tenant ID',
    what: 'The number that identifies this organization in Microsoft Entra ID. It never changes, even if the name or domains do. It is public, not a secret.',
    how: "Microsoft's public sign-in page.",
    links: [['How to find your tenant ID', `${LEARN}entra/fundamentals/how-to-find-tenant`]],
  },
  subscriptionId: {
    title: 'Azure subscription ID',
    what: 'The number that identifies an Azure subscription. Each subscription belongs to one tenant, which decides who can sign in to it.',
    how: 'Azure names the tenant when it asks for a sign-in to the subscription.',
  },
  tenantDomain: {
    title: 'Tenant domain',
    what: 'The name the tenant got when it was created. It ends in onmicrosoft.com and keeps working after the organization adds its own domains.',
    how: "The domain's public records and the organization's name, each checked with Microsoft to be this tenant.",
  },
  region: {
    title: 'Region',
    what: "Where Microsoft Entra ID keeps this organization's directory. It was chosen when the tenant was created and can't be changed.",
    how: "Microsoft's public sign-in page.",
    links: [['Microsoft Entra ID and data residency', `${LEARN}entra/fundamentals/data-residency`]],
  },
  cloud: {
    title: 'Cloud',
    what: 'Microsoft runs separate clouds. Most organizations are in the commercial one. The US Government and China have their own, with other addresses.',
    how: "Microsoft's public sign-in page.",
    links: [['National clouds', `${LEARN}entra/identity-platform/authentication-national-cloud`]],
  },
  mailService: {
    title: 'Mail service',
    what: 'The service that receives mail for this domain. It can be the mailbox itself or a filter that checks mail first and passes it on.',
    how: "The first mail server (MX) in the domain's DNS.",
  },
  dnsHost: {
    title: 'DNS host',
    what: 'The service that answers questions about this domain, such as where its website is and who receives its mail. Whoever controls it controls the domain.',
    how: "The domain's name servers.",
  },
  brandLogo: {
    title: 'BIMI logo',
    what: "Shows the organization's logo beside its mail in apps such as Gmail. It works only for mail that passes DMARC, so it is also a sign that the domain is protected.",
    means: { on: ['The domain names a logo for mail apps.'], off: ['The domain names no logo for mail apps.'] },
    how: "The default._bimi record in the domain's DNS.",
    links: [['BIMI Group', 'https://bimigroup.org/']],
  },
  apps: {
    title: 'Apps used',
    what: 'Services that asked the organization to prove it owns the domain, usually to set up sign-in for its people.',
    how: "Verification records in the domain's DNS. They often stay after an organization stops using a service.",
  },
} satisfies Record<string, About>

/** What each check is, by its id. */
export const ABOUT_CHECK: Record<string, Pick<About, 'what' | 'links'>> = {
  adfsWindows: {
    what: 'Addresses that sign people in with their Windows account. They are meant only for computers inside the network.',
    links: [['Best practices for securing AD FS', `${LEARN}windows-server/identity/ad-fs/deployment/best-practices-securing-ad-fs#disable-ws-trust-windows-endpoints-on-the-proxy-from-extranet`]],
  },
  adfsCertificate: {
    what: 'AD FS signs each sign-in with it, and Entra ID trusts the sign-in because of it. AD FS usually makes a new one by itself each year, and Entra ID looks for it 35 days before the old one expires.',
    links: [['Renew federation certificates', `${LEARN}entra/identity/hybrid/connect/how-to-connect-fed-o365-certs`]],
  },
  adfsTestPage: {
    what: 'A page where administrators try out whether AD FS signs people in.',
    links: [['Troubleshoot the AD FS test sign-in page', `${LEARN}windows-server/identity/ad-fs/troubleshooting/ad-fs-tshoot-initiatedsignon`]],
  },
  adfsVersion: {
    what: 'The version of Windows Server that AD FS runs on. From outside, only 2016 or later can be told from older ones.',
    links: [['Move from AD FS to Entra ID', `${LEARN}entra/identity/hybrid/connect/migrate-from-federation-to-cloud-authentication`]],
  },
  spf: {
    what: 'Lists the servers that may send mail for the domain. A receiver can treat mail from any other server as fake.',
    links: [['Set up SPF', `${LEARN}defender-office-365/email-authentication-spf-configure`]],
  },
  dkim: {
    what: "Signs each message, so a receiver can tell that it came from the domain and wasn't changed on the way.",
    links: [['Set up DKIM', `${LEARN}defender-office-365/email-authentication-dkim-configure`]],
  },
  dmarc: {
    what: 'Tells receivers what to do with mail that fails SPF and DKIM: nothing, send it to spam, or refuse it. It can also send the owner reports.',
    links: [['Set up DMARC', `${LEARN}defender-office-365/email-authentication-dmarc-configure`]],
  },
  bimi: {
    what: "Shows the organization's logo beside its mail in apps such as Gmail. It works only for mail that passes DMARC.",
    links: [['BIMI Group', 'https://bimigroup.org/']],
  },
  mx: { what: 'Says which servers receive mail for the domain, and in what order to try them.', links: [MAIL_RECORDS] },
  mtaSts: {
    what: 'Tells other mail servers to deliver only over an encrypted connection to a server with a trusted certificate.',
    links: [['Enhance mail flow with MTA-STS', `${LEARN}exchange/security-and-compliance/enhance-mail-flow-using-strict-transport-security`]],
  },
  dane: {
    what: "Puts the mail server's certificate in DNS, protected by DNSSEC, so other mail servers can tell the real server from a false one.",
    links: [['How SMTP DANE secures email', `${LEARN}exchange/security-and-compliance/how-dane-secures-email`]],
  },
  tlsRpt: {
    what: "Asks other mail servers to report when they couldn't deliver over a secure connection.",
    links: [['SMTP DANE and TLS reports', `${LEARN}exchange/security-and-compliance/how-dane-secures-email`]],
  },
  dnssec: {
    what: "Signs the domain's DNS answers, so a computer can tell a real answer from a forged one.",
    links: [['DNSSEC overview', `${LEARN}azure/dns/dnssec`]],
  },
  caa: {
    what: 'Says which companies may issue certificates for the domain. Others must refuse.',
    links: [['CAA records', `${LEARN}azure/dns/dns-zones-records#caa-records`]],
  },
  ns: {
    what: 'The servers that answer for the domain. With more than one, the domain keeps working when one fails.',
    links: [['DNS zones and records', `${LEARN}azure/dns/dns-zones-records`]],
  },
  microsoft: { what: 'The records that connect the domain to Microsoft 365, such as the proof of ownership and the ones that set up Outlook.', links: [MAIL_RECORDS] },
}

export type AboutId = keyof typeof ABOUT

/** The checks, by what they protect. A check that is in no group is shown last. */
export const GROUPS: [title: string, checks: string[]][] = [
  ['Proves who sent the mail', ['spf', 'dkim', 'dmarc', 'bimi']],
  ['Protects mail on its way', ['mx', 'mtaSts', 'dane', 'tlsRpt']],
  ['Protects the domain', ['dnssec', 'caa', 'ns']],
]

export function grouped(checks: Check[]): [title: string, checks: Check[]][] {
  const known = new Set(GROUPS.flatMap(([, ids]) => ids))
  const groups = GROUPS.map(([title, ids]): [string, Check[]] => [title, ids.flatMap((id) => checks.find((check) => check.id === id) ?? [])])
  return [...groups, ['Connects it to Microsoft 365', checks.filter(({ id }) => !known.has(id))] as [string, Check[]]].filter(([, items]) => items.length > 0)
}

/** The value a dialog shows for something that isn't on or off. */
export function valueOf(id: AboutId, { tenant, report, workloads }: Found): string | null {
  switch (id) {
    case 'signIn':
      return tenant?.federated ? signIn(tenant) : null
    case 'tenantId':
      return tenant?.tenantId ?? null
    case 'subscriptionId':
      return tenant?.subscriptionId ?? null
    case 'tenantDomain':
      return workloads?.initialDomain ?? null
    case 'region':
      return regionName(tenant?.region)
    case 'cloud':
      return cloudName(tenant?.cloud)
    case 'mailService':
      return report?.mail ?? null
    case 'dnsHost':
      return report?.dnsHost ?? null
    case 'apps':
      return report?.services.join(', ') || null
    default:
      return null
  }
}

/** The records behind an answer, as lines. */
export function recordsOf(id: AboutId, { report }: Found): string[] {
  const check = (name: string) => report?.checks.find((item) => item.id === name)?.records ?? []
  switch (id) {
    case 'teams':
      return report?.teams ?? []
    case 'intune':
      return report?.intune ?? []
    case 'mailService':
      return check('mx')
    case 'dnsHost':
      return check('ns')
    case 'brandLogo':
      return check('bimi')
    default:
      return []
  }
}
