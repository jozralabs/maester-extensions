#!/usr/bin/env node
// maester: builds a Maester Desktop extension. `maester build` checks package.json and the source, bundles each command
// into one classic script (the frame runs no modules and no eval), and packs dist/ into {name}.maesterext, the file Desktop
// installs. `maester dev` does the same on every save. `maester lint` only checks. The guide is GUIDE.md.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import zlib from 'node:zlib'
import * as esbuild from 'esbuild'

const PLACES = ['page', 'run', 'tenant']
const CATEGORIES = ['Reports', 'Dashboards', 'Tools', 'Identity', 'Devices', 'Exchange', 'Security', 'Compliance', 'Backups']
const PERMISSIONS = ['results', 'tenants', 'snapshots', 'saveFile', 'settings', 'store', 'backups', 'lookup', 'dns', 'send']
const SOURCE = ['.tsx', '.ts', '.jsx', '.js']
const ASSETS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.txt', '.md']
const MAX_FILES = 200
// The file names Desktop installs (PluginPackage.IsSafePath): no spaces, no hidden files, plain letters, 200 characters at most.
const SAFE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/
const MAX_UNPACKED = 25 * 1024 * 1024
const MAX_PACKED = 10 * 1024 * 1024

export class ExtensionError extends Error {}

const fail = (message) => {
  throw new ExtensionError(message)
}

/** The checks Desktop makes when it installs, made early with clearer words. Desktop checks again; it decides. */
export function checkManifest(manifest) {
  const problems = []
  const text = (name, value, max) => {
    if (typeof value !== 'string' || !value.trim() || value !== value.trim() || value.length > max || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}]/u.test(value))
      problems.push(`"${name}" must be plain text of at most ${max} characters.`)
  }
  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(manifest.name ?? '')) problems.push('"name" must be 3 to 50 lowercase letters, digits and hyphens.')
  if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(manifest.version ?? '')) problems.push('"version" must look like 1.2.3.')
  text('title', manifest.title, 60)
  text('author', manifest.author, 60)
  text('description', manifest.description, 300)
  for (const permission of manifest.permissions ?? []) {
    if (!PERMISSIONS.includes(permission) && !/^send:([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(permission))
      problems.push(`"${permission}" is not a permission. Microsoft Graph goes under "graph".`)
  }
  for (const category of manifest.categories ?? []) {
    if (!CATEGORIES.includes(category)) problems.push(`"${category}" is not a category: ${CATEGORIES.join(', ')}.`)
  }
  const scopes = manifest.graph?.scopes ?? []
  for (const scope of scopes) {
    if (!/^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9_-]+){1,5}$/.test(scope) || scope.endsWith('.default'))
      problems.push(`"${scope}" is not a Microsoft Graph permission name, such as User.Read.All.`)
    else if (!manifest.graph.write && !scope.split('.').some((part) => part === 'Read' || part === 'ReadBasic'))
      problems.push(`${scope} can change a tenant, so it needs "write": true under "graph".`)
  }
  const commands = manifest.commands ?? []
  if (!Array.isArray(commands) || commands.length === 0 || commands.length > 20) problems.push('"commands" must list 1 to 20 commands.')
  const names = new Set()
  for (const command of Array.isArray(commands) ? commands : []) {
    if (!/^[a-z0-9]([a-z0-9-]{0,48}[a-z0-9])?$/.test(command.name ?? '') || names.has(command.name))
      problems.push('Each command needs its own "name" of lowercase letters, digits and hyphens.')
    // Its script would be maester.js, which Desktop serves as its own frame script.
    if (command.name === 'maester') problems.push('A command can\'t be named "maester".')
    names.add(command.name)
    text(`${command.name}.title`, command.title, 40)
    text(`${command.name}.description`, command.description, 200)
    if ((command.mode ?? 'view') !== 'view') problems.push(`"${command.name}" has mode "${command.mode}"; only "view" runs today.`)
    const opens = command.opens ?? ['page']
    // Desktop refuses an empty list, a place twice or an unknown place (PluginManifest.ParsePackage).
    if (!Array.isArray(opens) || opens.length === 0 || new Set(opens).size !== opens.length || opens.some((place) => !PLACES.includes(place)))
      problems.push(`"opens" of "${command.name}" must list page, run or tenant, each once.`)
  }
  return problems
}

