#!/usr/bin/env node
/**
 * V2 内链门禁。
 *
 * 内容模式（默认）：
 *   - 每篇非 draft 文章至少 1 个 [!guide] 决策卡；
 *   - 至少 1 个 [!next] Bento，或 frontmatter related >= 2（模板会自动补 Bento）；
 *   - 正文内链（正文胶囊 + [!guide]，不含文末 [!next]/related）至少 3 个；
 *   - 开头（第一个 H2 之前）至少 1 个内链；
 *   - 前 70% 正文至少 2 个内链，[!guide] 也必须在前 70%；
 *   - 所有 [!guide] / [!next] / related 指向的 slug 必须存在；
 *   - 用了 [!twin] 就必须在 lib/site-config.ts 配好 TWIN_SITE_URL。
 *
 * 产物模式（--out）：
 *   - 检查构建后的 /guides/<slug>/index.html 是否真的出现
 *     guide-card-embed、guide-next-bento-container、guide-action-capsule。
 *
 * 用法：
 *   node scripts/check-v2-links.mjs
 *   node scripts/check-v2-links.mjs --out out
 */
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const root = process.cwd()
const args = process.argv.slice(2)
const outMode = args.includes('--out')
const outArg = args.find((a) => a.startsWith('--out='))
const outDir = path.resolve(root, outArg ? outArg.slice('--out='.length) : 'out')
const contentRoot = path.join(root, 'content')
const configPath = path.join(root, 'lib', 'site-config.ts')
const siteConfig = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : ''
const twinConfigured = /export\s+const\s+TWIN_SITE_URL\s*=\s*['"]https?:\/\//.test(siteConfig)

function listPosts() {
  if (!fs.existsSync(contentRoot)) return []
  const posts = []
  for (const topic of fs.readdirSync(contentRoot)) {
    const dir = path.join(contentRoot, topic, 'posts')
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue
    for (const file of fs.readdirSync(dir)) {
      if (!/\.mdx?$/i.test(file)) continue
      const full = path.join(dir, file)
      const raw = fs.readFileSync(full, 'utf8')
      const { data, content } = matter(raw)
      if (data.draft === true) continue
      posts.push({
        topic,
        slug: file.replace(/\.mdx?$/i, ''),
        file: path.relative(root, full).replace(/\\/g, '/'),
        data,
        content,
      })
    }
  }
  return posts
}

function postExists(topic, slug) {
  if (!slug) return false
  const base = path.join(contentRoot, topic, 'posts', slug)
  return fs.existsSync(`${base}.md`) || fs.existsSync(`${base}.mdx`)
}

function guideSlugFromLine(line) {
  const link = line.match(/\]\(\/guides\/([^)#?\s]+)/)
  if (link) return decodeURIComponent(link[1])
  return line.split('|')[0].trim().replace(/^[-*]\s*/, '')
}

function nextSlugsFromBlock(block) {
  const slugs = []
  for (const line of block.split(/\r?\n/)) {
    const m = line.match(/^\s*>\s*[-*]\s+(.*)$/)
    if (!m) continue
    const text = m[1].trim()
    const link = text.match(/\]\(\/guides\/([^)#?\s]+)/)
    slugs.push(link ? decodeURIComponent(link[1]) : text.split('|')[0].trim())
  }
  return slugs.filter(Boolean)
}

/** 用等长空格覆盖一段文本，保证字符偏移不变。 */
function blank(text) {
  return text.replace(/[^\n]/g, ' ')
}

function blankRange(text, start, end) {
  return text.slice(0, start) + blank(text.slice(start, end)) + text.slice(end)
}

const NEXT_BLOCK_RE = /^[ \t]*>[ \t]*\[!next\][^\n]*(?:\r?\n[ \t]*>.*)*/gim
// 文末推荐模块都算“非正文”：Related / Next steps / Keep reading / Further reading / Sources。
const END_SECTION_RE = /^##[ \t]+(?:Related(?:\s+guides)?|Next\s+steps|Keep\s+reading|Further\s+reading|Sources(?:\s+and\s+further\s+reading)?)\b/im
const PROSE_LINK_RE = /\]\(\/guides\/([^)#?\s]+)/g
const GUIDE_BLOCK_RE = /^>[ \t]*\[!guide\][ \t]*([^\n]*)/gim

/**
 * 只分析正文里的“读者会先看到”的内链：
 * - 排除围栏代码块；
 * - 排除文末 [!next] Bento（读者要先读到文末才会看到它）；
 * - 排除 ## Related / ## Next steps / ## Keep reading / ## Sources 等文末推荐模块
 *   （已禁止 Related 文本列表，但存量兼容）。
 */
function analyzeLayout(content) {
  let scan = content.replace(/```[\s\S]*?```/g, (m) => blank(m))
  for (const m of scan.matchAll(NEXT_BLOCK_RE)) {
    scan = blankRange(scan, m.index, m.index + m[0].length)
  }
  const endSection = scan.match(END_SECTION_RE)
  if (endSection) scan = blankRange(scan, endSection.index, scan.length)

  const prose = [...scan.matchAll(PROSE_LINK_RE)].map((m) => ({
    index: m.index,
    slug: decodeURIComponent(m[1]),
  }))
  const guides = [...scan.matchAll(GUIDE_BLOCK_RE)].map((m) => ({
    index: m.index,
    line: m[1].trim(),
  }))
  const points = [
    ...prose.map((p) => ({ ...p, kind: 'prose' })),
    ...guides.map((g) => ({ ...g, kind: 'guide' })),
  ].sort((a, b) => a.index - b.index)

  const len = Math.max(1, scan.length)
  const firstH2 = scan.search(/^##[ \t]+/m)
  const leadEnd = firstH2 > 0 ? firstH2 : Math.floor(len * 0.2)
  const before70 = Math.floor(len * 0.7)
  const after85 = Math.floor(len * 0.85)

  return {
    len,
    prose,
    guides,
    points,
    lead: points.filter((p) => p.index < leadEnd).length,
    early: points.filter((p) => p.index < before70).length,
    tail: points.filter((p) => p.index >= after85).length,
    guideEarly: guides.filter((g) => g.index < before70).length,
    leadEnd,
    positions: points.map((p) => `${Math.round((p.index / len) * 100)}%`),
  }
}

function runContentGate() {
  const posts = listPosts()
  const rows = []
  let errorCount = 0

  for (const post of posts) {
    const related = Array.isArray(post.data.related)
      ? post.data.related.filter((s) => typeof s === 'string' && s.trim())
      : []
    const guideBlocks = [...post.content.matchAll(GUIDE_BLOCK_RE)].map((m) => m[1].trim())
    const nextBlocks = [...post.content.matchAll(/^>\s*\[!next\][^\n]*\n((?:>.*(?:\r?\n|$))*)/gim)].map((m) => m[1])
    const twinCount = (post.content.match(/^>\s*\[!twin\]/gim) || []).length
    const internalLinks = [...post.content.matchAll(PROSE_LINK_RE)].map((m) => decodeURIComponent(m[1]))
    const layout = analyzeLayout(post.content)
    const errs = []
    const warns = []

    if (guideBlocks.length < 1) errs.push('missing [!guide]')
    if (guideBlocks.length > 1) warns.push(`${guideBlocks.length} [!guide] blocks`)
    if (nextBlocks.length === 0 && related.length < 2) errs.push('missing [!next] and related<2')
    if (nextBlocks.length > 4) errs.push('[!next] has more than 4 routes')
    if (layout.prose.length < 2) errs.push(`prose guide links ${layout.prose.length} < 2`)
    if (layout.points.length < 3) errs.push(`body internal links ${layout.points.length} < 3 (prose + [!guide])`)
    if (layout.lead < 1) errs.push('no internal link before first H2 (opening)')
    if (layout.early < 2) errs.push(`only ${layout.early} internal links before 70% (need >=2)`)
    if (guideBlocks.length > 0 && layout.guideEarly === 0) errs.push('[!guide] sits after 70% — move the decision card earlier')
    if (layout.tail > 1) warns.push(`${layout.tail} internal links after 85% (tail-heavy)`)
    if (related.length < 3) warns.push(`related=${related.length} (<3)`)

    for (const line of guideBlocks) {
      const slug = guideSlugFromLine(line)
      if (!slug || !postExists(post.topic, slug)) errs.push(`[!guide] unknown slug: ${slug || '(empty)'}`)
    }
    for (const block of nextBlocks) {
      for (const slug of nextSlugsFromBlock(block)) {
        if (!postExists(post.topic, slug)) errs.push(`[!next] unknown slug: ${slug}`)
      }
    }
    for (const slug of related) {
      if (!postExists(post.topic, slug)) errs.push(`related unknown slug: ${slug}`)
    }
    if (twinCount > 0 && !twinConfigured) errs.push('[!twin] used but TWIN_SITE_URL is empty')

    if (errs.length) errorCount += errs.length
    rows.push({
      file: post.file,
      guide: guideBlocks.length,
      next: nextBlocks.length || `auto(${related.length})`,
      twin: twinCount,
      links: layout.points.length,
      lead: layout.lead,
      early: layout.early,
      positions: layout.positions.join(','),
      status: errs.length ? 'FAIL' : warns.length ? 'WARN' : 'OK',
      errs,
      warns,
    })
  }

  console.log(`V2 internal-link gate — content (${posts.length} posts)`)
  console.log(
    `${'FILE'.padEnd(52)} ${'GUIDE'.padStart(5)} ${'NEXT'.padStart(8)} ${'LINKS'.padStart(5)} ${'LEAD'.padStart(4)} ${'<70%'.padStart(4)}  STATUS  POSITIONS`
  )
  console.log('-'.repeat(112))
  for (const row of rows) {
    console.log(
      `${row.file.padEnd(52)} ${String(row.guide).padStart(5)} ${String(row.next).padStart(8)} ${String(row.links).padStart(5)} ${String(row.lead).padStart(4)} ${String(row.early).padStart(4)}  ${row.status.padEnd(7)} ${row.positions}`
    )
  }
  const failed = rows.filter((r) => r.errs.length)
  if (failed.length) {
    console.log('')
    for (const row of failed) console.log(`✖ ${row.file}: ${row.errs.join('; ')}`)
  }
  const warned = rows.filter((r) => r.warns.length)
  if (warned.length) {
    console.log('')
    for (const row of warned) console.log(`! ${row.file}: ${row.warns.join('; ')}`)
  }
  if (errorCount) {
    console.error(`\n✖ ${errorCount} V2 internal-link error(s)`)
    process.exit(1)
  }
  console.log(`\n✔ V2 internal links OK (${posts.length} posts)`)
}

function runOutputGate() {
  const posts = listPosts()
  const rows = []
  let errorCount = 0
  for (const post of posts) {
    const htmlPath = [
      path.join(outDir, 'guides', post.slug, 'index.html'),
      path.join(outDir, 'guides', `${post.slug}.html`),
    ].find((candidate) => fs.existsSync(candidate))
    const errs = []
    if (!htmlPath) {
      errs.push('missing built HTML')
      rows.push({ slug: post.slug, card: 0, bento: 0, capsule: 0, twin: 0, status: 'FAIL', errs })
      errorCount += errs.length
      continue
    }
    const html = fs.readFileSync(htmlPath, 'utf8')
    const card = (html.match(/guide-card-embed/g) || []).length
    const bento = (html.match(/guide-next-bento-container/g) || []).length
    const capsule = (html.match(/guide-action-capsule/g) || []).length
    const twin = (html.match(/twin-wiki-portal/g) || []).length
    if (card < 1) errs.push('no guide-card-embed')
    if (bento < 1) errs.push('no guide-next-bento-container')
    if (capsule < 1) errs.push('no guide-action-capsule')
    if (errs.length) errorCount += errs.length
    rows.push({ slug: post.slug, card, bento, capsule, twin, status: errs.length ? 'FAIL' : 'OK', errs })
  }

  console.log(`V2 internal-link gate — built HTML (${posts.length} posts)`)
  console.log(`${'SLUG'.padEnd(40)} ${'CARD'.padStart(5)} ${'BENTO'.padStart(6)} ${'CAPSULE'.padStart(8)} ${'TWIN'.padStart(5)}  STATUS`)
  console.log('-'.repeat(78))
  for (const row of rows) {
    console.log(`${row.slug.padEnd(40)} ${String(row.card).padStart(5)} ${String(row.bento).padStart(6)} ${String(row.capsule).padStart(8)} ${String(row.twin).padStart(5)}  ${row.status}`)
  }
  const failed = rows.filter((r) => r.errs.length)
  if (failed.length) {
    console.log('')
    for (const row of failed) console.log(`✖ ${row.slug}: ${row.errs.join('; ')}`)
    console.error(`\n✖ ${errorCount} built HTML V2 internal-link error(s)`)
    process.exit(1)
  }
  console.log(`\n✔ V2 internal links OK in built HTML (${posts.length} posts)`)
}

if (outMode) runOutputGate()
else runContentGate()
