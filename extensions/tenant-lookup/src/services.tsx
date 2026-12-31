import type { ReactNode } from 'react'
import { adminCenter } from './find.ts'
import { Icon, type IconName } from './icons.tsx'
import { logoOf, spellsItsName } from './logos.ts'
import { Copy, Open } from './parts.tsx'
import defender from './products/defender.svg'
import entra from './products/entra.svg'
import exchange from './products/exchange.png'
import intune from './products/intune.svg'
import microsoft365 from './products/microsoft-365.svg'
import sharePoint from './products/sharepoint.svg'
import teams from './products/teams.svg'

export const PRODUCTS = { defender, entra, exchange, intune, microsoft365, sharePoint, teams }

/** The small square at the left of a row. */
export function Tile({ product, icon, children }: { product?: keyof typeof PRODUCTS; icon?: IconName; children?: ReactNode }) {
  return <span className="tile">{product ? <img src={PRODUCTS[product]} alt="" className={product} /> : icon ? <Icon name={icon} /> : children}</span>
}

/** A service's own logo on white, as most are drawn for. */
export function ServiceTile({ name, icon }: { name: string | null; icon: IconName }) {
  if (name?.startsWith('Exchange Online')) return <Tile product="exchange" />
  const logo = logoOf(name)
  return logo ? (
    <span className="tile white">
      <img src={logo} alt="" />
    </span>
  ) : (
    <Tile icon={icon} />
  )
}

/** The service a federated domain signs in with. */
export function SignInService({ name }: { name: string }) {
  const logo = logoOf(name)
  const alone = logo !== null && spellsItsName(logo)
  return (
    <span className="federated">
      <span>Federated with</span>
      <span className="service" title={name}>
        {logo ? <img src={logo} alt={alone ? name : ''} /> : null}
        {alone ? null : name}
      </span>
    </span>
  )
}

/** The site and the admin center, each to open and to copy. */
export function SharePointLinks({ site, named = false }: { site: string; named?: boolean }) {
  return [
    ['Site', site],
    ['Admin center', adminCenter(site)],
  ].map(([name, host]) => (
    <div key={name} className="link-row">
      {named ? <small>{name}</small> : null}
      <Open to={`https://${host}`} title={`Open the SharePoint ${name!.toLowerCase()}`}>
        {host}
      </Open>
      <Copy text={`https://${host}`} what={`SharePoint ${name!.toLowerCase()} address`} />
    </div>
  ))
}
