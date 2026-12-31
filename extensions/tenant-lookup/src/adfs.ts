import { send } from '@maester/api'
import { federationService } from './services.ts'
import { type Check, unknown } from './mail.ts'
import type { TenantDetails } from './find.ts'

// What an organization's own AD FS server shows to anyone. It is asked only after the person selects the button, and Maester Pro
// asks before the first request to each server. Only GET requests for public pages: nothing here tries a sign-in.

const METADATA = '/FederationMetadata/2007-06/FederationMetadata.xml'
const WINDOWS = ['/adfs/services/trust/13/windowstransport', '/adfs/services/trust/2005/windowstransport']
const TEST_PAGE = '/adfs/ls/idpinitiatedsignon.aspx'
const OPENID = '/adfs/.well-known/openid-configuration'

/** Entra ID looks for the next certificate this long before the one in use expires. */
export const RENEWAL_DAYS = 35
const DAY = 24 * 60 * 60 * 1000

interface Answer {
  status: number
  body: string
}

/** The host of a domain's AD FS server; null when it signs in some other way. */
export const adfsServer = (tenant: Pick<TenantDetails, 'federated' | 'federationServer' | 'federationUrl'> | null): string | null =>
  tenant?.federated && tenant.federationServer && federationService(tenant.federationUrl) === 'AD FS' ? tenant.federationServer : null

/** Reads one DER value: where its content starts and ends. */
function der(bytes: Uint8Array, at: number): { tag: number; start: number; end: number } {
  const tag = bytes[at]!
  let length = bytes[at + 1]!
  let start = at + 2
  if (length > 0x80) {
    const size = length - 0x80
    length = 0
    for (let index = 0; index < size; index++) length = length * 256 + bytes[start + index]!
    start += size
  }
  if (!(start + length <= bytes.length)) throw new Error('The certificate is cut off.')
  return { tag, start, end: start + length }
}

/** When a certificate expires, in milliseconds; null when it can't be read. */
export function expiry(base64: string): number | null {
  try {
    const bytes = Uint8Array.from(atob(base64.replace(/\s+/g, '')), (letter) => letter.charCodeAt(0))
    const body = der(bytes, der(bytes, 0).start)
    let at = body.start
    // The version, which old certificates leave out; then serial number, algorithm and issuer come before the dates.
    if (der(bytes, at).tag === 0xa0) at = der(bytes, at).end
    for (let skip = 0; skip < 3; skip++) at = der(bytes, at).end
    const from = der(bytes, der(bytes, at).start)
    const until = der(bytes, from.end)
    const text = String.fromCharCode(...bytes.subarray(until.start, until.end))
    // UTCTime has two digits for the year, GeneralizedTime four.
    const [, year, month, day, hour, minute, second] = /^(\d{2}|\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)!
    const full = year!.length === 4 ? Number(year) : Number(year) + (Number(year) < 50 ? 2000 : 1900)
    return Date.UTC(full, Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second))
  } catch {
    return null
  }
}

/** When each signing certificate in the federation metadata expires, the first one first. */
export function signingExpiries(metadata: string): number[] {
  const keys = metadata.match(/<(?:\w+:)?KeyDescriptor\b[^>]*\buse="signing"[\s\S]*?<\/(?:\w+:)?KeyDescriptor>/g) ?? []
  const certificates = keys.flatMap((key) => [...key.matchAll(/<(?:\w+:)?X509Certificate>([^<]+)</g)].map((match) => match[1]!.replace(/\s+/g, '')))
  return [...new Set(certificates)].map(expiry).filter((date) => date !== null).sort((a, b) => a - b)
}

