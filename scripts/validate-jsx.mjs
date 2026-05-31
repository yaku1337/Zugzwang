#!/usr/bin/env node
/**
 * Lightweight JSX/TSX balance validator.
 *
 * Catches "unbalanced div" / forgotten closing tag style mistakes BEFORE they
 * reach the SSR runtime (where they surface as opaque "SSR rendering failed").
 *
 * Strategy:
 *   1. Strip comments + string/template literals (replace with whitespace so
 *      offsets remain stable for line reporting).
 *   2. Tokenise JSX tags with a hand-rolled scanner that tracks `{...}`
 *      expression depth inside attributes — so `onClick={() => x}` is not
 *      mis-parsed as a closing `>`.
 *   3. Push/pop a stack of open tags; report mismatches with file + line.
 *
 * Conservative on purpose: only flags clear opening-tag-without-matching-close
 * cases. Fragments, self-closing tags, and TS generics are ignored.
 */
import { readFileSync, statSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, extname } from "node:path";

const ROOT = process.argv[2] ?? "src";
const IGNORE_DIRS = new Set(["node_modules", "dist", ".output", ".nitro", "routeTree.gen.ts"]);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else if ([".tsx", ".jsx"].includes(extname(entry.name)) && !IGNORE_DIRS.has(entry.name))
      out.push(p);
  }
  return out;
}

function stripNoise(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, (m, p) => p + " ".repeat(m.length - p.length))
    .replace(/`(?:\\.|[^`\\])*`/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/"(?:\\.|[^"\\\n])*"/g, (m) => " ".repeat(m.length))
    .replace(/'(?:\\.|[^'\\\n])*'/g, (m) => " ".repeat(m.length));
}

function tokenizeTags(src) {
  const tokens = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch !== "<") {
      i++;
      continue;
    }
    // candidate tag start
    const next = src[i + 1];
    const start = i;
    let isClose = false;
    let j = i + 1;
    if (next === "/") {
      isClose = true;
      j++;
    }
    // tag name must start with a letter (skip <= < generics like <T extends...)
    if (!/[A-Za-z]/.test(src[j] ?? "")) {
      i++;
      continue;
    }
    // also skip if preceded by identifier / closing bracket — likely a comparison or generic
    if (!isClose) {
      const prev = src[start - 1];
      if (prev && /[A-Za-z0-9_)\]]/.test(prev)) {
        i++;
        continue;
      }
    }
    // read name
    const nameStart = j;
    while (j < n && /[A-Za-z0-9._-]/.test(src[j])) j++;
    const name = src.slice(nameStart, j);
    // scan to matching `>` tracking brace depth
    let depth = 0;
    let selfClose = false;
    while (j < n) {
      const c = src[j];
      if (c === "{") depth++;
      else if (c === "}") depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        if (c === "/" && src[j + 1] === ">") {
          selfClose = true;
          j += 2;
          break;
        }
        if (c === ">") {
          j++;
          break;
        }
        if (c === "<") {
          // malformed — bail on this candidate
          break;
        }
      }
      j++;
    }
    tokens.push({ kind: isClose ? "close" : selfClose ? "self" : "open", name, index: start });
    i = j;
  }
  return tokens;
}

function validateFile(path) {
  const raw = readFileSync(path, "utf8");
  const src = stripNoise(raw);
  const tokens = tokenizeTags(src);
  const stack = [];
  const errors = [];
  const lines = raw.split("\n");
  const lineOf = (idx) => raw.slice(0, idx).split("\n").length;
  const colOf = (idx) => idx - raw.lastIndexOf("\n", idx - 1);
  const snippet = (lineNo) => {
    const l = lines[lineNo - 1] ?? "";
    const t = l.replace(/^\s+/, "");
    return t.length > 140 ? t.slice(0, 137) + "…" : t;
  };
  const fmt = ({ line, col, title, expected, found, hint, openedAt }) => {
    const head = `${path}:${line}:${col}  ${title}`;
    const detail = [];
    if (expected) detail.push(`     expected: ${expected}`);
    if (found) detail.push(`     found:    ${found}`);
    if (openedAt)
      detail.push(
        `     opened:   ${path}:${openedAt.line}  <${openedAt.name}>  →  ${snippet(openedAt.line)}`,
      );
    detail.push(`     source:   ${snippet(line)}`);
    if (hint) detail.push(`     hint:     ${hint}`);
    return head + "\n" + detail.join("\n");
  };

  for (const tok of tokens) {
    if (tok.kind === "self") continue;
    const line = lineOf(tok.index);
    const col = colOf(tok.index);
    if (tok.kind === "open") {
      stack.push({ name: tok.name, line, col });
    } else {
      const top = stack[stack.length - 1];
      if (!top) {
        errors.push(
          fmt({
            line,
            col,
            title: `Stray closing tag </${tok.name}> — no matching opening tag`,
            found: `</${tok.name}>`,
            hint: `Remove this closing tag, or add a matching <${tok.name}> earlier in the tree.`,
          }),
        );
      } else if (top.name !== tok.name) {
        // see if `tok.name` matches something deeper in the stack — implies missing close above
        const reversed = [...stack].reverse();
        const matchIdx = reversed.findIndex((s) => s.name === tok.name);
        if (matchIdx > 0) {
          const missing = reversed[0];
          errors.push(
            fmt({
              line,
              col,
              title: `Missing closing tag </${missing.name}>`,
              expected: `</${missing.name}>  (to close <${missing.name}> opened at line ${missing.line})`,
              found: `</${tok.name}>`,
              openedAt: missing,
              hint: `Add </${missing.name}> before line ${line}, or remove the unmatched <${missing.name}> opening tag.`,
            }),
          );
          for (let k = 0; k <= matchIdx; k++) stack.pop();
        } else {
          errors.push(
            fmt({
              line,
              col,
              title: `Mismatched closing tag </${tok.name}>`,
              expected: `</${top.name}>  (opened at line ${top.line})`,
              found: `</${tok.name}>`,
              openedAt: top,
              hint: `Change </${tok.name}> to </${top.name}>, or fix the opening tag at line ${top.line}.`,
            }),
          );
          stack.pop();
        }
      } else {
        stack.pop();
      }
    }
  }
  for (const open of stack) {
    errors.push(
      fmt({
        line: open.line,
        col: open.col,
        title: `Unclosed tag <${open.name}> — never closed before end of file`,
        expected: `</${open.name}>`,
        hint: `Add </${open.name}> at the correct nesting level, or make it self-closing as <${open.name} />.`,
      }),
    );
  }
  return errors;
}

export async function validate(root = ROOT) {
  try {
    statSync(root);
  } catch {
    return [];
  }
  const files = await walk(root);
  const all = [];
  for (const f of files) all.push(...validateFile(f));
  return all;
}

export function formatReport(errors) {
  const header = `\n✖ JSX validation failed — ${errors.length} issue${errors.length === 1 ? "" : "s"} found:\n`;
  const body = errors.map((e, i) => `\n[${i + 1}] ${e}`).join("\n");
  const footer = `\n\nFix the tag balance above and save the file — the dev server will re-check automatically.\n`;
  return header + body + footer;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const errors = await validate();
  if (errors.length) {
    console.error(formatReport(errors));
    process.exit(1);
  }
  console.log("✓ JSX balance OK");
}
