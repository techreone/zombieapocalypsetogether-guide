#!/usr/bin/env node
/**
 * check-humanize.mjs — 检查每篇文章是否经过 humanizer 技能检查并打标。
 *
 * 规则（2026-11-20 站长定案）：
 *   - 写作前先完整读 humanizer 技能，写作后重读并自查；
 *   - 检查通过的文章在 frontmatter 打标：humanized: true + humanizedAt: YYYY-MM-DD；
 *   - 未打标的文章视为「未经过 humanize 检查、不符合规范、应检查」。
 *
 * 用法：
 *   node scripts/check-humanize.mjs              # 只报告，退出码 0
 *   node scripts/check-humanize.mjs --strict     # 有未检查文章时退出码 1
 *   node scripts/check-humanize.mjs --json       # 机器可读
 *   node scripts/check-humanize.mjs --dir content
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const asJson = args.includes("--json");
const dirArg = args.indexOf("--dir");
const root = dirArg >= 0 && args[dirArg + 1] ? args[dirArg + 1] : "content";
const SKIP_DIRS = new Set(["node_modules", ".next", "out", ".git", ".wrangler", "_drafts"]);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(p, out);
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      out.push(p);
    }
  }
  return out;
}

function readFrontmatter(file) {
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  if (!text.startsWith("---")) return null;
  const end = text.indexOf("\n---", 3);
  if (end < 0) return null;
  return text.slice(3, end);
}

function field(fm, key) {
  const m = fm.match(new RegExp(`^${key}\\s*:\\s*(.+)$`, "m"));
  if (!m) return null;
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const files = walk(root).sort();
const rows = [];
for (const file of files) {
  const fm = readFrontmatter(file);
  const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
  if (!fm) {
    rows.push({ file: rel, ok: false, reason: "缺少 frontmatter" });
    continue;
  }
  const flag = (field(fm, "humanized") || "").toLowerCase();
  const at = field(fm, "humanizedAt") || "";
  const ok = ["true", "yes", "pass", "done"].includes(flag) || /^\d{4}-\d{2}-\d{2}$/.test(flag);
  rows.push({
    file: rel,
    ok,
    humanizedAt: at || (/^\d{4}-\d{2}-\d{2}$/.test(flag) ? flag : ""),
    reason: ok ? "" : "未经过 humanize 检查、不符合规范、应检查",
  });
}

const passed = rows.filter((r) => r.ok);
const failed = rows.filter((r) => !r.ok);

if (asJson) {
  console.log(JSON.stringify({ total: rows.length, passed: passed.length, failed: failed.length, rows }, null, 2));
} else {
  console.log(`[humanize] 扫描 ${rows.length} 篇（${root}）`);
  for (const r of passed) {
    console.log(`  ✓ ${r.file}  humanize 检测通过${r.humanizedAt ? ` (${r.humanizedAt})` : ""}`);
  }
  if (failed.length) {
    console.log(`  ⚠ ${failed.length} 篇未经过 humanize 检查、不符合规范、应检查：`);
    for (const r of failed) console.log(`     - ${r.file}  (${r.reason})`);
  }
  const pct = rows.length ? Math.round((passed.length / rows.length) * 100) : 100;
  console.log(`[humanize] 结果：${passed.length}/${rows.length} 通过（${pct}%）`);
}

if (strict && failed.length) process.exit(1);