// A native <select> or <datalist> fails the build: every dropdown in Maester is the custom one (design.md).
// Lower case in code, where <Select> is a component; any case in HTML.
const NATIVE_SOURCE = /<\s*(select|datalist)\b|createElement\(\s*['"`](select|datalist)['"`]/
const NATIVE_HTML = /<\s*(select|datalist)\b/i
// In a bundle, only JSX that renders one: (0,r.jsx)("select", …). React DOM's own document.createElement("select") is how it
// draws any select, so createElement is checked in the source only.
const NATIVE_BUNDLE = /\bjsx(?:s|DEV)?\)?\(\s*["'](select|datalist)["']/

/** Where a native dropdown is: in the source, or in what the bundle renders (a library's too). */
export function findNativeSelects(files) {
  const found = []
  for (const [name, content] of files) {
    const lines = content.split('\n')
    lines.forEach((line, index) => {
      const pattern = name.startsWith('dist/') ? NATIVE_BUNDLE : name.endsWith('.html') ? NATIVE_HTML : NATIVE_SOURCE
      if (pattern.test(line)) found.push(`${name}:${index + 1}`)
    })
  }
  return found
}

function readManifest(root) {
  const file = path.join(root, 'package.json')
  if (!fs.existsSync(file)) fail(`There is no package.json in ${root}.`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`package.json is not valid JSON: ${error.message}`)
  }
}

function sourceFiles(folder) {
  if (!fs.existsSync(folder)) return []
  return fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(tsx?|jsx?|html|css)$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

/** Checks package.json and the source. Returns the manifest and, for each command, its source file. */
export function lint(root) {
  const manifest = readManifest(root)
  const problems = checkManifest(manifest)
  const entries = new Map()
  for (const command of Array.isArray(manifest.commands) ? manifest.commands : []) {
    const file = SOURCE.map((extension) => path.join(root, 'src', `${command.name}${extension}`)).find((candidate) => fs.existsSync(candidate))
    if (file) entries.set(command.name, file)
    else problems.push(`Command "${command.name}" needs src/${command.name}.tsx (or .ts, .jsx, .js).`)
  }
  const native = findNativeSelects(sourceFiles(path.join(root, 'src')).map((file) => [path.relative(root, file), fs.readFileSync(file, 'utf8')]))
  for (const where of native) problems.push(`${where}: use the custom dropdown, never a native <select> or <datalist>.`)
  if (problems.length) fail(`${manifest.name ?? 'This extension'} can't be built:\n- ${problems.join('\n- ')}`)
  return { manifest, entries }
}

const page = (title, name, css) =>
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title.replace(/[<>&"]/g, '')}</title>
${css ? `<link rel="stylesheet" href="${name}.css" />\n` : ''}</head>
<body>
<div id="root"></div>
<script src="maester.js"></script>
<script src="${name}.js"></script>
</body>
</html>
`

// Any way a module can have a default export; the generated entry then checks for it at run time.
const MAY_EXPORT_DEFAULT = /\bexport\s+default\b|\bexport\s*\{[^}]*\bdefault\b[^}]*\}/

/** Builds dist/ and packs it into {name}.maesterext. Returns the path of the file. */
export async function build(root, { quiet = false } = {}) {
  const { manifest, entries } = lint(root)
  const dist = path.join(root, 'dist')
  fs.rmSync(dist, { recursive: true, force: true })
  fs.mkdirSync(dist, { recursive: true })
  for (const command of manifest.commands) {
    const file = entries.get(command.name)
    const source = fs.readFileSync(file, 'utf8')
    // A default export (in any spelling, re-exports too) is a React component, mounted by the SDK; anything else is a plain script.
    // Checked on the module itself at run time, so `export { Main as default }`, `export { default } from` and memo/forwardRef components mount as well.
    const contents = MAY_EXPORT_DEFAULT.test(source)
      ? `import * as command from ${JSON.stringify(file)}\nimport { mount } from '@maester/api/react'\nif (typeof command.default === 'function' || (typeof command.default === 'object' && command.default !== null)) mount(command.default)\n`
      : `import ${JSON.stringify(file)}\n`
    await esbuild.build({
      stdin: { contents, resolveDir: root, loader: 'js', sourcefile: `${command.name}.entry.js` },
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: 'es2022',
      minify: true,
      legalComments: 'none',
      jsx: 'automatic',
      outfile: path.join(dist, `${command.name}.js`),
      loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl', '.woff': 'dataurl', '.woff2': 'dataurl', '.ttf': 'dataurl' },
      define: { 'process.env.NODE_ENV': '"production"' },
      logLevel: quiet ? 'silent' : 'warning',
    })
    const css = fs.existsSync(path.join(dist, `${command.name}.css`))
    fs.writeFileSync(path.join(dist, `${command.name}.html`), page(command.title, command.name, css))
  }
  const assets = path.join(root, 'assets')
  if (fs.existsSync(assets)) {
    for (const entry of fs.readdirSync(assets, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !ASSETS.includes(path.extname(entry.name).toLowerCase())) continue
      const target = path.join(dist, 'assets', path.relative(assets, path.join(entry.parentPath, entry.name)))
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(path.join(entry.parentPath, entry.name), target)
    }
  }
  fs.copyFileSync(path.join(root, 'package.json'), path.join(dist, 'package.json'))
  const files = listFiles(dist)
  const native = findNativeSelects(files.filter(([name]) => name.endsWith('.js')).map(([name, content]) => [`dist/${name}`, content.toString('utf8')]))
  if (native.length) fail(`The bundle renders a native <select> or <datalist> (${native.join(', ')}). Use the custom dropdown, in your code and the libraries you use.`)
  const unsafe = files.map(([name]) => name).filter((name) => name.length > 200 || !SAFE_PATH.test(name))
  if (unsafe.length) fail(`Desktop won't install files with these names: ${unsafe.join(', ')}. Use letters, digits, dots, hyphens and underscores, with no spaces or leading dot.`)
  if (files.length > MAX_FILES) fail(`dist/ holds more than ${MAX_FILES} files.`)
  if (files.reduce((sum, [, content]) => sum + content.length, 0) > MAX_UNPACKED) fail('dist/ is larger than 25 MB.')
  const packed = zip(files)
  if (packed.length > MAX_PACKED) fail('The packed extension is larger than 10 MB.')
  const target = path.join(root, `${manifest.name}.maesterext`)
  fs.writeFileSync(target, packed)
  return target
}

function listFiles(folder) {
  return fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, '/'))
    .sort()
    .map((name) => [name, fs.readFileSync(path.join(folder, name))])
}

/** Files as a zip. The same files always give the same bytes, and so the same SHA-256. */
export function zip(files) {
  const parts = []
  const directory = []
  let offset = 0
  for (const [name, content] of files) {
    const packed = zlib.deflateRawSync(content, { level: 9 })
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(0x0800, 2)
    common.writeUInt16LE(8, 4)
    common.writeUInt16LE(0x21, 8)
    common.writeUInt32LE(zlib.crc32(content), 10)
    common.writeUInt32LE(packed.length, 14)
    common.writeUInt32LE(content.length, 18)
    common.writeUInt16LE(Buffer.byteLength(name), 22)
    const place = Buffer.alloc(14)
    place.writeUInt32LE(offset, 10)
    const entry = Buffer.concat([Buffer.from('PK\x03\x04'), common, Buffer.from(name), packed])
    parts.push(entry)
    directory.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, place, Buffer.from(name))
    offset += entry.length
  }
  const end = Buffer.alloc(18)
  end.writeUInt16LE(files.length, 4)
  end.writeUInt16LE(files.length, 6)
  end.writeUInt32LE(Buffer.concat(directory).length, 8)
  end.writeUInt32LE(offset, 12)
  return Buffer.concat([...parts, ...directory, Buffer.from('PK\x05\x06'), end])
}

async function dev(root) {
  let last = ''
  const once = async () => {
    try {
      const file = await build(root, { quiet: true })
      console.log(`${new Date().toLocaleTimeString()} built ${path.relative(process.cwd(), file)}. Install it on Desktop's Extensions page.`)
      last = ''
    } catch (error) {
      if (error.message !== last) console.error(error.message)
      last = error.message
    }
  }
  await once()
  let timer
  fs.watch(root, { recursive: true }, (_event, name) => {
    if (!name || name.startsWith('dist') || name.startsWith('node_modules') || name.endsWith('.maesterext')) return
    clearTimeout(timer)
    timer = setTimeout(once, 150)
  })
}

async function main([command = 'build', folder = '.']) {
  const root = path.resolve(folder)
  try {
    if (command === 'build') console.log(path.relative(process.cwd(), await build(root)) || root)
    else if (command === 'lint') {
      lint(root)
      console.log('Ready to build.')
    } else if (command === 'dev') await dev(root)
    else if (command === 'publish')
      fail('Publishing to the Maester Store comes with the Store. For now, share the .maesterext file that `maester build` makes.')
    else fail(`maester ${command}? Use build, dev, lint or publish.`)
  } catch (error) {
    if (!(error instanceof ExtensionError)) throw error
    console.error(error.message)
    process.exitCode = 1
  }
}

// Run as the maester command (through node_modules/.bin, a link), not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) await main(process.argv.slice(2))
