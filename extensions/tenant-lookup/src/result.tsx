import { app, saveFile, type MaesterTenant } from '@maester/api'
import { useState, type ReactNode } from 'react'
import { ABOUT, grouped, type AboutId } from './about.ts'
import { adfsServer, checkAdfs } from './adfs.ts'
import { readLogo } from './brand.ts'
import { Domains } from './domains.tsx'
import type { DomainReport } from './domain.ts'
import { Explain, type Topic } from './explain.tsx'
import { STATUS, csv, fileName, json, markdown, noTenant, titleOf } from './export.ts'
import { cloudName, messageOf, regionName, type Found } from './find.ts'
import { Icon, type IconName } from './icons.tsx'
import type { Asked } from './input.ts'
import { logoOf } from './logos.ts'
import type { Check } from './mail.ts'
import { identity, microsoft365, noMicrosoft365, type Row } from './overview.ts'
import { Busy, Copy, State } from './parts.tsx'
import { RegionIcon } from './region.tsx'
import { PRODUCTS, ServiceTile, SharePointLinks, SignInService, Tile } from './services.tsx'

type OnTopic = (topic: Topic) => void

/** Buttons that save the same results three ways. */
export function Save({ all, onError }: { all: Found[]; onError: (message: string | null) => void }) {
  const save = (extension: string, text: () => string) => () => {
    onError(null)
    saveFile(`${fileName(all)}.${extension}`, text()).catch((error) => onError(messageOf(error)))
  }
  const formats: [name: string, extension: string, text: () => string][] = [
    ...(all.length === 1 ? [['Markdown', 'md', () => markdown(all[0]!)] as [string, string, () => string]] : []),
    ['CSV', 'csv', () => csv(all)],
    ['JSON', 'json', () => json(all)],
  ]
  return (
    <div className="group" role="group" aria-label="Save as">
      {formats.map(([name, extension, text]) => (
        <button key={name} type="button" onClick={save(extension, text)}>
          <Icon name="download" />
          {name}
        </button>
      ))}
    </div>
  )
}

/** The name of something, which opens the dialog about it. In a row, the whole row is the button. */
const Title = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" className="title" aria-haspopup="dialog" onClick={onClick}>
    {children}
  </button>
)

const TILES: Partial<Record<AboutId, { product: keyof typeof PRODUCTS } | { icon: IconName }>> = {
  signIn: { product: 'entra' },
  seamlessSso: { icon: 'key' },
  certificateSignIn: { icon: 'card' },
  cloudSync: { icon: 'sync' },
  defenderForIdentity: { product: 'defender' },
  exchange: { product: 'exchange' },
  sharePoint: { product: 'sharePoint' },
  teams: { product: 'teams' },
  intune: { product: 'intune' },
}

function Rows({ rows, onTopic }: { rows: Row[]; onTopic: OnTopic }) {
  return rows.map((row) => (
    <div key={row.id} className="row">
      <Tile {...TILES[row.id]} />
      <div className="label">
        <Title onClick={() => onTopic({ id: row.id })}>{row.title}</Title>
        <small>{row.detail}</small>
      </div>
      {row.state === 'federated' ? <SignInService name={row.status} /> : <State state={row.state}>{row.status}</State>}
    </div>
  ))
}

function Card({ icon, title, note, children }: { icon?: string; title: ReactNode; note?: string; children: ReactNode }) {
  return (
    <section className="card">
      <header className="card-head">
        {icon ? <img src={icon} alt="" /> : null}
        <h3>{title}</h3>
        {note ? <span className="muted">{note}</span> : null}
      </header>
      {children}
    </section>
  )
}

