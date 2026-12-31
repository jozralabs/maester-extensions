# Extensions for Maester Pro

An extension adds reports, dashboards and tools to Maester Pro: a page in the menu, a view on a run, or an action on a
tenant. It is a folder of TypeScript or JavaScript with a `package.json`, built into one `.maesterext` file that someone
installs from the **Extensions** page. Extensions run in a sandbox, do only what the person approved, and send a change to a
tenant only when the person confirms it.

## Make one

Copy `extensions/tenant-lookup` in this repository to `extensions/my-report` and change its `package.json`, then:

```bash
npm install
cd extensions/my-report
npm run build      # checks it and makes my-report.maesterext
npm run dev        # the same on every save
```

Install `my-report.maesterext` on the Extensions page.

```
my-report/
  package.json
  src/
    main.tsx        one file per command, named after it
  assets/           images and text files it shows (optional)
```

```json
{
  "name": "my-report",
  "title": "My report",
  "description": "Shown on the approval screen: what it does, in a sentence.",
  "author": "your-github-name",
  "version": "1.0.0",
  "license": "MIT",
  "categories": ["Reports", "Identity"],
  "permissions": ["tenants", "results"],
  "graph": { "scopes": ["User.Read.All", "AuditLog.Read.All"], "write": false },
  "commands": [
    { "name": "main", "title": "My report", "description": "What this view shows", "opens": ["page", "tenant"] }
  ],
  "scripts": { "build": "maester build", "dev": "maester dev", "lint": "maester lint" },
  "dependencies": { "@maester/api": "^0.1.0", "react": "^19.2.7", "react-dom": "^19.2.7" }
}
```

