#!/usr/bin/env node
/**
 * Zero-dependency privacy, XML, Markdown, and immutable SVG SHA-pinning validator
 * for Nomor-Technology-Nomor-LLC/.github.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PROFILE_README = path.join(ROOT, "profile", "README.md");
const ASSETS_DIR = path.join(ROOT, "profile", "assets");
const BRAND_DIR = path.join(ROOT, "brand");
const SELF_REL = path.posix.join("scripts", "check-privacy.mjs");

const SKIP_DIRS = new Set([".git", ".preview", "node_modules"]);
const TEXT_EXTENSIONS = new Set([
  ".md",
  ".svg",
  ".yml",
  ".yaml",
  ".mjs",
  ".js",
  ".cjs",
  ".json",
  ".txt",
  ".xml",
  ".html",
  ".css",
  "",
]);

const ORG_LOGIN = "Nomor-Technology-Nomor-LLC";
const RAW_SVG_PREFIX = `https://raw.githubusercontent.com/${ORG_LOGIN}/.github/`;

const errors = [];

function fail(file, line, message) {
  const loc = line ? `${file}:${line}` : file;
  errors.push(`${loc} — ${message}`);
}

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext) || entry.name === ".gitignore") {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

function runPrivacyScan(files) {
  const generalRules = [
    {
      name: "internal hostname",
      pattern: /\b(?:[a-z0-9-]+\.)?nomor\.one\b/i,
    },
    {
      name: "internal subdomain",
      pattern: /\b(?:gitlab|staging|stg|intranet|internal|vpn)\.nomor\.(?:tech|dev|io)\b/i,
    },
    {
      name: "internal harness identifier",
      pattern: /\bnomor-harness(?:-[a-z0-9_-]+)?\b/i,
    },
    {
      name: "local workstation path",
      pattern: /(?:^|[\s"'`(])(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\|file:\/\/\/Users\/)/,
    },
    {
      name: "WhatsApp short link",
      pattern: /wa\.me\/\d+/i,
    },
    {
      name: "phone number",
      pattern: /\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/,
    },
    {
      name: "labeled phone or WhatsApp number",
      pattern: /\b(?:tel:|whatsapp|mobile)\s*[:#]?\s*\+?\d[\d\s()-]{6,}/i,
    },
    {
      name: "internal ticket ID",
      pattern: /\b(?:NMR|NOMOR|INT|CLIENT|OPS)-\d{2,6}\b/,
    },
    {
      name: "GitHub token",
      pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
    },
    {
      name: "API secret key",
      pattern: /\bsk-[A-Za-z0-9]{20,}\b/,
    },
    {
      name: "private key block",
      pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    },
  ];

  // For this validator script itself, skip rules whose regex source collides with
  // its own pattern definitions, while still enforcing real value leaks.
  const selfRules = [
    {
      name: "actual local user path",
      pattern: /(?:\/Users\/|\/home\/)[a-zA-Z0-9._-]+\//,
    },
    {
      name: "WhatsApp short link",
      pattern: /wa\.me\/\d+/i,
    },
    {
      name: "phone number",
      pattern: /\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/,
    },
    {
      name: "GitHub token",
      pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
    },
    {
      name: "API secret key",
      pattern: /\bsk-[A-Za-z0-9]{20,}\b/,
    },
    {
      name: "private key block",
      pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    },
  ];

  const orgRepoPattern = new RegExp(
    `github\\.com/${ORG_LOGIN}/([^\\s)"'<>\\/#?]+)`,
    "gi",
  );

  for (const fullPath of files) {
    const rel = path.relative(ROOT, fullPath).split(path.sep).join("/");
    const content = fs.readFileSync(fullPath, "utf8");
    const lines = content.split(/\r?\n/);
    const activeRules = rel === SELF_REL ? selfRules : generalRules;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const rule of activeRules) {
        if (rule.pattern.test(line)) {
          fail(rel, i + 1, `Forbidden ${rule.name} detected`);
        }
      }

      if (rel !== SELF_REL) {
        orgRepoPattern.lastIndex = 0;
        let match;
        while ((match = orgRepoPattern.exec(line)) !== null) {
          const repoName = match[1].replace(/\.git$/, "");
          if (repoName !== ".github") {
            fail(
              rel,
              i + 1,
              `Forbidden reference to non-profile org repository "${repoName}"`,
            );
          }
        }
      }
    }
  }
}

function validateXmlWellFormed(rel, content) {
  // Check unescaped ampersands outside valid XML entities.
  const withoutComments = content.replace(/<!--[\s\S]*?-->/g, (m) =>
    m.replace(/[^\n]/g, " "),
  );
  const badAmp = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
  const ampLines = withoutComments.split(/\r?\n/);
  for (let i = 0; i < ampLines.length; i++) {
    if (badAmp.test(ampLines[i])) {
      fail(rel, i + 1, "Unescaped '&' in SVG XML");
    }
  }

  // Strip XML declarations and comments, then validate balanced tag stack.
  const cleaned = content
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const tagRegex = /<\/?([a-zA-Z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  const stack = [];
  let cursor = 0;
  let match;

  while ((match = tagRegex.exec(cleaned)) !== null) {
    const gap = cleaned.slice(cursor, match.index);
    if (gap.includes("<") || gap.includes(">")) {
      fail(rel, null, `Malformed XML syntax near: ${gap.trim().slice(0, 60)}`);
      return;
    }

    const fullTag = match[0];
    const tagName = match[1];
    const isClose = fullTag.startsWith("</");
    const isSelfClose = match[3] === "/";

    if (isClose) {
      if (stack.length === 0) {
        fail(rel, null, `Unexpected closing tag </${tagName}>`);
        return;
      }
      const openTag = stack.pop();
      if (openTag !== tagName) {
        fail(rel, null, `Mismatched XML tag: expected </${openTag}>, got </${tagName}>`);
        return;
      }
    } else if (!isSelfClose) {
      stack.push(tagName);
    }

    cursor = tagRegex.lastIndex;
  }

  const trailing = cleaned.slice(cursor);
  if (trailing.includes("<") || trailing.includes(">")) {
    fail(rel, null, `Malformed trailing XML near: ${trailing.trim().slice(0, 60)}`);
  }
  if (stack.length > 0) {
    fail(rel, null, `Unclosed XML tag(s): ${stack.join(", ")}`);
  }
}

function validateSvgDirectory(dir, relPrefix) {
  const names = fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".svg"))
    .sort();

  for (const name of names) {
    const fullPath = path.join(dir, name);
    const rel = path.posix.join(relPrefix, name);
    const content = fs.readFileSync(fullPath, "utf8");

    validateXmlWellFormed(rel, content);

    const rootMatch = content.match(/<svg\b[^>]*>/i);
    if (!rootMatch) {
      fail(rel, null, "Missing root <svg> element");
      continue;
    }

    const rootTag = rootMatch[0];
    if (!/xmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/.test(rootTag)) {
      fail(rel, null, 'Root <svg> missing xmlns="http://www.w3.org/2000/svg"');
    }
    for (const attr of ["viewBox", "width", "height"]) {
      if (!new RegExp(`\\b${attr}=["'][^"']+["']`).test(rootTag)) {
        fail(rel, null, `Root <svg> missing required "${attr}" attribute`);
      }
    }
    if (!/<title\b[^>]*>[\s\S]+?<\/title>/i.test(content)) {
      fail(rel, null, "SVG missing non-empty <title> for accessibility");
    }
    if (/<script\b/i.test(content)) {
      fail(rel, null, "Forbidden <script> element inside SVG");
    }
    if (/javascript:/i.test(content)) {
      fail(rel, null, "Forbidden javascript: URI inside SVG");
    }
    if (/\bon[a-z]+\s*=/i.test(content)) {
      fail(rel, null, "Forbidden inline event handler attribute inside SVG");
    }
  }

  return names;
}

function validateSvgs() {
  if (!fs.existsSync(ASSETS_DIR)) {
    fail("profile/assets", null, "Missing profile/assets directory");
    return { profileSvgFiles: [], brandSvgFiles: [] };
  }

  const profileSvgFiles = validateSvgDirectory(ASSETS_DIR, "profile/assets");
  if (profileSvgFiles.length === 0) {
    fail("profile/assets", null, "No SVG assets found in profile/assets");
  }

  const brandSvgFiles = fs.existsSync(BRAND_DIR)
    ? validateSvgDirectory(BRAND_DIR, "brand")
    : [];

  return { profileSvgFiles, brandSvgFiles };
}

function countTableColumns(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) return null;
  const escapedPipePlaceholder = "\u0000";
  const inner = trimmed
    .slice(1, -1)
    .replace(/\\\|/g, escapedPipePlaceholder);
  return inner.split("|").length;
}

function validateProfileMarkdown(svgFiles) {
  if (!fs.existsSync(PROFILE_README)) {
    fail("profile/README.md", null, "Missing profile/README.md");
    return;
  }

  const rel = "profile/README.md";
  const content = fs.readFileSync(PROFILE_README, "utf8");
  const lines = content.split(/\r?\n/);

  // 1. Validate <details>/<summary> nesting and GFM blank-line rules.
  const detailsStack = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (/<details\b/i.test(trimmed)) {
      detailsStack.push({ line: i + 1, hasSummary: false });
    }
    if (/<summary\b/i.test(trimmed)) {
      if (detailsStack.length === 0) {
        fail(rel, i + 1, "<summary> found outside of <details>");
      } else {
        detailsStack[detailsStack.length - 1].hasSummary = true;
      }
    }
    if (/<\/summary>/i.test(trimmed)) {
      if (i + 1 >= lines.length || lines[i + 1].trim() !== "") {
        fail(rel, i + 1, "Expected a blank line immediately after </summary>");
      }
    }
    if (/<\/details>/i.test(trimmed)) {
      if (i === 0 || lines[i - 1].trim() !== "") {
        fail(rel, i + 1, "Expected a blank line immediately before </details>");
      }
      if (detailsStack.length === 0) {
        fail(rel, i + 1, "Unmatched </details> tag");
      } else {
        const block = detailsStack.pop();
        if (!block.hasSummary) {
          fail(rel, block.line, "<details> block is missing a <summary>");
        }
      }
    }
  }
  for (const unclosed of detailsStack) {
    fail(rel, unclosed.line, "Unclosed <details> tag");
  }

  // 2. Validate GFM table column consistency.
  let tableHeaderCols = null;
  let tableRowIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    const cols = countTableColumns(lines[i]);
    if (cols === null) {
      tableHeaderCols = null;
      tableRowIndex = 0;
      continue;
    }
    if (tableHeaderCols === null) {
      tableHeaderCols = cols;
      tableRowIndex = 1;
    } else {
      tableRowIndex++;
      if (cols !== tableHeaderCols) {
        fail(
          rel,
          i + 1,
          `Table row ${tableRowIndex} has ${cols} columns; expected ${tableHeaderCols}`,
        );
      }
    }
  }

  // 3. Validate immutable commit SHA pinning for all SVG references.
  const imgRefs = [];
  const mdImgRegex = /!\[[^\]]*\]\(([^)]+)\)/g;
  const htmlImgRegex = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match;
    mdImgRegex.lastIndex = 0;
    while ((match = mdImgRegex.exec(line)) !== null) {
      imgRefs.push({ url: match[1].trim(), line: i + 1 });
    }
    htmlImgRegex.lastIndex = 0;
    while ((match = htmlImgRegex.exec(line)) !== null) {
      imgRefs.push({ url: match[1].trim(), line: i + 1 });
    }
  }

  const pinnedPattern = new RegExp(
    `^${RAW_SVG_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([0-9a-f]{40})/profile/assets/([a-zA-Z0-9._-]+\\.svg)$`,
  );
  const referencedSvgs = new Set();

  for (const ref of imgRefs) {
    if (!ref.url.includes("profile/assets/") && !ref.url.toLowerCase().endsWith(".svg")) {
      continue;
    }
    const match = ref.url.match(pinnedPattern);
    if (!match) {
      fail(
        rel,
        ref.line,
        `SVG URL must be pinned to a 40-char commit SHA under ${RAW_SVG_PREFIX}: got "${ref.url}"`,
      );
      continue;
    }

    const [, sha, filename] = match;
    referencedSvgs.add(filename);
    const localPath = path.join(ASSETS_DIR, filename);
    if (!fs.existsSync(localPath)) {
      fail(rel, ref.line, `Pinned SVG "${filename}" does not exist in profile/assets/`);
      continue;
    }

    try {
      const objType = execFileSync("git", ["cat-file", "-t", sha], {
        cwd: ROOT,
        encoding: "utf8",
      }).trim();
      if (objType !== "commit") {
        fail(rel, ref.line, `Pinned SHA ${sha} is not a git commit (type: ${objType})`);
        continue;
      }

      const pinnedBlob = execFileSync(
        "git",
        ["rev-parse", `${sha}:profile/assets/${filename}`],
        { cwd: ROOT, encoding: "utf8" },
      ).trim();
      const currentBlob = execFileSync("git", ["hash-object", localPath], {
        cwd: ROOT,
        encoding: "utf8",
      }).trim();

      if (pinnedBlob !== currentBlob) {
        fail(
          rel,
          ref.line,
          `Pinned blob for "${filename}" at ${sha.slice(0, 12)} does not match current file (re-commit SVG and update SHA)`,
        );
      }
    } catch {
      fail(
        rel,
        ref.line,
        `Could not verify git commit ${sha} for "profile/assets/${filename}" (ensure full git history is fetched)`,
      );
    }
  }

  for (const svg of svgFiles) {
    if (!referencedSvgs.has(svg)) {
      fail("profile/assets/" + svg, null, "Orphaned SVG asset is not referenced in profile/README.md");
    }
  }

  return referencedSvgs.size;
}

const files = walkFiles(ROOT);
runPrivacyScan(files);
const { profileSvgFiles, brandSvgFiles } = validateSvgs();
const pinnedCount = validateProfileMarkdown(profileSvgFiles) ?? 0;

if (errors.length > 0) {
  console.error(`\n[FAIL] ${errors.length} validation error(s) found:\n`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[PASS] Privacy scan (${files.length} files), SVG XML/safety (${profileSvgFiles.length} profile + ${brandSvgFiles.length} brand SVGs), Markdown accordions/tables, and SHA pinning (${pinnedCount} pinned URLs) all passed.`,
);
