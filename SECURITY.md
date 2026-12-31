# Security

## Report a problem

Please don't open a public issue. [Report it privately](https://github.com/jozralabs/maester-extensions/security/advisories/new)
instead, with the extension, its version and the steps to see the problem.

Report a problem in Maester Pro itself, such as a way out of the sandbox, the same way.

## What protects the person using an extension

- An extension runs in a sandbox. It can't use the network, read files or reach the rest of Maester Pro except through the API.
- It gets only the permissions the person approved, and asks again when an update needs more.
- A change to a tenant is sent only after the person confirms that change.
- Every change here is reviewed, and an extension that comes with Maester Pro ships as a fixed version with a known SHA-256.

[The guide](packages/api/GUIDE.md) has the details. [Your data](https://maester.pro/docs/your-data) says what Maester Pro keeps and
where.
