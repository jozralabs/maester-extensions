<p align="center">
  <a href="https://maester.pro"><img src=".github/images/social-card.png" alt="Maester Pro Extensions: open source reports and tools for people who look after Microsoft 365 tenants" width="820"></a>
</p>

# Maester Extensions

Open source extensions for [Maester Pro](https://maester.pro), the desktop app for people who look after Microsoft 365 tenants. Each
one adds a page to Maester Pro, and you can change it or build your own with TypeScript and React.

**[Download Maester Pro](https://maester.pro/download)** · **[Docs](https://maester.pro/docs)** · **[Build an extension](packages/api/GUIDE.md)** · **[Contribute](CONTRIBUTING.md)**

## Extensions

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

## Build your own

An extension runs in a sandbox and does only what the person allowed. Through Maester Pro's API it can read test results, backups and
Microsoft Graph, look up tenants and DNS, keep its own database and save files.

1. [Propose it](https://github.com/jozralabs/maester-extensions/issues/new?template=3-new-extension.yml), so we can agree that it fits.
2. Follow [the guide](packages/api/GUIDE.md), with [Tenant lookup](extensions/tenant-lookup) as the example.
3. Open a pull request. [CONTRIBUTING.md](CONTRIBUTING.md) says what we look for.

## What is here

- `extensions/` has a folder for each extension, with its `package.json`, source and tests.
- `packages/api` is `@maester/api`: the functions an extension calls, their types, React hooks and the `maester` build tool.

## How an extension reaches people

Maester reviews every change. An extension that comes with Maester Pro ships as a fixed, reviewed version, so a change merged here
arrives with a later Maester Pro release. Every extension is also built from its source here and signed for the Maester Store, first for
our own Dev builds and then for everyone. Maester Pro shows the version and its SHA-256 under **Details**.

## Help

- **An extension**: [open an issue](https://github.com/jozralabs/maester-extensions/issues/new/choose) here.
- **Maester Pro**: read [the docs](https://maester.pro/docs) or [get support](https://maester.pro/docs/support).
- **A security problem**: [report it privately](SECURITY.md).

Maester Pro is built on [Maester](https://maester.dev), the open source test framework for Microsoft 365 security.

## License

[MIT](LICENSE)
