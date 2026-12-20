# Nomor Technology | Nomor LLC — `.github`

Maintainer repository for the public GitHub Organization Profile at [github.com/Nomor-Technology-Nomor-LLC](https://github.com/Nomor-Technology-Nomor-LLC).

> **Privacy notice:** Before making any edit, read [PRIVACY.md](./PRIVACY.md). Only publicly approved information from `nomor.tech` and verifiable public GitHub repositories may be published here.

## Repository Structure

```text
.
├── .github/workflows/
│   └── verify-profile.yml     # CI privacy, XML, Markdown & SHA-pinning checks
├── profile/
│   ├── README.md              # Live GitHub organization profile README
│   └── assets/
│       ├── hero.svg           # Brand banner & group companies
│       ├── capabilities.svg   # 4x2 service capabilities grid
│       └── engineering-proof.svg  # Public OSS & delivery proof card
├── scripts/
│   └── check-privacy.mjs      # Zero-dependency validation script
├── PRIVACY.md                 # Public allowlist & strict denylist policy
└── README.md                  # This maintainer guide
```

## Editing Guidelines

### Updating `profile/README.md`

- Keep links and counts grounded in live public sources (`nomor.tech` and public GitHub API).
- Route all contact links strictly to `https://nomor.tech`, `https://nomor.tech/contact`, and `mailto:hello@nomor.tech`.
- For collapsible GFM tables inside `<details>`/`<summary>`, **always leave one blank line immediately after `</summary>` and one blank line immediately before `</details>`** so GitHub renders Markdown tables properly.

### Updating SVGs (Two-Commit Immutable SHA Pinning)

GitHub and Fastly aggressively cache SVGs referenced by branch name. Always update SVGs in **two commits** so image URLs are immutable:

1. Edit or regenerate SVGs under `profile/assets/`. Keep them self-contained (explicit `width`, `height`, `viewBox`, `xmlns`, `<title>`, `<desc>`, escaped XML entities, no `<script>`, no external CSS variables).
2. Render every SVG into `.preview/` (gitignored) and visually inspect each PNG for text overlap, clipping, and legibility on both light and dark backgrounds:

   ```bash
   mkdir -p .preview
   rsvg-convert -w 1200 profile/assets/hero.svg -o .preview/hero.png
   rsvg-convert -w 1200 profile/assets/capabilities.svg -o .preview/capabilities.png
   rsvg-convert -w 1200 profile/assets/engineering-proof.svg -o .preview/engineering-proof.png
   ```

3. **Commit 1 — commit only the SVG changes and capture the commit SHA:**

   ```bash
   git add profile/assets/*.svg
   git commit -m "assets: update profile SVG visuals"
   SVG_SHA=$(git rev-parse HEAD)
   echo "$SVG_SHA"
   ```

4. Update all affected image URLs in `profile/README.md` to:

   ```text
   https://raw.githubusercontent.com/Nomor-Technology-Nomor-LLC/.github/<SVG_SHA>/profile/assets/<file>.svg
   ```

5. Run the automated verification script:

   ```bash
   node scripts/check-privacy.mjs
   ```

6. **Commit 2 — commit `profile/README.md` (and any doc changes), then push both commits:**

   ```bash
   git add profile/README.md
   git commit -m "docs: pin profile README to updated SVG commit"
   git push origin main
   ```

## Automated Verification

Run locally anytime with Node.js (zero external dependencies):

```bash
node scripts/check-privacy.mjs
```

The script verifies:

1. Strict privacy & secret leak scanning across tracked/workspace text files.
2. XML well-formedness and safety checks for every `profile/assets/*.svg`.
3. Balanced `<details>`/`<summary>` tags, required blank lines, and consistent GFM table columns in `profile/README.md`.
4. Immutable 40-character commit SHA pinning for every SVG referenced in `profile/README.md`, matching exact blob hashes in git history, with no orphaned SVG files.
