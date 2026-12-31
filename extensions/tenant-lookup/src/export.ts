import type { Check } from './mail.ts'
import { adminCenter, cloudName, regionName, signIn, type Found } from './find.ts'

export const STATUS = { good: 'Good', warning: 'Improve', bad: 'Fix', info: 'For information', unknown: 'No answer' }

/** What a lookup found about the tenant, as label and value. The page and the files show the same. */
export function facts(found: Found): [label: string, value: string][] {
  const { tenant, report, summary, workloads, domain, asked } = found
  const yesNo = (value: boolean | null | undefined, yes: string, no: string) => (value == null ? null : value ? yes : no)
  const rows: [string, string | null | undefined][] =
    tenant?.state === 'found'
      ? [
          ['Tenant ID', tenant.tenantId],
          ['Azure subscription ID', tenant.subscriptionId],
          ['Tenant domain', workloads?.initialDomain],
          ['Cloud', cloudName(tenant.cloud)],
          ['Region', regionName(tenant.region)],
          ['Administrator', tenant.unmanaged ? 'None (unmanaged tenant)' : null],
          ['Sign-in', signIn(tenant)],
          ['Seamless single sign-on', yesNo(tenant.seamlessSso, 'On', 'Off')],
          ['Certificate sign-in', asked.signInName ? yesNo(found.certificateSignIn, `Offered to ${asked.signInName}`, `Not offered to ${asked.signInName}`) : null],
          ['Cloud sync', yesNo(workloads?.cloudSync, 'Set up', 'Not set up')],
          ['Defender for Identity', yesNo(workloads?.defenderForIdentity, 'Set up', 'Not set up')],
          ['SharePoint', workloads?.sharePoint || null],
          ['SharePoint admin center', workloads?.sharePoint ? adminCenter(workloads.sharePoint) : null],
        ]
      : []
  rows.push(
    ['Teams', yesNo(report?.teams && report.teams.length > 0, 'Its DNS records point to Teams', 'No DNS records point to Teams')],
    ['Intune', report?.intune?.length ? 'Its old enrollment record is still in DNS' : null],
    ['Mail', report?.mail ?? summary?.mail],
    ['Exchange Online', yesNo(report?.exchangeOnline, `Accepts mail for ${domain}`, `Doesn't accept mail for ${domain}`)],
    ['DNS host', report?.dnsHost],
    ['Apps used (from DNS records)', report?.services.join(', ')],
  )
  return rows.filter((row): row is [string, string] => !!row[1])
}

export const titleOf = (found: Found) => found.tenant?.name ?? found.domain ?? found.asked.value

/** Why there is no tenant to show, in a sentence; null when there is one or it is still being looked up. */
export function noTenant(found: Found): string | null {
  if (found.problem) return found.problem
  switch (found.tenant?.state) {
    case 'notFound':
      return found.domain ? `No Microsoft tenant uses ${found.domain}.` : 'No tenant or Azure subscription has this ID.'
    case 'personal':
      return `${found.domain} belongs to Microsoft's personal accounts, not to an organization.`
    case 'unavailable':
      return "Microsoft didn't answer. Try again in a minute."
    default:
      return null
  }
}

/** The same for a table, where a row has little room. */
export function noTenantShort(found: Found): string | null {
  if (found.problem) return found.problem
  const state = found.tenant?.state
  return state === 'notFound' ? 'No tenant' : state === 'personal' ? 'Personal accounts' : state === 'unavailable' ? 'No answer' : null
}

export const checksOf = (found: Found): Check[] => found.report?.checks ?? found.summary?.checks ?? []

// A lookup shows text that anyone can put in their DNS, so it can't become markup in the file.
const plain = (text: string) => text.replace(/[\\`*_{}[\]<>|#]/g, '\\$&').replace(/\s+/g, ' ')
const code = (text: string) => `\`${text.replaceAll('`', "'").replace(/\s+/g, ' ')}\``

export function markdown(found: Found): string {
  const out = [`# ${plain(titleOf(found))}`, '']
  const none = noTenant(found)
  if (none) out.push(plain(none), '')
  const rows = facts(found)
  if (rows.length > 0) out.push('| | |', '| --- | --- |', ...rows.map(([label, value]) => `| ${label} | ${plain(value)} |`), '')
  for (const [title, checks] of [
    ['AD FS server', found.adfs ?? []],
    [`Checks of ${found.domain}`, checksOf(found)],
  ] as const) {
    if (checks.length === 0) continue
    out.push(`## ${title}`, '')
    for (const check of checks) {
      out.push(`### ${check.title}: ${STATUS[check.status]}`, '', plain(check.summary), '')
      if (check.advice) out.push(`**What to do:** ${plain(check.advice)}`, '')
      if (check.records.length > 0) out.push(...check.records.map((record) => `- ${code(record)}`), '')
    }
  }
  return `${out.join('\n').trimEnd()}\n`
}

// A cell that starts with one of these would run as a formula in a spreadsheet.
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`

const COLUMNS = ['Looked up', 'Name', 'Tenant ID', 'Cloud', 'Region', 'Sign-in', 'Mail', 'SPF', 'DMARC', 'DNSSEC', 'Note']

export function rowOf(found: Found): string[] {
  const { tenant } = found
  const known = tenant?.state === 'found' ? tenant : null
  const check = (id: string) => {
    const one = checksOf(found).find((item) => item.id === id)
    return one ? STATUS[one.status] : ''
  }
  return [
    found.asked.signInName ?? found.asked.value,
    known?.name ?? '',
    known?.tenantId ?? '',
    cloudName(known?.cloud) ?? '',
    regionName(known?.region) ?? '',
    known ? (signIn(known) ?? '') : '',
    found.report?.mail ?? found.summary?.mail ?? '',
    check('spf'),
    check('dmarc'),
    check('dnssec'),
    noTenant(found) ?? found.dnsProblem ?? '',
  ]
}

export const csv = (all: Found[]) => `${[COLUMNS, ...all.map(rowOf)].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`

export function json(all: Found[]): string {
  const items = all.map((found) => {
    const { logoUrl: _logo, bannerUrl: _banner, ...tenant } = found.tenant ?? {}
    return { lookedUp: found.asked.signInName ?? found.asked.value, tenant: found.tenant ? tenant : null, domain: found.domain, workloads: found.workloads, certificateSignIn: found.certificateSignIn, adfs: found.adfs, dns: found.report ?? found.summary }
  })
  return `${JSON.stringify(items.length === 1 ? items[0] : items, null, 2)}\n`
}

/** A name for a saved file, from what was looked up. */
export const fileName = (all: Found[]) => (all.length === 1 ? `${(all[0]!.domain ?? all[0]!.asked.value).replace(/[^a-z0-9.-]/gi, '-')}-lookup` : 'tenant-lookup')
