import type { AboutId } from './about.ts'
import { federationService } from './services.ts'
import type { Found } from './find.ts'

// The rows of the two Microsoft cards. A row whose answer Microsoft or DNS didn't give is left out, never shown as off.

/** federated names the other service; old is a leftover that does no harm. */
export type RowState = 'on' | 'off' | 'warning' | 'federated' | 'old' | 'busy'

export interface Row {
  id: AboutId
  title: string
  detail: string
  state: RowState
  status: string
}

const BUSY = { state: 'busy' as const, status: 'Checking…' }

/** An on or off row; while the answer is on its way, a busy one. */
function onOff(id: AboutId, title: string, value: boolean | null | undefined, busy: boolean, on: [detail: string, status: string], off: [detail: string, status: string]): Row[] {
  if (value == null) return busy ? [{ id, title, detail: off[0], ...BUSY }] : []
  const [detail, status] = value ? on : off
  return [{ id, title, detail, state: value ? 'on' : 'off', status }]
}

export function identity(found: Found, busy: boolean): Row[] {
  const { tenant, domain, workloads, asked, certificateSignIn } = found
  if (tenant?.state !== 'found') return []
  const waiting = busy && !workloads
  const rows: Row[] = []
  if (tenant.federated)
    rows.push({
      id: 'signIn',
      title: 'Sign-in',
      detail: tenant.federationServer ?? domain ?? '',
      state: 'federated',
      status: federationService(tenant.federationUrl ?? tenant.federationServer) ?? 'another service',
    })
  else if (tenant.federated === false) rows.push({ id: 'signIn', title: 'Sign-in', detail: domain ?? '', state: 'on', status: 'Managed by Entra ID' })
  if (tenant.seamlessSso != null)
    // Only a managed domain has an answer. There it is a leftover from Windows 7 and 8.1, and a risk.
    rows.push(
      tenant.seamlessSso
        ? { id: 'seamlessSso', title: 'Seamless single sign-on', detail: 'Legacy feature, turn it off if unused', state: 'warning', status: 'On' }
        : { id: 'seamlessSso', title: 'Seamless single sign-on', detail: 'No password on company devices', state: 'off', status: 'Off' },
    )
  if (asked.signInName)
    rows.push(...onOff('certificateSignIn', 'Certificate sign-in', certificateSignIn, busy, [asked.signInName, 'Offered'], [asked.signInName, 'Not offered']))
  rows.push(
    ...onOff('cloudSync', 'Cloud sync', workloads?.cloudSync, waiting, ['Syncs users from Active Directory', 'On'], ['Syncs users from Active Directory', 'Not set up']),
    ...onOff('defenderForIdentity', 'Defender for Identity', workloads?.defenderForIdentity, waiting, ['Watches Active Directory sign-ins', 'Set up'], ['Watches Active Directory sign-ins', 'Not set up']),
  )
  return rows
}

export function microsoft365(found: Found, busy: boolean): Row[] {
  const { tenant, domain, workloads, report } = found
  if (tenant?.state !== 'found') return []
  const dns = busy && !report && !found.dnsProblem
  const sharePoint = workloads?.sharePoint
  const rows = [
    ...(domain
      ? onOff('exchange', 'Exchange Online', report?.exchangeOnline, dns, [`Accepts mail for ${domain}`, 'On'], [`Doesn't accept mail for ${domain}`, 'Off'])
      : []),
    ...onOff('sharePoint', 'SharePoint', sharePoint == null ? null : sharePoint !== false, busy && !workloads, [sharePoint || '', 'On'], ['No SharePoint address found', 'Not set up']),
    ...(domain
      ? onOff('teams', 'Teams', report?.teams && report.teams.length > 0, dns, ['Its DNS records point to Teams', 'Set up'], ['No DNS records point to Teams', 'Not in DNS'])
      : []),
  ]
  if (report?.intune?.length) rows.push({ id: 'intune', title: 'Intune', detail: 'Its old enrollment record is still in DNS', state: 'old', status: 'Old record' })
  return rows
}

/** Every Microsoft 365 answer is here, and each says no. */
export const noMicrosoft365 = (rows: Row[]) => rows.length >= 3 && rows.every(({ state }) => state === 'off')
