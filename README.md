# Maester Extensions

Open source extensions for [Maester Pro](https://maester.pro), the desktop app for checking Microsoft 365 tenants. Each extension is a page
inside Maester Pro, written in TypeScript and React. It runs in a sandbox and does only what the person allowed.

| Extension | What it does | |
| --- | --- | --- |
| [Tenant lookup](extensions/tenant-lookup) | Finds a Microsoft tenant from a domain, a sign-in name or an ID, and checks each domain's sign-in, mail and DNSSEC | Comes with Maester Pro |

## Try a change

You need [Node.js](https://nodejs.org) 22 or later and Maester Pro.

```bash
npm install
npm test
npm run build
```

Then, in Maester Pro, turn on **Settings** > **Maester Labs**, open **Extensions** and select **Install from a file**. An extension that comes with
Maester Pro is already installed under its own name, so give your copy another `name` in its `package.json` to try it beside the original.

[CONTRIBUTING.md](CONTRIBUTING.md) says how to add to an extension or make a new one, and [the guide](packages/api/GUIDE.md) says what
Maester Pro's API offers.

## What is here

- `extensions/` has a folder for each extension, with its `package.json`, source and tests.
- `packages/api` is `@maester/api`: the functions an extension calls, their types, React hooks and the `maester` build tool.

## How an extension reaches people

Maester reviews every change. An extension that comes with Maester Pro ships as a fixed, reviewed version, so a change merged here
arrives with a later Maester Pro release. Maester Pro shows the version and its SHA-256 under **Details**.

## License

[MIT](LICENSE)
