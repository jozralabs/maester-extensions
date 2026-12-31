import { checksOf, noTenantShort } from './export.ts'
import { signInShort, type Found } from './find.ts'
import { Badge } from './parts.tsx'

const CHECKS = [
  ['spf', 'SPF'],
  ['dmarc', 'DMARC'],
  ['dnssec', 'DNSSEC'],
] as const

/** One row per value, and the whole result behind each one. `names` adds the tenant's name, for a list of different tenants. */
export function Table({ rows, names = false, current = null, onOpen }: { rows: Found[]; names?: boolean; current?: string | null; onOpen: (row: Found) => void }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{names ? 'Looked up' : 'Domain'}</th>
            {names ? <th scope="col">Tenant</th> : null}
            <th scope="col">Sign-in</th>
            <th scope="col">Mail</th>
            {CHECKS.map(([id, title]) => (
              <th key={id} scope="col">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const text = row.asked.signInName ?? row.asked.value
            const loading = !row.tenant && !row.problem
            const checks = checksOf(row)
            return (
              <tr key={text}>
                <th scope="row">
                  {text === current ? (
                    text
                  ) : (
                    <button type="button" className="link" onClick={() => onOpen(row)}>
                      {text}
                    </button>
                  )}
                </th>
                {names ? (
                  <td>
                    {row.tenant?.name ?? noTenantShort(row) ?? (loading ? 'Looking up…' : null)}
                    {row.tenant?.tenantId ? <span className="advice mono">{row.tenant.tenantId}</span> : null}
                  </td>
                ) : null}
                <td>{row.tenant?.state === 'found' ? signInShort(row.tenant) : loading && !names ? 'Looking up…' : names ? '' : noTenantShort(row)}</td>
                <td className="wide">{row.summary?.mail ?? row.report?.mail ?? (row.summary?.exists === false ? 'Not in DNS' : checks.length > 0 ? 'None' : '')}</td>
                {CHECKS.map(([id]) => {
                  const check = checks.find((item) => item.id === id)
                  return (
                    <td key={id} title={check?.summary}>
                      {check ? <Badge status={check.status} /> : null}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
