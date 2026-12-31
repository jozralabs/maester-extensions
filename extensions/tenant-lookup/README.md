# Tenant lookup

Type a domain, a sign-in name, a tenant ID or an Azure subscription ID, and see what is public about the tenant and its domains.
It needs no sign-in, and comes with [Maester Pro](https://maester.pro/docs/tenant-lookup).

## How it is put together

| File | What it does |
| --- | --- |
| [input.ts](src/input.ts) | Reads what was typed or pasted, web addresses too |
| [find.ts](src/find.ts) | Asks Maester Pro about the tenant, and puts the answers together |
| [domain.ts](src/domain.ts) | Asks the DNS questions for a domain, and checks DNSSEC, CAA and the name servers |
| [mail.ts](src/mail.ts) | Says what MX, SPF, DKIM, DMARC, MTA-STS, DANE, TLS report and BIMI records mean |
| [services.ts](src/services.ts) | Names for the services it recognizes |
| [dns.ts](src/dns.ts) | Sends DNS questions together, and each one once |
| [export.ts](src/export.ts) | Markdown, CSV and JSON |
| [lookup.tsx](src/lookup.tsx) and the other `.tsx` files | The page |

It is a good extension to learn from. It uses `lookup`, `dns`, `tenants`, `app`, `graph` and `saveFile` from `@maester/api`.

## What it asks for

| Permission | Why |
| --- | --- |
| `lookup` | The tenant's name, logo, ID, cloud, region and sign-in, from Microsoft's public endpoints |
| `dns` | The DNS checks. Maester Pro asks the person the first time |
| `tenants` | To say when a tenant is already in Maester Pro, and to open Add tenant |
| `graph`, `Domain.Read.All` | The full list of domains of a tenant the person is signed in to |
| `saveFile` | To save the results |
