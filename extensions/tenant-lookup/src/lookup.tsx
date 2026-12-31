import { tenants, type MaesterTenant } from '@maester/api'
import { useEffect, useRef, useState } from 'react'
import { start } from './dns.ts'
import { find, findShort, inTurn, type Found } from './find.ts'
import { Icon } from './icons.tsx'
import { parseAll, type Asked } from './input.ts'
import { Result, Save } from './result.tsx'
import { Table } from './table.tsx'
import './style.css'

const MOST = 100
const AT_ONCE = 4

/** One result, or a table of them. A row opened from a table keeps the table to go back to. */
type View = { kind: 'one'; found: Found; busy: boolean; turn: number; back?: View } | { kind: 'many'; rows: Found[]; busy: boolean }

export default function Lookup() {
  const [text, setText] = useState('')
  const [view, setView] = useState<View | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mine, setMine] = useState<MaesterTenant[]>([])
  const turn = useRef(0)
  useEffect(() => {
    const read = () => void tenants().then(setMine, () => {})
    read()
    // A tenant added from here shows as added when the person comes back to the page.
    window.addEventListener('focus', read)
    return () => window.removeEventListener('focus', read)
  }, [])

  async function one(asked: Asked, back?: View) {
    const mineNow = ++turn.current
    start()
    setView({ kind: 'one', found: { asked, tenant: null, domain: asked.kind === 'id' ? null : asked.value }, busy: true, turn: mineNow, back })
    window.scrollTo(0, 0)
    const found = await find(asked, (step) => turn.current === mineNow && setView({ kind: 'one', found: step, busy: true, turn: mineNow, back }))
    if (turn.current === mineNow) setView({ kind: 'one', found, busy: false, turn: mineNow, back })
  }

  /** `before` is a list the person left before it was done: only its open rows are looked up. */
  async function many(all: Asked[], before?: Found[]) {
    const mineNow = ++turn.current
    start()
    const rows = before ? [...before] : all.map((asked): Found => ({ asked, tenant: null, domain: asked.kind === 'id' ? null : asked.value }))
    setView({ kind: 'many', rows: [...rows], busy: true })
    await inTurn(all, AT_ONCE, async (asked, index) => {
      if (turn.current !== mineNow || rows[index]!.tenant || rows[index]!.problem) return
      rows[index] = await findShort(asked)
      if (turn.current === mineNow) setView({ kind: 'many', rows: [...rows], busy: true })
    })
    if (turn.current === mineNow) setView({ kind: 'many', rows: [...rows], busy: false })
  }

  function submit() {
    const { asked, unknown } = parseAll(text)
    setError(null)
    if (unknown.length > 0) {
      setError(`${unknown.slice(0, 3).join(', ')}${unknown.length > 3 ? ` and ${unknown.length - 3} more` : ''}: enter a domain, a sign-in name, a tenant ID or an Azure subscription ID.`)
      if (asked.length === 0) return
    }
    if (asked.length === 0) return setError('Enter a domain, a sign-in name, a tenant ID or an Azure subscription ID.')
    if (asked.length > MOST) return setError(`That is ${asked.length}. Look up at most ${MOST} at once.`)
    // The same lookup again means a fresh one.
    start(true)
    void (asked.length === 1 ? one(asked[0]!) : many(asked))
  }

  function open(asked: Asked, from: View) {
    setError(null)
    void one(asked, from)
  }

  const back = view?.kind === 'one' ? view.back : undefined
  return (
    <main>
      {/* Not a <form>: Maester Pro's sandbox lets no extension submit one. */}
      <div role="search">
        <label htmlFor="value">Domain, sign-in name, tenant ID or Azure subscription ID</label>
        <div className="search">
          <Icon name="search" />
          <textarea
            id="value"
            rows={1}
            value={text}
            spellCheck={false}
            autoCapitalize="off"
            placeholder="contoso.com"
            aria-describedby="hint"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                submit()
              }
            }}
          />
          <button type="button" className="primary" disabled={!text.trim()} onClick={submit}>
            Look up
          </button>
        </div>
        <p id="hint" className="muted">
          Paste a list to look up as many as {MOST}. No sign-in is used.
        </p>
        {error ? (
          <p className="fail" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      {back ? (
        <button
          type="button"
          className="link back"
          onClick={() => {
            turn.current++
            setError(null)
            // What was still being looked up when the person left goes on.
            if (!back.busy) setView(back)
            else if (back.kind === 'one') void one(back.found.asked, back.back)
            else void many(back.rows.map(({ asked }) => asked), back.rows)
          }}
        >
          Back to {back.kind === 'many' ? 'the list' : back.found.asked.value}
        </button>
      ) : null}
      {view?.kind === 'one' ? (
        <Result key={view.turn} found={view.found} busy={view.busy} mine={mine} onLookUp={(asked) => open(asked, view)} />
      ) : null}
      {view?.kind === 'many' ? (
        <section aria-busy={view.busy}>
          <div className="section-head">
            <h2>{view.rows.length} looked up</h2>
            {view.busy ? null : <Save all={view.rows} onError={setError} />}
          </div>
          <Table rows={view.rows} names onOpen={(row) => open(row.asked, view)} />
        </section>
      ) : null}
    </main>
  )
}