- `name` is its ID: 3 to 50 lowercase letters, digits and hyphens. `title`, `description`, `author` and `version` are required.
- `commands` lists 1 to 20 views. Each one's source is `src/{name}.tsx` (or `.ts`, `.jsx`, `.js`). `opens` says where it shows:
  `page` (the menu), `run` (a button on a run) and `tenant` (the tenant's menu); the default is `page`. `mode` can only be
  `view` for now.
- `categories` come from: Reports, Dashboards, Tools, Identity, Devices, Exchange, Security, Compliance, Backups. The default is Reports.
- npm's own fields (`scripts`, `dependencies`, `license`, `private` and the rest) are allowed and not read. Any other field
  Maester Pro doesn't know is refused, so nothing an extension asks for goes unseen.

A command that has a default export is a React component, and the build mounts it. Anything else is a plain script that
draws into `<div id="root">`.

```tsx
import { useGraph } from '@maester/api/react'

export default function StaleGuests() {
  const guests = useGraph<{ value: { displayName: string }[] }>("/users?$filter=userType eq 'Guest'".replaceAll(' ', '%20'))
  if (guests.error) return <p>{guests.error.message}</p>
  return <ul>{guests.data?.value.map((guest) => <li key={guest.displayName}>{guest.displayName}</li>)}</ul>
}
```

`maester build` checks `package.json` and the source the way Maester Pro will, bundles each command into one classic script and
an HTML page in `dist/`, and packs `dist/` into `{name}.maesterext`. The same source always makes the same file, so its SHA-256
can be compared.

**No native dropdowns.** A `<select>` or `<datalist>` in the source, or rendered by the bundle (a library's too), fails the
build: every dropdown in Maester is the custom one. Build your own controls, charts and layouts as you like.

## What it can ask for

| Permission | API | Risk | |
| --- | --- | --- | --- |
| `results` | `runs()`, `results()`, `latestResults()` | Low | Runs and what each test found. Not the computer's name, the sign-in or the Maester settings |
| `snapshots` | `snapshots()`, `snapshot(id)` | Low | Configuration snapshots: policies and settings as Microsoft Graph returned them |
| `tenants` | `tenants()`, `app.addTenant()`, `app.openTenant()` | Low | Name, domain, ID, environment and tags of the tenants it may use; opens Add tenant filled in, or a tenant's page |
| `saveFile` | `saveFile(name, data)` | Low | A file for the person to save |
| `settings` | `settings.get()`, `settings.set(value)` | Low | One JSON object of up to 64 KB, encrypted, deleted with the extension |
| `store` | `store.query()`, `.exec()`, `.batch()`, `.migrate()` | Low | Its own SQLite database: up to 100 MB, encrypted, kept through updates, deleted with the extension |
| `backups` | `backups.list()`, `.changes()`, `.objects()`, `.object()`, `.compare()` | Low | The tenants' backups and what changed between them. Read only |
| `lookup` | `lookup.details()`, `.tenant()`, `.realm()`, `.domains()`, `.subscription()`, `.cloudSync()`, `.certificateSignIn()` | Low | Public Microsoft lookups that say what any tenant is, without a sign-in. 300 a minute, 10 of them about an account |
| `dns` | `dns.query([{ name, type }])` | High | Public DNS records with their DNSSEC result, from Cloudflare or Google |
| `graph` | `graph.get()`, `graph.all()`, `graph.batch()` | Low | Microsoft Graph reads: GET requests, and `$batch` requests whose parts are all GET |
| `graph.scopes` | | Low for read permissions | Delegated permissions it needs beyond the sign-in's own; each tenant approves the missing ones |
| `graph.write: true` | `graph.post()`, `.put()`, `.patch()`, `.delete()` | High | Changes, each confirmed by the person |
| `send:api.example.com` | `send(url, …)` | High | A GET or POST request to that host |
| `send` | `send(url, …)` | High | The same to any host, each allowed by the person the first time |
| None | `app.openLink(url)` | | An https link in the person's browser, when they select it |

An extension takes the tier of its riskiest permission. The tier shows on the Extensions page and the approval screen.
Methods return promises; a refusal rejects with an `Error` whose `message` you can show.

**Which tenant.** `await context()` is `{view, command, tenantId, runId}`. On a run or a tenant, calls use that tenant unless you
pass `{ tenantId }`. A page has no tenant: ask for `tenants` and let the person choose.

**Reading Microsoft Graph.** An extension runs on this computer with the person's own sign-in, so it is not held to paths:
any GET under `/v1.0` or `/beta` works, with any query options (`$expand` too). Paths are v1.0 unless they start with `/beta`.
Spaces and other reserved characters in a query must be percent-escaped. Pass `@odata.nextLink` back to read the next page, or
use `graph.all()`. A `$batch` holds up to 20 requests; only their `id`, `method`, `url` and, for a change, `body` are sent.

**Graph permissions.** List them in `graph.scopes`. A permission that can change something (anything without a `Read` or
`ReadBasic` part, such as `ReadWrite`, `Create` or `Send`) needs `"write": true`. After installing, the extension's details list
each tenant as Ready, Needs approval (with Approve, a Microsoft sign-in that adds only what is missing), Needs an admin (the
tenant reads through an app connection, whose permissions are set in Entra) or Sign in first. A strip above its page names the
tenants still waiting. A permission it gets joins Maester Pro's sign-in for that tenant.

**Changing a tenant.** With `"write": true`, a POST, PUT, PATCH or DELETE (or a `$batch` holding one) doesn't go to Graph: Maester Pro
shows the person a card with the tenant, the method, the path and the body, and sends it with their sign-in only when they
choose **Make this change**. The promise then resolves with Graph's answer, or rejects with "You cancelled this change". Each
change is listed under **Changes it made** on the extension's details, with Graph's answer. The sign-in's token carries every
permission the person gave Maester Pro in that tenant, not only the extension's, so the card is what holds a change back,
and says so.

**Sending.** `await send(url, { method, headers, body })` returns `{status, body}`. Only `https`, port 443, the exact host and
public addresses. Redirects are not followed, a proxy is not used, and the headers can be `Accept`, `Authorization`,
`Content-Type` and `X-…`. Name each host you know as `send:<host>`, so the person approves it when they install. For an address
that is only known later, such as one the person types, ask for `send`: the first request to each host shows a card that names
it, and the call waits for the answer. A no rejects the call with an error to show. What the person allowed is listed on the
extension's details, with **Take back**.

**Links.** `await app.openLink(url)` opens an `https` page in the person's browser. Call it from the click or key press itself: one click
opens one link, and a call without a click is refused. `microsoft.com`, its subdomains and `aka.ms` open at once. For any
other site, and for a Microsoft sign-in page, Maester Pro first shows the person the whole address; after a yes, that address opens
without asking until the extension is closed. It resolves to `true`, or to `false` when the person says no. An `<a href>` in the page doesn't open by itself.

```jsx
<a href={url} onClick={(event) => { event.preventDefault(); app.openLink(url).catch(show) }}>What is AD FS?</a>
```

**Every tenant.** `runs`, `latestResults`, `snapshots`, `backups.list`, `backups.changes` and Graph reads (a GET, or a `$batch` of
GETs) take `{ tenants: 'all' }`: every tenant the extension may use, four at a time, as one row per tenant,
`{tenantId, tenantName, state, result, missing, error}`. `state` is `ok`, `needsApproval` (with the `missing` Graph permissions),
`needsSignIn` or `error`, so one tenant that can't answer doesn't fail the report. `graph.all(path, { tenants: 'all' })` follows
each tenant's pages. A change goes to one tenant at a time; a write with `tenants: 'all'` is refused.

**Its own database.** `store` is SQLite. Placeholders are numbered (`?1`, `?2` with a list) or named (`$name` with an object);
values are text, numbers, booleans (stored as 1 and 0), null, and anything else as JSON text. `query` returns up to 10,000 rows,
with blobs as base64. `batch` runs up to 100 statements in one transaction. `migrate([...steps])` runs each step once, in order,
and remembers where it got to; add steps, never change one that has shipped. A statement stops after 10 seconds. The database
can't attach other files, change pragmas, vacuum, load code, or begin and end transactions: each call is its own.

```js
await store.migrate(['create table notes (id integer primary key, tenant text, text text)'])
await store.exec('insert into notes (tenant, text) values (?1, ?2)', [tenantId, 'Checked'])
const notes = await store.query('select * from notes where tenant = $tenant', { tenant: tenantId })
```

**Backups.** The backups Maester Pro keeps on this computer: `list()`, `changes({ days })` (1 to 365), `objects(backupId, { type })`,
`object(sha256)` for one object's content, and `compare(from, to)` for two backups. Comparing with the tenant now reads the tenant,
so it stays in Maester Pro's Backups page.

**Looking up a tenant.** `lookup.details(domainOrId)` is what Maester Pro finds when a tenant is added: `state`, name, logo, cloud, region
and how the domain signs in, with the address of its federation server, and whether the tenant is `unmanaged` (nobody is its administrator). It takes a domain, a tenant ID or an Azure subscription ID.
`lookup.tenant(domainOrId)` says whether a domain or tenant ID is an Entra tenant, with its ID, cloud and
region. `lookup.realm(email)` says how a domain signs in (Managed or Federated), its brand name and federation server.
`lookup.domains(domain)` lists the domains of the same tenant that Exchange Online names, which is usually only the one you
ask about. `lookup.subscription(id)` gives the tenant an Azure subscription belongs to. Maester Pro makes the requests to Microsoft's public endpoints;
no sign-in or tenant data goes with them.
`lookup.cloudSync(domain)` takes a tenant's `.onmicrosoft.com` name and says whether Entra Connect cloud sync is set up, and
`lookup.certificateSignIn(name)` whether an account is offered a certificate. Neither says whether an account exists.

**DNS.** `dns.query(questions)` takes up to 60 `{ name, type, unchecked }` at once, 3,000 a minute, and answers in the same order:
`{ status, secure, records, alias, comment }`. `secure` means DNSSEC was checked and holds. A `status` of 2 that turns into an answer with
`unchecked: true` means the domain's DNSSEC is broken; `null` means DNS could not be reached.

**Saving.** `.csv`, `.docx`, `.json`, `.md`, `.pdf`, `.png`, `.pptx`, `.txt` and `.xlsx`, up to 50 MB.

## How it looks

Maester Pro sets the app's colours on `<html>` as `--maester-ink`, `-ink-2`, `-ink-3`, `-paper`, `-canvas`, `-subtle`, `-line`,
`-brand`, `-ember`, `-pass`, `-warn` and `-fail`, its fonts as `--maester-font-sans` and `-font-mono`, and `data-theme` to `light` or
`dark`. They follow the person's theme; `onTheme(listener)` (or `useTheme()`) tells a chart to redraw.

## What the sandbox stops

An extension runs in a frame with an origin of its own. These don't work, whatever its permissions:

- network requests of any kind (`fetch`, WebSocket, WebRTC, images or scripts from elsewhere), links (use `app.openLink`), forms and pop-ups (a `<form>` can't submit: use a button and a key handler);
- reading the app's page, cookies, `localStorage`, workers and frames inside it;
- inline scripts and `eval`: the build puts every script in a file;
- `<script type="module">` and web fonts from files, which a browser won't load in such a frame. The build makes classic
  scripts and inlines fonts and images it imports.

A `.maesterext` holds at most 200 files and 25 MB unpacked (10 MB packed), of type `.html`, `.js`, `.css`, `.png`, `.jpg`,
`.gif`, `.webp`, `.svg`, `.txt` and `.md`.

## Menu, updates and older plugins

The page commands of an extension show in the menu under **Extensions**; switch one off with **In the menu** on its details.
Install a file with the same `name` to update it. Its settings, tenants, menu choices and on/off switch stay. When it asks for a
permission that was not approved before, the person has to approve it, and the installed version stays until they do.

A zip with an older `plugin.json` (`id`, `name`, `publisher`, `version`, `summary`, `permissions`, `adds`) still installs, shown as
the older plugin format. Its `graph:/path` permissions now mean reading Microsoft Graph, which the person approves when it is
installed. One installed before keeps its approval for one path, which no longer reads anything: install it again to approve.
