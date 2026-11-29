#!/usr/bin/env node
// 批量建页：读 CSV 建 draft 草稿（意图归类与填充由 batch skill 按 WRITING-SPEC 做，本脚本只建骨架）。
// 用法：node scripts/bulk-new-posts.mjs new-posts.csv [--dry-run]
// CSV 列（表头必须）：slug,title,mainKeyword,description
// 规则：全量预校验（slug 格式/title 长度/行完整性）；撞名文件跳过不覆盖；全部 draft:true。
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const args = process.argv.slice(2)
const DRY = args.includes('--dry-run')
const csvPath = path.resolve(ROOT, args.find((a) => !a.startsWith('--')) || 'new-posts.csv')

const fail = (msg) => { console.error(`❌ ${msg}`); process.exit(1) }
if (!fs.existsSync(csvPath)) fail(`CSV 不存在：${csvPath}`)
const cfg = fs.readFileSync(path.join(ROOT, 'lib', 'site-config.ts'), 'utf-8')
const gameSlug = (cfg.match(/GAME_SLUG = '([^']+)'/) || [])[1] || ''
if (!gameSlug || gameSlug.includes('PLACEHOLDER')) fail('GAME_SLUG 未配置')
const postsDir = path.join(ROOT, 'content', gameSlug, 'posts')

const lines = fs.readFileSync(csvPath, 'utf-8').split(/\r?\n/)
if (!lines.length || lines[0].trim() !== 'slug,title,mainKeyword,description') {
  fail('CSV 表头必须是：slug,title,mainKeyword,description（description 含逗号请用双引号包裹）')
}

// 最小 CSV 解析（支持双引号包裹含逗号字段）
function splitCsv(ln) {
  const out = []
  let cur = '', quoted = false
  for (let i = 0; i < ln.length; i++) {
    const c = ln[i]
    if (c === '"') { quoted = !quoted; continue }
    if (c === ',' && !quoted) { out.push(cur); cur = ''; continue }
    cur += c
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

const rows = []
lines.slice(1).forEach((ln, i) => {
  if (!ln.trim()) return
  const cells = splitCsv(ln)
  if (cells.length !== 4) fail(`第 ${i + 2} 行：列数应为 4，实际 ${cells.length}`)
  const [slug, title, mainKeyword, description] = cells
  if (!slug || !title || !mainKeyword || !description) fail(`第 ${i + 2} 行：四列都不能为空`)
  if (!/^[a-z0-9-]+$/.test(slug)) fail(`第 ${i + 2} 行：slug 非法（${slug}）`)
  if (title.length > 60) fail(`第 ${i + 2} 行：title ${title.length} > 60`)
  if (description.length > 160) fail(`第 ${i + 2} 行：description ${description.length} > 160`)
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(ln)) fail(`第 ${i + 2} 行：含控制字符`)
  rows.push({ slug, title, mainKeyword, description })
})
if (!rows.length) fail('CSV 无有效数据行')

const today = new Date().toISOString().slice(0, 10)
const plans = rows.map((r) => {
  const fp = path.join(postsDir, `${r.slug}.mdx`)
  const exists = fs.existsSync(fp) || fs.existsSync(path.join(postsDir, `${r.slug}.md`))
  return { ...r, fp, skip: exists }
});

const skeleton = (r) => `---
title: "${r.title.replace(/"/g, '')}"
mainKeyword: "${r.mainKeyword.replace(/"/g, '')}"
description: "${r.description.replace(/"/g, '')}"
lastUpdated: "${today}"
humanized: false
related: []
img: ""
draft: true
---

# ${r.title}

> [!note]
> DRAFT — 草稿骨架（bulk-new-posts 生成）：按 WRITING-SPEC §1 填充正文后把 draft 改 false。

Quick answerParagraph: directly answer the player's question in 40-60 words (this paragraph becomes the summary card).

## Section One

Write the first real intent section here (with numbers, tables, or steps).

> Official source: [Title](https://example.com/official) — replace with a real official URL next to each fact.

## FAQ

### Question in the player's own words?

Answer it directly.

## Related Guides

- [Related guide](/guides/) — one line on why to read it.
`;

if (DRY) {
  console.log(`[dry-run] ${plans.length} 个草稿计划（未写入）：`)
  for (const p of plans) console.log(`  - ${p.skip ? '跳过（已存在）' : '新建'} ${p.slug}`)
  process.exit(0)
}

if (!fs.existsSync(postsDir)) fs.mkdirSync(postsDir, { recursive: true })
let created = 0, skipped = 0
for (const p of plans) {
  if (p.skip) { console.log(`⏭️  跳过（已存在，不覆盖）：${p.slug}`); skipped++; continue }
  fs.writeFileSync(p.fp, skeleton(p))
  console.log(`✅ 新建草稿：${p.slug}`)
  created++
}
console.log(`\n✅ bulk-new-posts 完成：新建 ${created} / 跳过 ${skipped}（全部 draft:true，填充后改 false 再发布）`)
