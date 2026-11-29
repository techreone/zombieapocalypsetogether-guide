#!/usr/bin/env node
// 新鲜度审计：确定性报告引擎，只报告不修改（恒 exit 0，供周/月例行检查）。
// 用法：node scripts/refresh-audit.mjs
// 分级：P0 = codes 页 >7 天未验证（玩家默认日更）；P1 = 文章 >90 天未更新 / 导航死 slug。
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const ROOT = process.cwd()
const cfg = fs.readFileSync(path.join(ROOT, 'lib', 'site-config.ts'), 'utf-8')
const gameSlug = (cfg.match(/GAME_SLUG = '([^']+)'/) || [])[1] || ''
const postsDir = path.join(ROOT, 'content', gameSlug, 'posts')

const daysSince = (d) => {
  const t = new Date(d).getTime()
  if (Number.isNaN(t)) return Infinity
  return Math.floor((Date.now() - t) / 86400000)
}

const P0 = [], P1 = []
if (fs.existsSync(postsDir)) {
  for (const f of fs.readdirSync(postsDir)) {
    if (!/\.mdx?$/.test(f)) continue
    const slug = f.replace(/\.mdx?$/, '')
    const raw = fs.readFileSync(path.join(postsDir, f), 'utf-8')
    let data
    try { data = matter(raw).data } catch { P1.push(`${slug}：frontmatter 解析失败`); continue }
    if (data.draft === true) continue
    const age = daysSince(data.lastUpdated || data.date || '')
    const hasCodes = Array.isArray(data.codes) && data.codes.length > 0
    if (hasCodes && age > 7) P0.push(`${slug}：codes 页 ${age} 天未验证（>7 天）`)
    else if (!hasCodes && age > 90) P1.push(`${slug}：${age} 天未更新（>90 天）`)
  }
}

// 导航死 slug：nav.json 引了不存在/草稿的文章
try {
  const nav = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', gameSlug, 'nav.json'), 'utf-8'))
  const live = new Set(fs.existsSync(postsDir) ? fs.readdirSync(postsDir).map((f) => f.replace(/\.mdx?$/, '')) : [])
  for (const g of (Array.isArray(nav) ? nav : [])) {
    for (const s of (g.slugs || [])) {
      if (!live.has(s)) P1.push(`导航死 slug：[${g.label}] ${s}（无对应文章）`)
    }
  }
} catch { /* 无 nav.json 则跳过 */ }

console.log(`=== refresh-audit（${gameSlug || 'GAME_SLUG 未配置'}）===`)
console.log(`P0（codes 保鲜）：${P0.length} 项`)
for (const x of P0) console.log(`  - ${x}`)
console.log(`P1（存量/导航）：${P1.length} 项`)
for (const x of P1) console.log(`  - ${x}`)
if (!P0.length && !P1.length) console.log('✅ 无过期项')
