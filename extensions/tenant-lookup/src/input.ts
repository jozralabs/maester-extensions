// What someone typed or pasted: a domain, a sign-in name, a tenant ID, an Azure subscription ID, or an address that holds one.

export type Kind = 'domain' | 'signInName' | 'id'

export interface Asked {
  /** As it was typed. */
  text: string
  kind: Kind
  /** The domain or the ID to look up. */
  value: string
  /** The whole sign-in name, when that is what was typed. */
  signInName?: string
}

const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const DOMAIN = /^(?=.{3,253}$)([a-z0-9_]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/

/** The domain in what may be an address, or null. A name with other letters, such as münchen.de, gets the form DNS uses. */
function domainOf(text: string): string | null {
  let host = text.trim().toLowerCase()
  const isAddress = /^[a-z][a-z0-9+.-]*:\/\//.test(host) || host.includes('/')
  try {
    host = new URL(isAddress && host.includes('://') ? host : `https://${host}`).hostname
  } catch {
    return null
  }
  host = host.replace(/\.$/, '').replace(/^www\.(?=.+\.)/, '')
  // A SharePoint address starts with the tenant's own name: contoso.sharepoint.com, contoso-my.sharepoint.com.
  const site = /^([a-z0-9]+)(?:-my|-admin)?\.sharepoint\.(com|us)$/.exec(host)
  if (site) return `${site[1]}.onmicrosoft.${site[2]}`
  return DOMAIN.test(host) ? host : null
}

/** One value. An ID can be a tenant's or a subscription's: Maester Pro finds out which. */
export function parse(text: string): Asked | null {
  const typed = text.trim().replace(/^[<"']+|[>"']+$/g, '')
  if (!typed) return null
  const id = ID.exec(typed)
  if (id) return { text: typed, kind: 'id', value: id[0].toLowerCase() }
  if (typed.includes('@') && !typed.includes('/')) {
    const at = typed.lastIndexOf('@')
    const user = typed.slice(0, at).replace(/^mailto:/i, '')
    const domain = domainOf(typed.slice(at + 1))
    if (!domain) return null
    return user ? { text: typed, kind: 'signInName', value: domain, signInName: `${user}@${domain}` } : { text: typed, kind: 'domain', value: domain }
  }
  const domain = domainOf(typed)
  return domain ? { text: typed, kind: 'domain', value: domain } : null
}

/** Every value in a pasted list, once each, and the parts that are none. */
export function parseAll(text: string): { asked: Asked[]; unknown: string[] } {
  const asked = new Map<string, Asked>()
  const unknown: string[] = []
  for (const part of text.split(/[\s,;|]+/).filter(Boolean)) {
    const one = parse(part)
    if (one) asked.set(one.signInName ?? one.value, asked.get(one.signInName ?? one.value) ?? one)
    else unknown.push(part)
  }
  return { asked: [...asked.values()], unknown }
}
