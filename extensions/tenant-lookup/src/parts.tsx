import { useState, type ReactNode } from 'react'
import { STATUS } from './export.ts'
import type { Status } from './mail.ts'

/** Copies without the clipboard permission a sandboxed page doesn't have. */
function copyText(text: string) {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;opacity:0'
  document.body.append(area)
  area.select()
  const done = document.execCommand('copy')
  area.remove()
  return done
}

export function Copy({ text, label = 'Copy', what }: { text: string; label?: string; what?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  return (
    <button
      type="button"
      className="link"
      aria-label={what ? `${label} ${what}` : undefined}
      onClick={() => {
        setState(copyText(text) ? 'done' : 'failed')
        setTimeout(() => setState('idle'), 1500)
      }}
    >
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? "Couldn't copy" : label}</span>
    </button>
  )
}

export const Badge = ({ status, children }: { status: Status; children?: ReactNode }) => <span className={`badge ${status}`}>{children ?? STATUS[status]}</span>

export const Busy = ({ children }: { children: ReactNode }) => (
  <p className="busy" role="status">
    <span className="spinner" aria-hidden="true" />
    {children}
  </p>
)
