import type { MaesterTenant } from '@maester/api'
import { useEffect, useRef, useState } from 'react'
import { start } from './dns.ts'
import { domainsFromGraph, findShort, inTurn, messageOf, type Found } from './find.ts'
import type { Asked } from './input.ts'
import { Busy } from './parts.tsx'
import { Table } from './table.tsx'

const AT_ONCE = 4
/** Each step of the list. Maester Pro allows 300 lookups a minute. */
const STEP = 25

/** The other domains of a tenant, each with how it signs in and how its mail and DNS are set up. */
export function Domains({ added, current, onLookUp }: { added?: MaesterTenant; current: string | null; onLookUp: (asked: Asked) => void }) {
  const [domains, setDomains] = useState<string[] | null>(null)
  const [found, setFound] = useState<Found[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  async function more(all: string[], from: number) {
    setBusy(true)
    const part = all.slice(from, from + STEP).map((domain): Asked => ({ text: domain, kind: 'domain', value: domain }))
    setFound((rows) => [...rows.slice(0, from), ...part.map((asked): Found => ({ asked, domain: asked.value, tenant: null }))])
    await inTurn(part, AT_ONCE, async (asked, index) => {
      if (!live.current) return
      const one = await findShort(asked)
      if (live.current) setFound((rows) => rows.map((row, at) => (at === from + index ? one : row)))
    })
    if (live.current) setBusy(false)
  }

  async function load(id: string) {
    start()
    setBusy(true)
    setError(null)
    try {
      const all = await domainsFromGraph(id)
      if (!live.current) return
      setDomains(all)
      setFound([])
      await more(all, 0)
    } catch (reason) {
      if (live.current) {
        setError(messageOf(reason))
        setBusy(false)
      }
    }
  }

  return (
    <section>
      <div className="section-head">
        <h3>Domains of this tenant{domains ? ` (${domains.length})` : ''}</h3>
        {domains ? <p className="muted">From Microsoft Graph</p> : null}
      </div>
      {error ? (
        <p className="fail" role="alert">
          {error}
        </p>
      ) : null}
      {domains === null ? (
        <>
          <p className="muted">
            {added ? 'Microsoft Graph has the full list, because this tenant is in Maester Pro.' : 'Microsoft lists them only to people in the tenant. Add the tenant and sign in to see them here.'}
          </p>
          {added ? (
            <button type="button" disabled={busy} onClick={() => void load(added.id)}>
              Show all domains
            </button>
          ) : null}
          {busy ? <Busy>Looking for domains…</Busy> : null}
        </>
      ) : domains.length === 0 ? (
        <p>None found.</p>
      ) : (
        <>
          <Table rows={found} current={current} onOpen={(row) => onLookUp(row.asked)} />
          {found.length < domains.length ? (
            <button type="button" disabled={busy} onClick={() => void more(domains, found.length)}>
              {busy ? 'Looking them up…' : `Show ${Math.min(STEP, domains.length - found.length)} more`}
            </button>
          ) : null}
        </>
      )}
    </section>
  )
}
