import { app, saveFile, type MaesterTenant } from '@maester/api'
import { useState } from 'react'
import { Domains } from './domains.tsx'
import { csv, facts, fileName, json, markdown, noTenant, titleOf } from './export.ts'
import { messageOf, type Found } from './find.ts'
import type { Asked } from './input.ts'
import type { Check } from './mail.ts'
import { Badge, Copy, Busy } from './parts.tsx'

/** Buttons that save the same results three ways. */
export function Save({ all, onError }: { all: Found[]; onError: (message: string | null) => void }) {
  const save = (extension: string, text: () => string) => () => {
    onError(null)
    saveFile(`${fileName(all)}.${extension}`, text()).catch((error) => onError(messageOf(error)))
  }
  return (
    <div className="group" role="group" aria-label="Save as">
      <span className="muted">Save as</span>
      {all.length === 1 ? (
        <button type="button" onClick={save('md', () => markdown(all[0]!))}>
          Markdown
        </button>
      ) : null}
      <button type="button" onClick={save('csv', () => csv(all))}>
        CSV
      </button>
      <button type="button" onClick={save('json', () => json(all))}>
        JSON
      </button>
    </div>
  )
}

function CheckRow({ check }: { check: Check }) {
  const body = (
    <>
      <span className="check-title">{check.title}</span>
      <span className="check-text">
        {check.summary}
        {check.advice ? <span className="advice">{check.advice}</span> : null}
      </span>
      <Badge status={check.status} />
    </>
  )
  if (check.records.length === 0) return <li className="check">{body}</li>
  return (
    <li>
      <details>
        <summary className="check">{body}</summary>
        <div className="records">
          <ul>
            {check.records.map((record, index) => (
              <li key={index}>{record}</li>
            ))}
          </ul>
          <Copy text={check.records.join('\n')} label="Copy records" what={`of ${check.title}`} />
        </div>
      </details>
    </li>
  )
}

const COPIED = new Set(['Tenant ID', 'Azure subscription ID', 'Tenant domain', 'SharePoint'])
const ORDER = { bad: 0, warning: 1, good: 2, info: 3, unknown: 4 }

export function Result({ found, busy, mine, onLookUp }: { found: Found; busy: boolean; mine: MaesterTenant[]; onLookUp: (asked: Asked) => void }) {
  const [error, setError] = useState<string | null>(null)
  const { tenant, domain, report } = found
  const known = tenant?.state === 'found' && tenant.tenantId ? tenant : null
  const added = known ? mine.find((item) => item.entraTenantId?.toLowerCase() === known.tenantId!.toLowerCase()) : undefined
  const none = noTenant(found)
  const rows = facts(found)
  const checks = [...(report?.checks ?? [])].sort((a, b) => ORDER[a.status] - ORDER[b.status])
  const count = (status: Check['status']) => checks.filter((check) => check.status === status).length
  const open = (work: Promise<void>) => work.catch((reason) => setError(messageOf(reason)))
  return (
    <article aria-busy={busy}>
      <header className="head">
        {known?.logoUrl || known?.bannerUrl ? (
          <span className="logo">
            <img src={(known.logoUrl ?? known.bannerUrl)!} alt="" />
          </span>
        ) : null}
        <div className="head-text">
          <h2>{titleOf(found)}</h2>
          {domain && known?.name ? <p className="muted">{found.asked.signInName ?? domain}</p> : null}
        </div>
        <div className="actions">
          {added ? (
            <button type="button" onClick={() => void open(app.openTenant(added.id))}>
              Open tenant
            </button>
          ) : known ? (
            <button type="button" className="primary" onClick={() => void open(app.addTenant(domain ?? known.tenantId!))}>
              Add tenant
            </button>
          ) : null}
        </div>
      </header>
      {error ? (
        <p className="fail" role="alert">
          {error}
        </p>
      ) : null}
      {none ? <p className={found.problem ? 'fail' : undefined}>{none}</p> : null}
      {!tenant && !found.problem ? <Busy>Asking Microsoft about {found.asked.value}…</Busy> : null}
      {report?.exists === false ? <p>{domain} isn&apos;t in DNS. Check how it is spelled.</p> : null}
      {rows.length > 0 ? (
        <dl className="facts">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value} {COPIED.has(label) ? <Copy text={value} what={label} /> : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {found.dnsProblem ? (
        <section>
          <h3>DNS checks</h3>
          <p className="muted">{found.dnsProblem} Look it up again to run them.</p>
        </section>
      ) : domain && !report ? (
        <Busy>Reading the DNS records of {domain}…</Busy>
      ) : report && report.exists !== false ? (
        <section>
          <div className="section-head">
            <h3>DNS checks of {domain}</h3>
            <p className="muted">
              {count('bad')} to fix, {count('warning')} to improve, {count('good')} good
            </p>
          </div>
          <ul className="checks">
            {checks.map((check) => (
              <CheckRow key={check.id} check={check} />
            ))}
          </ul>
        </section>
      ) : null}
      {known ? <Domains key={known.tenantId} added={added} current={domain} onLookUp={onLookUp} /> : null}
      {!busy ? (
        <footer>
          <Copy text={markdown(found)} label="Copy all as Markdown" />
          <Save all={[found]} onError={setError} />
        </footer>
      ) : null}
    </article>
  )
}
