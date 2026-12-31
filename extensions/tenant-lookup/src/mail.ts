import type { DnsAnswer } from '@maester/api'
import { lines, missing, starting, unread } from './dns.ts'

// What a domain's mail records mean. The records come in; nothing here asks anything.

export type Status = 'good' | 'warning' | 'bad' | 'info' | 'unknown'

export interface Check {
  id: string
  title: string
  status: Status
  /** What was found, in a sentence. */
  summary: string
  /** What to do about it. */
  advice?: string
  records: string[]
}

export const unknown = (id: string, title: string): Check => ({ id, title, status: 'unknown', summary: "DNS didn't answer.", records: [] })

/** RFC 7208 stops a check of SPF after ten lookups, and mail fails it from there. */
export const MOST_SPF_LOOKUPS = 10

export const isSpf = (record: string) => /^v=spf1( |$)/i.test(record)
export const spfTerms = (record: string) => record.split(' ').filter(Boolean).slice(1)
export const allOf = (terms: string[]) => terms.find((term) => /^[-+~?]?all$/i.test(term)) ?? null

/** The `name=value` parts of a DMARC, DKIM or BIMI record. */
export function tags(record: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const part of record.split(';')) {
    const at = part.indexOf('=')
    const name = part.slice(0, at).trim().toLowerCase()
    if (at > 0 && !Object.hasOwn(found, name)) found[name] = part.slice(at + 1).trim()
  }
  return found
}

export function mx(answer: DnsAnswer, hosts: string[], provider: string | null, exchangeOnline: boolean | null): Check {
  const base = { id: 'mx', title: 'Mail servers (MX)', records: lines(answer) }
  if (unread(answer)) return unknown(base.id, base.title)
  if (base.records.length === 0) return { ...base, status: 'info', summary: 'The domain has no mail servers, so it receives no mail.' }
  if (hosts.length === 0) return { ...base, status: 'good', summary: 'The domain says it receives no mail (a null MX record).' }
  const by = provider ?? hosts[0]!
  return exchangeOnline && !provider?.startsWith('Exchange Online')
    ? {
        ...base,
        status: 'info',
        summary: `Mail goes to ${by}. Exchange Online also accepts mail for this domain.`,
        advice: `Set an inbound connector in Exchange Online to take mail only from ${by}, so nobody can send around it.`,
      }
    : { ...base, status: 'good', summary: `Mail goes to ${by}.` }
}

/** `redirectAll` is the `all` of the record a `redirect=` leads to. */
export interface SpfCount {
  lookups: number
  redirectAll: string | null
  /** Included names with no SPF record of their own. */
  empty: string[]
  /** Included names DNS didn't answer for. */
  unread: string[]
}

/** `found` is null when DNS didn't answer. */
export function spf(found: string[] | null, domain: string, count: SpfCount, receives: boolean): Check {
  const base = { id: 'spf', title: 'SPF', records: (found ?? []).map((record) => `${domain} TXT ${record}`) }
  if (!found) return unknown(base.id, base.title)
  if (found.length === 0)
    return {
      ...base,
      status: 'bad',
      summary: 'There is no SPF record, so nothing says who may send mail as this domain.',
      advice: receives ? 'Add a TXT record that names your mail services and ends in -all.' : 'Add the TXT record v=spf1 -all, which says the domain sends no mail.',
    }
  if (found.length > 1)
    return { ...base, status: 'bad', summary: `There are ${found.length} SPF records. With more than one, receivers ignore them all.`, advice: 'Merge them into one TXT record.' }
  if (count.lookups > MOST_SPF_LOOKUPS)
    return {
      ...base,
      status: 'bad',
      summary: `The SPF record takes more than ${MOST_SPF_LOOKUPS} DNS lookups, so receivers treat it as an error.`,
      advice: 'Remove services you no longer use, or replace an include with its addresses.',
    }
  if (count.empty.length > 0)
    return {
      ...base,
      status: 'bad',
      summary: `The SPF record leads to ${count.empty.join(', ')}, which ${count.empty.length === 1 ? 'has' : 'have'} no SPF record. Receivers that get that far treat it as an error.`,
      advice: 'Remove services you no longer use, or correct the name.',
    }
  if (count.unread.length > 0) return { ...base, status: 'unknown', summary: `The SPF record leads to ${count.unread.join(', ')}, and DNS didn't answer for ${count.unread.length === 1 ? 'it' : 'them'}.` }
  const lookups = `It takes ${count.lookups} of the ${MOST_SPF_LOOKUPS} DNS lookups allowed.`
  const all = allOf(spfTerms(found[0]!)) ?? count.redirectAll
  switch (all?.[0]) {
    case undefined:
      return { ...base, status: 'warning', summary: "The SPF record doesn't say what to do with other senders.", advice: 'End it in -all or ~all.' }
    case '-':
      return { ...base, status: 'good', summary: `Only the listed services may send mail (-all). ${lookups}` }
    case '~':
      return { ...base, status: 'good', summary: `Mail from other senders is marked as suspicious (~all). ${lookups}` }
    case '?':
      return { ...base, status: 'warning', summary: 'The SPF record says nothing about other senders (?all).', advice: 'End it in -all or ~all.' }
    default:
      return { ...base, status: 'bad', summary: 'The SPF record lets anyone send mail as this domain (+all).', advice: 'End it in -all.' }
  }
}