const onDay = (date: number) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export function certificate(answer: Answer | null, address: string, now: number): Check {
  const base = { id: 'adfsCertificate', title: 'Signing certificate', records: [address] }
  const dates = answer?.status === 200 ? signingExpiries(answer.body) : []
  const last = dates.at(-1)
  if (last === undefined) return { ...base, status: 'unknown', summary: "The server's federation metadata names no certificate that can be read." }
  const renew = "Without a valid one, people can't sign in. Renew it in AD FS, and check that Entra ID has the new one."
  if (last <= now) return { ...base, status: 'bad', summary: `It expired on ${onDay(last)}.`, advice: renew }
  const next = dates.find((date) => date > now)!
  if (next - now > RENEWAL_DAYS * DAY) return { ...base, status: 'good', summary: `It expires on ${onDay(next)}.` }
  return last - now > RENEWAL_DAYS * DAY
    ? { ...base, status: 'good', summary: `It expires on ${onDay(next)}, and the next one is ready.` }
    : { ...base, status: 'warning', summary: `It expires on ${onDay(last)}, and no new one is ready.`, advice: renew }
}

export function windowsEndpoints(answers: (Answer | null)[], addresses: string[]): Check {
  const base = { id: 'adfsWindows', title: 'Windows sign-in endpoints' }
  // An endpoint that is on asks for a Windows sign-in (401). One that is off isn't there.
  const on = addresses.filter((_, index) => answers[index]?.status === 401)
  if (on.length > 0)
    return {
      ...base,
      records: on,
      status: 'bad',
      summary: 'They answer from the internet, where they can get around the lockout after wrong passwords.',
      advice: 'Turn them off on the proxy. Microsoft knows of no effect on users.',
    }
  return answers.every((answer) => answer && [403, 404, 503].includes(answer.status))
    ? { ...base, records: addresses, status: 'good', summary: "They don't answer from the internet." }
    : { ...base, records: addresses, status: 'unknown', summary: "The server's answer doesn't say whether they are on." }
}

export function testPage(answer: Answer | null, address: string): Check {
  const base = { id: 'adfsTestPage', title: 'Test sign-in page', records: [address] }
  if (!answer) return { ...unknown(base.id, base.title), summary: "The server didn't answer.", records: base.records }
  if (answer.status >= 500) return { ...base, status: 'unknown', summary: "The server's answer doesn't say whether it is on." }
  return answer.status === 200 && /\bidp_\w+|\bid="loginForm"/.test(answer.body)
    ? { ...base, status: 'info', summary: 'It is on. Anyone can open it and try a password. It is off by default since Windows Server 2016.' }
    : { ...base, status: 'good', summary: 'It is off, or not open to the internet.' }
}

export function version(answer: Answer | null, address: string): Check {
  const base = { id: 'adfsVersion', title: 'Version', records: [address] }
  if (answer?.status === 200 && /"issuer"\s*:/.test(answer.body)) return { ...base, status: 'info', summary: 'Windows Server 2016 or later.' }
  return answer?.status === 404
    ? { ...base, status: 'info', summary: "The page that Windows Server 2016 and later have isn't there, so it may be older." }
    : { ...base, status: 'unknown', summary: "The server's answer doesn't say." }
}

/** Asks the server. Fails when it can't be reached or the person says no. */
export async function checkAdfs(server: string, now = Date.now()): Promise<Check[]> {
  const at = (path: string) => `https://${server}${path}`
  const get = (path: string) => send(at(path), { method: 'GET' })
  const quiet = (path: string) => get(path).catch(() => null)
  // Alone first: a no, or a server that isn't there, ends it here.
  const metadata = await get(METADATA)
  // Every AD FS shows this page. A server that doesn't is down or lets nobody in, and its other answers would look like "off".
  if (metadata.status !== 200) throw new Error(`${server} doesn't show the public pages of an AD FS server (it answered ${metadata.status}).`)
  const [first, second, page, openid] = await Promise.all([...WINDOWS, TEST_PAGE, OPENID].map(quiet))
  return [
    windowsEndpoints([first!, second!], WINDOWS.map(at)),
    certificate(metadata, at(METADATA), now),
    testPage(page!, at(TEST_PAGE)),
    version(openid!, at(OPENID)),
  ]
}
