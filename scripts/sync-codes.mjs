#!/usr/bin/env node
// 兑换码批量同步：读 CSV 确定性合并进 codes 页 frontmatter 的 codes 数组。
// 用法：node scripts/sync-codes.mjs [codes-sync.csv] [--dry-run]
// CSV 列（表头必须）：slug,code,reward,status,expiryDate,source
//   status 只能是 active / expired，其余一律报错。
// 规则（与 Anvil sync-codes 同契约）：
//   新码前置 / 过期翻转保留（永不删除）/ 未知 slug 或非法行全量中止（all-or-nothing，先校验后写）
//   / --dry-run 只打印计划不写文件 / 永不新建页面（目标页必须已存在）。
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const ROOT = process.cwd()
const args = process.argv.slice(2)
const DRY = args.includes('--dry-run')
const csvPath = path.resolve(ROOT, args.find((a) => !a.startsWith('--')) || 'codes-sync.csv')

if (!fs.existsSync(csvPath)) {
  console.error(`❌ CSV 不存在：${csvPath}（用法：node scripts/sync-codes.mjs [csv] [--dry-run]）`)
  process.exit(1)
}

const cfg = fs.readFileSync(path.join(ROOT, 'lib', 'site-config.ts'), 'utf-8')
const gameSlug = (cfg.match(/GAME_SLUG = '([^']+)'/) || [])[1] || ''
const postsDir = path.join(ROOT, 'content', gameSlug, 'posts')

// ── 解析 CSV（简单双引号兼容；单元格换行/控制字符直接拒收）──
const lines = fs.readFileSync(csvPath, 'utf-8').split(/\r?\n/)
const fail = (msg) => { console.error(`❌ ${msg}`); process.exit(1) }
if (!lines.length || lines[0].trim() !== 'slug,code,reward,status,expiryDate,source') {
  fail('CSV 表头必须是：slug,code,reward,status,expiryDate,source')
}
const rows = []
lines.slice(1).forEach((ln, i) => {
  if (!ln.trim()) return
  const cells = ln.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
  if (cells.length !== 6) fail(`第 ${i + 2} 行：列数应为 6，实际 ${cells.length}`)
  const [slug, code, reward, status, expiryDate, source] = cells
  if (!slug || !code) fail(`第 ${i + 2} 行：slug/code 不能为空`)
  if (!/^[a-z0-9-]+$/.test(slug)) fail(`第 ${i + 2} 行：slug 非法（${slug}）`)
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(ln)) fail(`第 ${i + 2} 行：含控制字符`)
  if (status !== 'active' && status !== 'expired') fail(`第 ${i + 2} 行：status 只能是 active/expired（${status}）`)
  rows.push({ slug, code, reward, status, expiryDate, source })
})
if (!rows.length) fail('CSV 无有效数据行')

// ── 全量预校验（all-or-nothing：任一目标缺失则一个都不写）──
const plans = []
for (const r of rows) {
  const fp = ['.mdx', '.md'].map((e) => path.join(postsDir, `${r.slug}${e}`)).find((p) => fs.existsSync(p))
  if (!fp) fail(`未知 slug（目标页不存在，永不新建）：${r.slug}`)
  const raw = fs.readFileSync(fp, 'utf-8')
  const parsed = matter(raw)
  const codes = Array.isArray(parsed.data.codes) ? parsed.data.codes : []
  const ix = codes.findIndex((c) => c && c.code === r.code)
  plans.push({ fp, raw, eol: raw.includes('\r\n') ? '\r\n' : '\n', codes, ix, row: r })
}

// ── 合并 ──
for (const p of plans) {
  const { row: r } = p
  const entry = { code: r.code, ...(r.reward ? { reward: r.reward } : {}), status: r.status, ...(r.expiryDate ? { expiryDate: r.expiryDate } : {}), ...(r.source ? { source: r.source } : {}) }
  if (p.ix >= 0) {
    p.codes[p.ix] = { ...p.codes[p.ix], ...entry }
    p.action = `更新 ${r.slug} :: ${r.code} → ${r.status}`
  } else {
    p.codes.unshift(entry)
    p.action = `新增 ${r.slug} :: ${r.code} (${r.status})`
  }
}

if (DRY) {
  console.log(`[dry-run] ${plans.length} 条计划（未写入）：`)
  for (const p of plans) console.log('  - ' + p.action)
  process.exit(0)
}

for (const p of plans) {
  const parsed = matter(p.raw)
  parsed.data.codes = p.codes
  let out = matter.stringify(parsed.content, parsed.data)
  if (p.eol === '\r\n') out = out.replace(/\n/g, '\r\n')
  const tmp = p.fp + '.tmp'
  fs.writeFileSync(tmp, out)
  fs.renameSync(tmp, p.fp)
  console.log('✅ ' + p.action)
}
console.log(`\n✅ sync-codes 完成：${plans.length} 条已写入（记得把改动页的 lastUpdated 改为当日）`)
