import { useEffect, useRef, type ReactNode } from 'react'
import { ABOUT, ABOUT_CHECK, recordsOf, valueOf, type About, type AboutId } from './about.ts'
import { STATUS } from './export.ts'
import type { Found } from './find.ts'
import { Icon } from './icons.tsx'
import type { Check } from './mail.ts'
import type { Row } from './overview.ts'
import { Copy, Open, State } from './parts.tsx'
import { SharePointLinks, SignInService } from './services.tsx'

/** What the person selected: something on a card, or a check. */
export type Topic = { id: AboutId } | { check: Check }

function Dialog({ title, status, onClose, children }: { title: string; status: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    // Closing gives the keyboard back to what opened it.
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog ref={dialog} aria-labelledby="about" onClose={onClose} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="inside">
        <header>
          <h2 id="about">{title}</h2>
          {status}
          <button type="button" className="copy" aria-label="Close" onClick={onClose}>
            <Icon name="xmark" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

function Records({ lines, what }: { lines: string[]; what: string }) {
  if (lines.length === 0) return null
  return (
    <div className="records">
      <ul>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
      <Copy text={lines.join('\n')} what={what} />
    </div>
  )
}

const Links = ({ links = [] }: Pick<About, 'links'>) =>
  links.map(([text, address]) => (
    <Open key={address} to={address} className="more">
      <span>
        {text}
        <small>{new URL(address).hostname === 'learn.microsoft.com' ? 'Microsoft Learn' : new URL(address).hostname}</small>
      </span>
    </Open>
  ))

/** `rows` are the cards' rows now, so an answer that arrives while the dialog is open shows in it. */
export function Explain({ topic, found, rows, onClose }: { topic: Topic; found: Found; rows: Row[]; onClose: () => void }) {
  const about = found.domain ?? found.tenant?.name ?? found.asked.value
  if ('check' in topic) {
    const { check } = topic
    const { what, links } = ABOUT_CHECK[check.id] ?? { what: '' }
    return (
      <Dialog title={check.title} status={<State state={check.status}>{STATUS[check.status]}</State>} onClose={onClose}>
        <p>{what}</p>
        <div className="answer">
          <h3>{about}</h3>
          <p>{check.summary}</p>
          {check.advice ? <p>{check.advice}</p> : null}
          <Records lines={check.records} what={check.id.startsWith('adfs') ? 'address' : 'records'} />
        </div>
        <Links links={links} />
      </Dialog>
    )
  }
  const { id } = topic
  const row = rows.find((item) => item.id === id)
  const { title, what, means, how, links }: About = ABOUT[id]
  const value = valueOf(id, found)
  return (
    <Dialog title={title} status={row ? row.state === 'federated' ? <SignInService name={row.status} /> : <State state={row.state}>{row.status}</State> : null} onClose={onClose}>
      <p>{what}</p>
      <div className="answer">
        <h3>{about}</h3>
        {value ? (
          <p className="value">
            <b>{value}</b>
          </p>
        ) : null}
        {(row && means?.[row.state])?.map((text) => <p key={text}>{text}</p>)}
        {id === 'sharePoint' && found.workloads?.sharePoint ? <SharePointLinks site={found.workloads.sharePoint} named /> : null}
        <Records lines={recordsOf(id, found)} what="records" />
        {how ? (
          <p className="muted">
            <b>How we know:</b> {how}
          </p>
        ) : null}
      </div>
      <Links links={links} />
    </Dialog>
  )
}
