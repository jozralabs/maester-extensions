# Contribute

Thank you for helping. Small pull requests are the easiest to review: one check, one service name or one fix at a time.

## Improve Tenant lookup

- **A service it doesn't recognize.** Add a line to [services.ts](extensions/tenant-lookup/src/services.ts): the host or record to look for, and the name to
  show. It covers sign-in services, mail services, DNS hosts and TXT records.
- **A new check, or better advice.** Checks are in [mail.ts](extensions/tenant-lookup/src/mail.ts) and [domain.ts](extensions/tenant-lookup/src/domain.ts). Say in a sentence what was
  found, and in another what to do about it. Add a test for each answer it can give.
- **A wrong result.** Open an issue with the domain and what you expected. Leave out anything that isn't public.

Every answer comes from Microsoft's public endpoints or public DNS. An extension never contacts the organization's own servers, and
never says whether a person's account exists.

## Make a new extension

1. Open an issue first, so we can agree that it fits.
2. Copy `extensions/tenant-lookup` to `extensions/your-extension` and change its `package.json`. `name` must match the folder.
3. Ask for as few `permissions` as you can. [The guide](packages/api/GUIDE.md) lists them.

## Before you open a pull request

```bash
npm run typecheck
npm test
npm run build
```

- Use the colors and fonts Maester Pro gives (`--maester-…`), so the extension works in light and dark.
- Use buttons or a custom list in place of `<select>`: the build refuses a native dropdown.
- Put text from a lookup on the page as text, never as HTML.
- Ask in the issue before you add a package or a permission.

By contributing, you agree that your work is under the [MIT license](LICENSE).

## Report a security problem

Use **Report a vulnerability** on this repository's **Security** tab, not an issue.
