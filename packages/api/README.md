# @maester/api

Build [Maester Pro](https://maester.pro) extensions: reports, dashboards and tools that run in Maester Pro's sandbox.

Start from [Tenant lookup](../../extensions/tenant-lookup), and read [the guide](GUIDE.md) for the manifest, the permissions and every call.

- `@maester/api`: tenants, results, snapshots, Microsoft Graph (reads, and changes the person confirms), saving files and settings.
- `@maester/api/react`: `useTenants`, `useGraph`, `usePromise`, `useTheme`, and `mount`.
- `maester build | dev | lint`: checks `package.json` and the source, bundles each command, and packs `{name}.maesterext`.
