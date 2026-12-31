import { app } from '@maester/api'
import { useState, type MouseEvent, type ReactNode } from 'react'
import { STATUS } from './export.ts'
import { messageOf } from './find.ts'
import { Icon, type IconName } from './icons.tsx'
import type { Status } from './mail.ts'
import type { RowState } from './overview.ts'

/** Copies without the clipboard permission a sandboxed page doesn't have. */
function copyText(text: string, near: Element) {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;opacity:0'
  // Outside an open dialog nothing can be selected.
  const place = near.closest('dialog') ?? document.body
  place.append(area)
  area.select()
  const done = document.execCommand('copy')
  area.remove()
  return done
}

/** `label` shows words beside the icon; without it the button is only the icon. */
export function Copy({ text, label, what }: { text: string; label?: string; what?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const said = state === 'done' ? 'Copied' : state === 'failed' ? "Couldn't copy" : null
  const name = said ?? (label && !what ? label : `Copy ${what}`)
  return (
    <button
      type="button"
      className={label ? undefined : `copy ${state}`}
      title={label ? undefined : name}
      aria-label={label ? undefined : name}
      onClick={(event) => {
        setState(copyText(text, event.currentTarget) ? 'done' : 'failed')
        event.currentTarget.focus()
        setTimeout(() => setState('idle'), 1500)
      }}
    >
      <Icon name={state === 'done' ? 'check' : state === 'failed' ? 'xmark' : 'copy'} />
      {label ? <span aria-live="polite">{said ?? label}</span> : null}
    </button>
  )
}

/** A link to a website. The page itself can't open one, so Maester Pro does. */
export function Open({ to, className, title, children }: { to: string; className?: string; title?: string; children: ReactNode }) {
  const [problem, setProblem] = useState<string | null>(null)
  const open = (event: MouseEvent) => {
    event.preventDefault()
    setProblem(null)
    Promise.resolve()
      .then(() => app.openLink(to))
      .catch((reason) => setProblem(messageOf(reason)))
  }
  return (
    <>
      <a href={to} className={className} title={title} onClick={open}>
        {children}
        <Icon name="open" />
      </a>
      {problem ? (
        <span className="fail" role="alert">
          {problem}
        </span>
      ) : null}
    </>
  )
}

const LOOK: Record<Status | Exclude<RowState, 'federated'>, [look: string, icon: IconName | null]> = {
  good: ['good', 'check'],
  on: ['good', 'check'],
  warning: ['warning', 'bang'],
  bad: ['bad', 'xmark'],
  info: ['info', 'info'],
  old: ['info', 'info'],
  unknown: ['info', 'question'],
  off: ['off', null],
  busy: ['off', null],
}

/** The words and the round mark at the right of a row. */
export function State({ state, children }: { state: keyof typeof LOOK; children: ReactNode }) {
  const [look, icon] = LOOK[state]
  return (
    <span className={`state ${look}`}>
      <span>{children}</span>
      {state === 'busy' ? <span className="spinner" aria-hidden="true" /> : <i aria-hidden="true">{icon ? <Icon name={icon} /> : null}</i>}
    </span>
  )
}

/** The small dot and word of a table, where a row has little room. */
export const Badge = ({ status }: { status: Status }) => <span className={`badge ${status}`}>{STATUS[status]}</span>

export const Busy = ({ children }: { children: ReactNode }) => (
  <p className="busy" role="status">
    <span className="spinner" aria-hidden="true" />
    {children}
  </p>
)
