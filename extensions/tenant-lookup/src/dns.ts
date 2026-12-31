import { dns, type DnsAnswer, type DnsType } from '@maester/api'

// Questions asked at the same moment go to Maester Pro together, and the same question is asked once.

const MOST_AT_ONCE = 60
const FAILED = 2
const NO_SUCH_NAME = 3
const NAME = /^(?=.{1,253}$)(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/i

interface Waiting {
  name: string
  type: DnsType
  unchecked: boolean
  resolve: (answer: DnsAnswer) => void
  reject: (reason: unknown) => void
}

let waiting: Waiting[] = []
/** Why the last question got no answer, such as the person saying no. Nothing more is asked until the next lookup. */
let stopped: unknown
const asked = new Map<string, Promise<DnsAnswer>>()

async function flush() {
  const all = waiting
  waiting = []
  for (let start = 0; start < all.length; start += MOST_AT_ONCE) {
    const part = all.slice(start, start + MOST_AT_ONCE)
    dns
      .query(part.map(({ name, type, unchecked }) => ({ name, type, unchecked })))
      .then((answers) => part.forEach((item, index) => item.resolve(answers[index]!)))
      .catch((reason) => {
        stopped = reason
        part.forEach((item) => item.reject(reason))
      })
  }
}

/**
 * A domain whose DNSSEC is broken answers nothing until that check is left out. Its records are still worth reading, so they are
 * asked for again without it; the DNSSEC check itself uses askOnce.
 */
export async function ask(name: string, type: DnsType): Promise<DnsAnswer> {
  const answer = await askOnce(name, type)
  return failed(answer) ? askOnce(name, type, true) : answer
}

/** `unchecked` asks for the records even where DNSSEC says they can't be trusted. */
export function askOnce(name: string, type: DnsType, unchecked = false): Promise<DnsAnswer> {
  if (stopped !== undefined) return Promise.reject(stopped)
  // A record can point at something that is no name, such as an address. Maester Pro would refuse everything asked with it.
  if (!NAME.test(name)) return Promise.resolve({ name, type, status: NO_SUCH_NAME, secure: false, records: [], alias: null, comment: null, resolver: null })
  const key = `${name} ${type} ${unchecked}`
  let answer = asked.get(key)
  if (!answer) {
    answer = new Promise<DnsAnswer>((resolve, reject) => {
      if (waiting.length === 0) setTimeout(() => void flush(), 0)
      waiting.push({ name, type, unchecked, resolve, reject })
    })
    asked.set(key, answer)
    // Nothing that failed is remembered: the next look asks again.
    answer.then(
      (value) => value.status === null && asked.delete(key),
      () => asked.delete(key),
    )
  }
  return answer
}

/** A new lookup may ask again. `fresh` also forgets the answers there are. */
export function start(fresh = false) {
  stopped = undefined
  if (fresh) asked.clear()
}

/** No answer, or DNS failed on the way. A name that doesn't exist is an answer. */
export const unread = (answer: DnsAnswer | null) => !answer || (answer.status !== 0 && answer.status !== NO_SUCH_NAME)
export const failed = (answer: DnsAnswer) => answer.status === FAILED
export const missing = (answer: DnsAnswer | null) => answer?.status === NO_SUCH_NAME
export const values = (answer: DnsAnswer | null) => (answer?.records ?? []).map((record) => record.value)
/** Each record as a line of a zone: name, type, value. */
export const lines = (answer: DnsAnswer | null) => (answer?.records ?? []).map((record) => `${record.name} ${answer!.type} ${record.value}`)
export const starting = (answer: DnsAnswer | null, start: string) =>
  (answer?.records ?? []).filter((record) => record.value.toLowerCase().startsWith(start.toLowerCase())).map((record) => `${record.name} ${answer!.type} ${record.value}`)
