#!/usr/bin/env node
// Builds the Maester Store's catalogue from what this repository just built: every extensions/{name}/{name}.maesterext, its
// SHA-256 and what its package.json asks for. Writes site/catalogue.json (unsigned) and copies each file to site/extensions/.
// Signing is a separate step (sign-catalogue.mjs) that runs only in the protected store-prod environment.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const SITE = path.join(ROOT, 'site')
// Long enough to ride out a missed refresh (the workflow signs again every month), short enough that an old catalogue
// can't be served for ever.
const LASTS_DAYS = 90
const revoked = JSON.parse(fs.readFileSync(path.join(ROOT, 'revoked.json'), 'utf8'))

// Maester Pro's own tiers (PluginPermissions.Risk): changing a tenant or sending data off the computer is high.
function risk(permissions) {
  return permissions.some((p) => p === 'graph.write' || p === 'dns' || p === 'send' || p.startsWith('send:') || (p.startsWith('graph:') && !p.split('.').some((part) => part === 'Read' || part === 'ReadBasic')))
    ? 'high'
    : 'low'
}

fs.mkdirSync(path.join(SITE, 'extensions'), { recursive: true })
const extensions = []
for (const name of fs.readdirSync(path.join(ROOT, 'extensions')).sort()) {
  const folder = path.join(ROOT, 'extensions', name)
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'))
  if (manifest.name !== name) throw new Error(`extensions/${name}: "name" in package.json must be "${name}".`)
  const built = path.join(folder, `${name}.maesterext`)
  if (!fs.existsSync(built)) throw new Error(`extensions/${name}: ${name}.maesterext wasn't built.`)
  const bytes = fs.readFileSync(built)
  const file = `${name}-${manifest.version}.maesterext`
  fs.writeFileSync(path.join(SITE, 'extensions', file), bytes)
  const permissions = [
    ...(manifest.permissions ?? []),
    ...(manifest.graph?.scopes ?? []).map((scope) => `graph:${scope}`),
    ...(manifest.graph?.write ? ['graph.write'] : []),
  ]
  const readme = path.join(folder, 'README.md')
  extensions.push({
    id: name,
    name: manifest.title,
    publisher: manifest.author === 'maester' ? 'Maester' : manifest.author,
    version: manifest.version,
    summary: manifest.description,
    categories: manifest.categories ?? [],
    permissions,
    risk: risk(permissions),
    // Every extension in this repository is reviewed by Maester; those Maester wrote are marked as made by Maester.
    tier: manifest.author === 'maester' ? 'maester' : 'community',
    package: { url: `/extensions/${file}`, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), size: bytes.length },
    readme: fs.existsSync(readme) ? fs.readFileSync(readme, 'utf8').slice(0, 20000) : null,
  })
}

const issuedAt = new Date()
const catalogue = {
  version: 1,
  issuedAt: issuedAt.toISOString(),
  expiresAt: new Date(issuedAt.getTime() + LASTS_DAYS * 86400000).toISOString(),
  // The key Maester Pro reads.
  apps: extensions,
  revoked,
}
fs.writeFileSync(path.join(SITE, 'catalogue.json'), JSON.stringify(catalogue, null, 2) + '\n')
console.log(`Catalogue: ${extensions.length} extension(s), ${revoked.length} taken back, expires ${catalogue.expiresAt}.`)
