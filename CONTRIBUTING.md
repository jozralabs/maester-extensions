# Contribute

Thank you for helping. Small pull requests are the easiest to review: one check, one service name or one fix at a time.

## Improve Tenant lookup

- **A service it doesn't recognize.** Add a line to [services.ts](extensions/tenant-lookup/src/services.ts): the host or record to look for, and the name to
  show. It covers sign-in services, mail services, DNS hosts and TXT records.
- **A new check, or better advice.** Checks are in [mail.ts](extensions/tenant-lookup/src/mail.ts) and [domain.ts](extensions/tenant-lookup/src/domain.ts). Say in a sentence what was
  found, and in another what to do about it. Add a test for each answer it can give.
- **A wrong result.** Open an issue with the domain and what you expected. Leave out anything that isn't public.
- **A logo.** Put the SVG in [logos](extensions/tenant-lookup/src/logos), add it to [logos.ts](extensions/tenant-lookup/src/logos.ts) under the service's
  name, and say in the [README](extensions/tenant-lookup/src/logos/README.md) there where it is from. Use a drawing whose license allows it.

Answers come from Microsoft's public endpoints or public DNS. Anything on the organization's own servers, such as AD FS or its BIMI logo, is
read only after the person selects a button for it. Ask only for public pages, never try a sign-in, and never say whether a person's account exists.

## Make a new extension

1. [Propose it](https://github.com/jozralabs/maester-extensions/issues/new?template=3-new-extension.yml) first, so we can agree that it fits.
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

## What happens next

1. The checks run once we approve them for a new contributor. The pull request has to build and pass its tests.
2. Maester reviews the code, what it asks for and how it looks. A change to what an extension may do takes longest.
3. We merge it as one commit. It reaches people as [the README](README.md#how-an-extension-reaches-people) says.

Be kind and assume good intent, in issues and in reviews. We remove comments that aren't.

By contributing, you agree that your work is under the [MIT license](LICENSE).

## Report a security problem

[SECURITY.md](SECURITY.md) says how. Please don't open an issue for it.