/** `at` is where the record is: the domain itself, or a parent whose policy covers it. */
export function dmarc(found: string[] | null, domain: string, at: string | null, receives: boolean): Check {
  const base = { id: 'dmarc', title: 'DMARC', records: (found ?? []).map((record) => `_dmarc.${at} TXT ${record}`) }
  if (!found) return unknown(base.id, base.title)
  if (found.length === 0)
    return {
      ...base,
      status: 'bad',
      summary: "There is no DMARC record, so receivers don't act on mail that pretends to be from this domain.",
      advice: receives
        ? `Add a TXT record at _dmarc.${domain}. Start with v=DMARC1; p=none; and a rua address for reports, then move to p=reject.`
        : `Add the TXT record v=DMARC1; p=reject; at _dmarc.${domain}.`,
    }
  if (found.length > 1) return { ...base, status: 'bad', summary: `There are ${found.length} DMARC records. With more than one, receivers ignore them all.`, advice: 'Keep one.' }
  const policyTags = tags(found[0]!)
  const inherited = at !== domain
  const policy = ((inherited ? policyTags.sp : undefined) ?? policyTags.p)?.toLowerCase()
  const more = `${inherited ? ` The policy comes from ${at}.` : ''}${policyTags.rua ? '' : ' Nobody gets its reports, because it has no rua address.'}`
  const share = /^\d{1,3}$/.test(policyTags.pct ?? '') && Number(policyTags.pct) < 100 ? Number(policyTags.pct) : null
  if ((policy === 'reject' || policy === 'quarantine') && share !== null)
    return { ...base, status: 'warning', summary: `The ${policy} policy covers only ${share}% of mail.${more}`, advice: 'Remove pct once the reports look right.' }
  if (policy === 'reject') return { ...base, status: 'good', summary: `Mail that fails the check is refused (p=reject).${more}` }
  if (policy === 'quarantine') return { ...base, status: 'good', summary: `Mail that fails the check goes to junk (p=quarantine).${more}` }
  if (policy === 'none')
    return {
      ...base,
      status: 'warning',
      summary: `DMARC only watches: mail that fails the check is still delivered (p=none).${more}`,
      advice: 'Read the reports, then move to p=quarantine and p=reject.',
    }
  return { ...base, status: 'bad', summary: 'The DMARC record has no valid policy, so receivers ignore it.', advice: 'Set p to none, quarantine or reject.' }
}