/** The logo for mail apps. It is on someone else's website, so it is read only when the person asks. */
function BrandLogo({ report, name, onTopic }: { report: DomainReport; name: string; onTopic: OnTopic }) {
  const [logo, setLogo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const address = report.bimi?.address
  if (!address) {
    return (
      <div className="row">
        <Tile icon="badge" />
        <div className="label">
          <Title onClick={() => onTopic({ id: 'brandLogo' })}>BIMI logo</Title>
          <small>Shown beside mail in some apps</small>
        </div>
        {report.unanswered.includes('bimi') ? <span className="plain muted">No answer</span> : <State state="off">Not set up</State>}
      </div>
    )
  }
  async function show() {
    setBusy(true)
    setProblem(null)
    try {
      setLogo(await readLogo(address!))
    } catch (reason) {
      setProblem(messageOf(reason))
    }
    setBusy(false)
  }
  return (
    <div className="mail">
      <div className="message">
        <span className="round">{logo ? <img src={logo} alt={`Logo of ${name}`} onError={() => (setLogo(null), setProblem("The logo can't be shown."))} /> : <Icon name="badge" />}</span>
        <div className="label">
          <Title onClick={() => onTopic({ id: 'brandLogo' })}>{logo ? name : 'BIMI logo'}</Title>
          <small>{logo ? 'How its logo shows in mail apps' : 'Shown beside mail in some apps'}</small>
        </div>
        <State state="on">{logo ? 'BIMI logo' : 'Set up'}</State>
      </div>
      <div className="mail-note">
        <p className="muted">{report.bimi!.certificate ? 'It comes with a certificate for the logo.' : 'It has no certificate, which some mail apps ask for.'}</p>
        {logo ? null : (
          <button type="button" disabled={busy} title={`Maester Pro gets it from ${new URL(address).hostname}`} onClick={() => void show()}>
            {busy ? 'Getting it…' : 'Show the logo'}
          </button>
        )}
      </div>
      {problem ? (
        <p className="fail" role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  )
}

function Service({ id, name, unanswered, icon, onTopic }: { id: 'mailService' | 'dnsHost'; name: string | null; unanswered: boolean; icon: IconName; onTopic: OnTopic }) {
  return (
    <div className="row">
      <ServiceTile name={name} icon={icon} />
      <div className="label">
        <Title onClick={() => onTopic({ id })}>{ABOUT[id].title}</Title>
      </div>
      <span className="plain">{name ?? (unanswered ? 'No answer' : 'None found')}</span>
    </div>
  )
}

function Apps({ names, unanswered }: { names: string[]; unanswered: boolean }) {
  if (names.length === 0) return <p className="muted empty">{unanswered ? "DNS didn't answer." : 'No service asked for proof of this domain.'}</p>
  return (
    <ul className="apps">
      {names.map((name) => {
        const logo = logoOf(name)
        return logo ? (
          <li key={name} tabIndex={0} data-name={name}>
            <img src={logo} alt={name} />
          </li>
        ) : (
          <li key={name} className="named">
            {name}
          </li>
        )
      })}
    </ul>
  )
}

function Counts({ checks }: { checks: Check[] }) {
  const count = (status: Check['status']) => checks.filter((check) => check.status === status).length
  return [
    ['bad', 'to fix'],
    ['warning', 'to improve'],
    ['good', 'good'],
  ].map(([status, words]) => {
    const number = count(status as Check['status'])
    return number > 0 ? (
      <span key={status} className={`pill ${status}`}>
        {number} {words}
      </span>
    ) : null
  })
}

const Checks = ({ checks, onTopic }: { checks: Check[]; onTopic: OnTopic }) =>
  checks.map((check) => (
    <div key={check.id} className="check">
      <div>
        <Title onClick={() => onTopic({ check })}>{check.title}</Title>
      </div>
      <span className="check-text">
        {check.summary}
        {check.advice ? <span className="advice">{check.advice}</span> : null}
      </span>
      <State state={check.status}>{STATUS[check.status]}</State>
    </div>
  ))

/** The organization's own server, which is asked only when the person says so. */
function Adfs({ server, checks, onChecks, onTopic }: { server: string; checks?: Check[]; onChecks: (checks: Check[]) => void; onTopic: OnTopic }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  async function ask() {
    setBusy(true)
    setProblem(null)
    try {
      onChecks(await checkAdfs(server))
    } catch (reason) {
      setProblem(messageOf(reason))
    }
    setBusy(false)
  }
  return (
    <section>
      <div className="section-head">
        <h3>AD FS server</h3>
        {checks ? <Counts checks={checks} /> : null}
      </div>
      <div className="card">
        {checks ? (
          <Checks checks={checks} onTopic={onTopic} />
        ) : (
          <div className="row ask">
            <Tile icon="server" />
            <div className="label">
              <b>See what this AD FS server shows publicly</b>
              <small>Maester Pro asks {server} directly, so the organization can see the visit in its logs</small>
              {problem ? (
                <span className="fail" role="alert">
                  {problem}
                </span>
              ) : null}
            </div>
            <button type="button" disabled={busy} onClick={() => void ask()}>
              {busy ? 'Checking…' : 'Check AD FS'}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export function Result({ found: looked, busy, mine, onLookUp }: { found: Found; busy: boolean; mine: MaesterTenant[]; onLookUp: (asked: Asked) => void }) {
  const [error, setError] = useState<string | null>(null)
  const [topic, setTopic] = useState<Topic | null>(null)
  const [adfs, setAdfs] = useState<Check[]>()
  const found: Found = adfs ? { ...looked, adfs } : looked
  const { tenant, domain, report, workloads } = found
  const known = tenant?.state === 'found' && tenant.tenantId ? tenant : null
  const added = known ? mine.find((item) => item.entraTenantId?.toLowerCase() === known.tenantId!.toLowerCase()) : undefined
  const none = noTenant(found)
  const gone = report?.exists === false
  const open = (work: Promise<void>) => work.catch((reason) => setError(messageOf(reason)))
  const about = (id: AboutId) => () => setTopic({ id })
  const logo = known?.logoUrl ?? known?.bannerUrl
  const title = titleOf(found)
  const signIns = identity(found, busy)
  const apps = microsoft365(found, busy)
  const server = adfsServer(known)
  const rows: Row[] = [...signIns, ...apps]
  if (known?.unmanaged) rows.push({ id: 'noAdministrator', title: '', detail: '', state: 'warning', status: 'Unmanaged' })
  if (report && !report.unanswered.includes('bimi')) rows.push({ id: 'brandLogo', title: '', detail: '', ...(report.bimi?.address ? { state: 'on', status: 'Set up' } : { state: 'off', status: 'Not set up' }) })
  const ids = (
    [
      ['tenantId', known?.tenantId, true],
      ['subscriptionId', known?.subscriptionId, true],
      ['tenantDomain', workloads?.initialDomain, false],
    ] as [AboutId, string | null | undefined, boolean][]
  ).filter(([, value]) => value)
  return (
    <article aria-busy={busy}>
      <section className="card">
        <header className="head">
          <span className="logo">{logo ? <img src={logo} alt="" /> : <b aria-hidden="true">{title[0]?.toUpperCase()}</b>}</span>
          <div className="head-text">
            <h2>{title}</h2>
            {known ? (
              <>
                {domain ? <p className="muted">{found.asked.signInName ?? domain}</p> : null}
                <div className="chips">
                  {known.region ? (
                    <button type="button" className="chip" aria-haspopup="dialog" onClick={about('region')}>
                      <RegionIcon region={known.region} />
                      {regionName(known.region)}
                    </button>
                  ) : null}
                  {known.cloud ? (
                    <button type="button" className="chip" aria-haspopup="dialog" onClick={about('cloud')}>
                      {cloudName(known.cloud)}
                      {known.cloud === 'global' ? ' cloud' : ''}
                    </button>
                  ) : null}
                </div>
              </>
            ) : none ? (
              <>
                <p className={found.problem ? 'fail' : undefined}>{none}</p>
                {tenant?.state === 'notFound' && domain && !gone ? <p className="muted">The organization may use Microsoft 365 with another of its domains.</p> : null}
              </>
            ) : (
              <Busy>Asking Microsoft about {found.asked.value}…</Busy>
            )}
          </div>
          {added ? (
            <button type="button" onClick={() => void open(app.openTenant(added.id))}>
              Open tenant
            </button>
          ) : known ? (
            <button type="button" className="primary" onClick={() => void open(app.addTenant(domain ?? known.tenantId!))}>
              <Icon name="plus" />
              Add to my tenants
            </button>
          ) : null}
        </header>
        {known?.unmanaged ? (
          <div className="row note">
            <Icon name="warning" />
            <div className="label">
              <Title onClick={about('noAdministrator')}>
                This tenant has no administrator
              </Title>
              <small>People signed up with their work email, and nobody manages it yet</small>
            </div>
            <Icon name="chevron" />
          </div>
        ) : null}
        {ids.length > 0 ? (
          <dl className="ids">
            {ids.map(([id, value, code]) => (
              <div key={id}>
                <dt>
                  <Title onClick={about(id)}>{ABOUT[id].title}</Title>
                </dt>
                <dd>
                  <span className={code ? 'mono' : undefined}>{value}</span>
                  <Copy text={value!} what={ABOUT[id].title} />
                </dd>
              </div>
            ))}
            {workloads?.sharePoint ? (
              <div>
                <dt>
                  <Title onClick={about('sharePoint')}>SharePoint</Title>
                </dt>
                <dd>
                  <div>
                    <SharePointLinks site={workloads.sharePoint} />
                  </div>
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </section>
      {error ? (
        <p className="fail" role="alert">
          {error}
        </p>
      ) : null}
      {gone ? <p className="gone">{domain} isn&apos;t in DNS. Check how it is spelled.</p> : null}

      <div className="cards">
        {signIns.length > 0 ? (
          <Card icon={PRODUCTS.entra} title="Sign-in and identity">
            <Rows rows={signIns} onTopic={setTopic} />
          </Card>
        ) : null}
        {apps.length > 0 ? (
          <Card icon={PRODUCTS.microsoft365} title="Microsoft 365">
            {noMicrosoft365(apps) ? (
              <div className="empty">
                <b>No sign of Microsoft 365</b>
                <p className="muted">No Exchange Online, SharePoint or Teams was found for this domain. The tenant may be used only for Entra ID, Azure or Power BI.</p>
              </div>
            ) : (
              <Rows rows={apps} onTopic={setTopic} />
            )}
          </Card>
        ) : null}
        {report && !gone ? (
          <>
            <Card title="Mail and domain">
              {report.bimi?.address ? <BrandLogo report={report} name={title} onTopic={setTopic} /> : null}
              <Service id="mailService" name={report.mail} unanswered={report.unanswered.includes('mail')} icon="mail" onTopic={setTopic} />
              <Service id="dnsHost" name={report.dnsHost} unanswered={report.unanswered.includes('dnsHost')} icon="server" onTopic={setTopic} />
              {report.bimi?.address ? null : <BrandLogo report={report} name={title} onTopic={setTopic} />}
            </Card>
            <Card title={<Title onClick={about('apps')}>Apps used</Title>} note="Found in its DNS records">
              <Apps names={report.services} unanswered={report.unanswered.includes('services')} />
            </Card>
          </>
        ) : null}
      </div>

      {server ? <Adfs server={server} checks={adfs} onChecks={setAdfs} onTopic={setTopic} /> : null}

      {found.dnsProblem ? (
        <section>
          <div className="section-head">
            <h3>DNS checks</h3>
          </div>
          <p className="muted">{found.dnsProblem} Look it up again to run them.</p>
        </section>
      ) : domain && !report ? (
        <Busy>Reading the DNS records of {domain}…</Busy>
      ) : report && !gone ? (
        <section>
          <div className="section-head">
            <h3>DNS checks of {domain}</h3>
            <Counts checks={report.checks} />
          </div>
          <div className="card">
            {grouped(report.checks).map(([name, checks]) => (
              <div key={name} className="check-group">
                <h4>{name}</h4>
                <Checks checks={checks} onTopic={setTopic} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {known ? <Domains key={known.tenantId} added={added} current={domain} onLookUp={onLookUp} /> : null}
      {!busy ? (
        <footer>
          <Copy text={markdown(found)} label="Copy all" />
          <Save all={[found]} onError={setError} />
        </footer>
      ) : null}
      {topic ? <Explain topic={topic} found={found} rows={rows} onClose={() => setTopic(null)} /> : null}
    </article>
  )
}
