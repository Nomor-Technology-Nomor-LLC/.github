# Privacy & Public Allowlist Policy

This repository hosts the **public** GitHub Organization Profile for **Nomor Technology | Nomor LLC**. Because the organization also holds private client repositories and internal engineering systems, every file committed here must follow strict public-allowlist discipline.

## Public Allowlist (Permitted)

Only information from the following verified public sources may appear in this repository:

1. **Live public pages on `nomor.tech`** (`/`, `/about`, `/services`, `/work`, `/contact`, `/insights`) — including published service pillars, group company descriptions, office addresses, business email (`hello@nomor.tech`), and client case studies cleared for public display.
2. **Public group company websites** (`limicreatives.com`, `protozoahost.com`) and public product names announced on `nomor.tech`.
3. **Verifiable public GitHub repositories, pull requests, issues, and releases** — counts and benchmarks must match live public GitHub data at the time of update.
4. **Public organization contact channels** — `https://nomor.tech`, `https://nomor.tech/contact`, and `hello@nomor.tech`.

## Strict Denylist (Never Commit)

Never add any of the following anywhere in this repository (including docs, commit messages, PR descriptions, SVG titles/descriptions, or comments):

- **Private repositories or client code:** Names, URLs, snippets, screenshots, metrics, or descriptions of any private organization repository.
- **Internal mirrors or engineering harnesses:** Internal mirror names, self-hosted VCS paths, or internal tooling/harness identifiers.
- **Internal or staging infrastructure:** Internal network hostnames, staging domains, VPN endpoints, unpublished staging URLs, or unpublished staging commit hashes.
- **Personal phone numbers & messaging links:** Personal mobile numbers, WhatsApp phone numbers, or direct phone/messaging links. Route all inquiries strictly through `https://nomor.tech/contact` and `hello@nomor.tech`.
- **Local workstation paths:** Absolute developer machine paths or file URIs.
- **Internal tracking data:** Unpublished client names, internal project codenames, or internal issue/ticket IDs.
- **Credentials & secrets:** Tokens, API keys, passwords, or private cryptographic keys.

## Automated Enforcement

Every push and pull request runs `node scripts/check-privacy.mjs` via GitHub Actions (`.github/workflows/verify-profile.yml`). The check fails if it detects:

- Forbidden hostname, harness, phone/messaging, local-path, ticket-ID, secret, or private-repository link patterns
- Malformed or unsafe SVG XML files
- Unbalanced `<details>`/`<summary>` accordions, missing blank lines required for GFM rendering, or inconsistent table column counts
- Unpinned, stale, missing, or orphaned SVG image references in `profile/README.md`

## Pre-Merge Checklist

- [ ] Every factual claim, count, and portfolio link traces to a live public source on the allowlist.
- [ ] No phone numbers, private repository links, internal URLs, local paths, or secrets were introduced.
- [ ] Any modified SVGs were rendered to PNG in `.preview/` and visually inspected for overlap, clipping, and dark/light contrast.
- [ ] SVG changes were committed before updating `profile/README.md` with the new immutable 40-character commit SHA.
- [ ] `node scripts/check-privacy.mjs` exits with code `0`.