export function dkim(selectors: { selector: string; answer: DnsAnswer }[], microsoftMail: boolean): Check {
  const base = { id: 'dkim', title: 'DKIM' }
  if (selectors.every(({ answer }) => unread(answer))) return unknown(base.id, base.title)
  // A record with an empty p= is a key that was taken back.
  const found = selectors.filter(({ answer }) => answer.records.some((record) => tags(record.value).p))
  if (found.length > 0) {
    const records = [...new Set(found.flatMap(({ answer }) => answer.records.map(({ name, value }) => `${name} TXT ${value.length > 80 ? `${value.slice(0, 80)}…` : value}`)))]
    return { ...base, status: 'good', summary: `Mail can be signed. Keys found: ${found.map(({ selector }) => selector).join(', ')}.`, records }
  }
  const records = selectors.filter(({ answer }) => answer.alias).map(({ selector, answer }) => `${selector}._domainkey CNAME ${answer.alias}`)
  return microsoftMail
    ? {
        ...base,
        status: 'warning',
        summary: records.length > 0 ? 'The Microsoft 365 DKIM records are there, but they lead to no key.' : "Microsoft 365 receives the mail, but its DKIM keys aren't there.",
        advice: 'Turn on DKIM for this domain in the Microsoft Defender portal and add the two CNAME records it shows.',
        records,
      }
    : { ...base, status: 'info', summary: "No key under the usual names. DNS can't list the others, so the domain may still sign its mail.", records }
}

export function mtaSts(record: DnsAnswer, host: DnsAnswer, domain: string, receives: boolean): Check {
  const base = { id: 'mtaSts', title: 'MTA-STS', records: starting(record, 'v=STSv1') }
  const policy = `https://mta-sts.${domain}/.well-known/mta-sts.txt`
  if (unread(record)) return unknown(base.id, base.title)
  if (base.records.length === 0)
    return {
      ...base,
      status: 'info',
      summary: "Not used. Senders may deliver mail without checking the mail server's certificate.",
      advice: receives ? 'Publish an MTA-STS policy, so mail to this domain is only delivered encrypted.' : undefined,
    }
  return missing(host)
    ? { ...base, status: 'bad', summary: `The record is there, but mta-sts.${domain}, which holds the policy, doesn't exist.`, advice: `Publish the policy at ${policy}.` }
    : { ...base, status: 'good', summary: `Senders are told to look for a policy that asks for encrypted delivery, at ${policy}.` }
}

export function tlsReports(answer: DnsAnswer): Check {
  const base = { id: 'tlsRpt', title: 'TLS reports', records: starting(answer, 'v=TLSRPTv1') }
  if (unread(answer)) return unknown(base.id, base.title)
  return base.records.length > 0
    ? { ...base, status: 'good', summary: 'Senders report failed encrypted deliveries.' }
    : { ...base, status: 'info', summary: "Nobody is told when mail can't be delivered encrypted." }
}

export interface BrandLogo {
  /** Where the logo is; null when the record names none that mail apps would take. */
  address: string | null
  certificate: boolean
}

/** What the domain's BIMI record names; null when it has none. */
export function brandLogo(answer: DnsAnswer): BrandLogo | null {
  const record = answer.records.find(({ value }) => /^v=BIMI1/i.test(value))
  if (!record) return null
  const { l, a } = tags(record.value)
  return { address: l && /^https:\/\//i.test(l) && URL.canParse(l) ? l : null, certificate: !!a }
}

export function bimi(answer: DnsAnswer): Check {
  const base = { id: 'bimi', title: 'Brand logo (BIMI)', records: starting(answer, 'v=BIMI1') }
  if (unread(answer)) return unknown(base.id, base.title)
  if (base.records.length === 0) return { ...base, status: 'info', summary: "Not used. Mail apps don't show the organization's logo." }
  const logo = brandLogo(answer)!
  // An empty l= says on purpose that there is no logo.
  if (!logo.address) return { ...base, status: 'info', summary: "The record names no logo, so mail apps don't show one." }
  return {
    ...base,
    status: 'good',
    summary: logo.certificate ? "Mail apps can show the organization's logo, with a certificate for it." : "Mail apps can show the organization's logo. It has no certificate, which some of them ask for.",
  }
}

export function dane(answer: DnsAnswer | null, host: string | null): Check {
  const base = { id: 'dane', title: 'DANE for mail', records: lines(answer) }
  if (!host) return { ...base, status: 'info', summary: "Doesn't apply: the domain has no mail server." }
  if (!answer || unread(answer)) return unknown(base.id, base.title)
  if (base.records.length === 0) return { ...base, status: 'info', summary: `Not used by ${host}.` }
  return answer.secure
    ? { ...base, status: 'good', summary: `DNSSEC protects the certificate of ${host}.` }
    : { ...base, status: 'warning', summary: `${host} has TLSA records, but without DNSSEC senders ignore them.`, advice: "Turn on DNSSEC for the mail server's domain." }
}
