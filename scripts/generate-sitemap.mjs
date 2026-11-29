#!/usr/bin/env node
// 生成 sitemap.xml + llms.txt（单游戏语义：/ = Hub，/guides = 分组索引，/guides/<slug> = 文章）
// 用法：node scripts/generate-sitemap.mjs（build 前跑，package.json prebuild 已挂）
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
// BASE 从 lib/site-config.ts 读取（唯一配置源），缺失 PLACEHOLDER 时报错拦截
const cfg = fs.readFileSync(path.join(ROOT, 'lib', 'site-config.ts'), 'utf-8')
const BASE = (cfg.match(/SITE_URL = '(https?:\/\/[^']+)'/) || [])[1]
const SITE_NAME = (cfg.match(/SITE_NAME = '([^']+)'/) || [])[1] || BASE
if (!BASE || BASE.includes('PLACEHOLDER')) {
  console.error('❌ lib/site-config.ts 的 SITE_URL 仍是占位符——先完成品牌配置再构建')
  process.exit(1)
}
const DATA_DIR = path.join(ROOT, 'data')
const CONTENT_DIR = path.join(ROOT, 'content')

// ── 收集 URL 列表 ──
const urls = []
const seen = new Set()
const add = (loc, lastmod = '', freq = 'weekly', pri = '0.7') => {
  if (seen.has(loc)) return
  seen.add(loc)
  urls.push({ loc, lastmod, freq, pri })
}

// 游戏目录（单游戏站通常只有一个；有 content 的才收录）
const topics = fs.existsSync(DATA_DIR)
  ? fs.readdirSync(DATA_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  : []

// ── 收集全部攻略的 lastUpdated（供首页/索引页 lastmod 使用，避免恒为"今天"）──
const isDraft = (raw) => /^draft:\s*true\s*$/m.test(raw)
const allPostDates = [] // { topic, date }
const readPost = (postsDir, slug) => {
  for (const ext of ['.md', '.mdx']) {
    const p = path.join(postsDir, `${slug}${ext}`)
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf-8')
  }
  return ''
}
for (const topic of topics) {
  const postsDir = path.join(CONTENT_DIR, topic, 'posts')
  if (!fs.existsSync(postsDir)) continue
  for (const f of fs.readdirSync(postsDir)) {
    if (!/.(md|mdx)$/.test(f)) continue
    try {
      const raw = fs.readFileSync(path.join(postsDir, f), 'utf-8')
      if (isDraft(raw)) continue
      const m = raw.match(/^lastUpdated:\s*"?([^"\n]+)"?/m)
      if (!m) continue
      const d = new Date(m[1])
      if (isNaN(d)) continue
      allPostDates.push({ topic, date: d.toISOString().slice(0, 10) })
    } catch { /* 跳过 */ }
  }
}
const newestDate = (list) => (list.length ? list.map((x) => x.date).sort().at(-1) : '')
const topicNewest = (topic) => newestDate(allPostDates.filter((x) => x.topic === topic))
// draft:true 草稿不进 sitemap（与 listPosts 口径一致）

// 首页 lastmod = 全站最新攻略日期（无则留空，避免恒为"今天"）
add(`${BASE}/`, newestDate(allPostDates), 'daily', '1.0')

// 静态页：仅收录真实内容页（about + 法律页）；占位骨架页已删除（2026-08-13 审计修复）
for (const slug of ['about', 'privacy', 'tos']) {
  add(`${BASE}/${slug}`, '', 'monthly', '0.3')
}

// 工具页（计算器）：读 data/{GAME_SLUG}/tools.json，已发布才收录
const GAME_SLUG = (cfg.match(/GAME_SLUG = '([^']+)'/) || [])[1] || ''
try {
  const toolsRaw = fs.readFileSync(path.join(DATA_DIR, GAME_SLUG, 'tools.json'), 'utf-8')
  const tools = JSON.parse(toolsRaw)
  if (Array.isArray(tools) && tools.some((t) => t && t.published === true)) {
    add(`${BASE}/calculators`, '', 'weekly', '0.8')
    for (const t of tools) {
      if (t && t.published === true && typeof t.slug === 'string') {
        add(`${BASE}/calculators/${t.slug}`, '', 'weekly', '0.8')
      }
    }
  }
} catch { /* 无工具注册表 = 无工具页 */ }

for (const topic of topics) {
  if (topic.startsWith('_')) continue
  const postsDir = path.join(CONTENT_DIR, topic, 'posts')
  const hasGuides = fs.existsSync(postsDir)
  if (!hasGuides) continue // 只收录有 content 的游戏

  // 单游戏站：/ 已在顶部以全站最新日期添加（不重复）；这里只加 /guides 索引
  add(`${BASE}/guides`, topicNewest(topic), 'daily', '0.8')

  const slugs = fs.readdirSync(postsDir)
    .filter((f) => f.endsWith('.md') || f.endsWith('.mdx'))
    .map((f) => f.replace(/\.(md|mdx)$/, ''))
    .sort()
  for (const slug of slugs) {
    // 从 frontmatter 取 lastUpdated（无则 lastmod 留空，不写当天日期；草稿不同步）
    let lastmod = ''
    try {
      const raw = readPost(postsDir, slug)
      if (isDraft(raw)) continue
      const m = raw.match(/^lastUpdated:\s*"?([^"\n]+)"?/m)
      if (m) {
        const d = new Date(m[1])
        if (!isNaN(d)) lastmod = d.toISOString().slice(0, 10)
      }
    } catch { /* 读取失败则留空 */ }
    add(`${BASE}/guides/${slug}`, lastmod, 'weekly', '0.8')
  }
}

// ── 写 sitemap.xml ──
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.freq}</changefreq>
    <priority>${u.pri}</priority>
  </url>`).join('\n')}
</urlset>
`
fs.writeFileSync(path.join(ROOT, 'public', 'sitemap.xml'), sitemap)
console.log(`✅ sitemap.xml（${urls.length} 个 URL）→ public/sitemap.xml`)

// ── 写 llms.txt（AI 搜索入口）──
const llms = []
llms.push('# ' + SITE_NAME)
llms.push('')
llms.push('> ' + ((cfg.match(/SITE_TAGLINE = '([^']+)'/) || [])[1] || SITE_NAME))
llms.push('')
llms.push('Last updated: ' + new Date().toISOString().slice(0, 10))
llms.push('')
llms.push('## Guides')
llms.push('')
for (const topic of topics) {
  if (topic.startsWith('_')) continue
  const postsDir = path.join(CONTENT_DIR, topic, 'posts')
  if (!fs.existsSync(postsDir)) continue
  llms.push(`- [${SITE_NAME} hub](${BASE}/)`)
  llms.push(`- [All guides index](${BASE}/guides)`)
  const slugs = fs.readdirSync(postsDir)
    .filter((f) => f.endsWith('.md') || f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx?$/, ''))
    .sort()
  for (const slug of slugs) {
    llms.push(`  - [${slug.replace(/-/g, ' ')}](${BASE}/guides/${slug})`)
  }
  llms.push('')
}
fs.writeFileSync(path.join(ROOT, 'public', 'llms.txt'), llms.join('\n'))
console.log(`✅ llms.txt → public/llms.txt`)

// ── 写 feed.xml（RSS 2.0）──
const siteName = (cfg.match(/SITE_NAME = '([^']+)'/) || [])[1] || BASE
const guideUrls = urls.filter((u) => /\/guides\/[a-z0-9-]+$/.test(u.loc))
const items = guideUrls
  .slice(0, 50)
  .map((u) => `    <item>
      <title>${u.loc.split('/').pop().replace(/-/g, ' ') || u.loc}</title>
      <link>${u.loc}</link>
      <guid>${u.loc}</guid>${u.lastmod ? `\n      <pubDate>${new Date(u.lastmod).toUTCString()}</pubDate>` : ''}
    </item>`)
  .join('\n')
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${siteName}</title>
    <link>${BASE}/</link>
    <description>${(cfg.match(/SITE_TAGLINE = '([^']+)'/) || [])[1] || ''}</description>
${items}
  </channel>
</rss>
`
fs.writeFileSync(path.join(ROOT, 'public', 'feed.xml'), rss)
console.log(`✅ feed.xml（${guideUrls.length} 条）→ public/feed.xml`)

// ── Write robots.txt (AI crawlers allowed + Sitemap absolute URL) ──
const robots = `User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Bingbot
Allow: /

Disallow: /*?
Disallow: /_next/

Sitemap: ${BASE}/sitemap.xml
`
fs.writeFileSync(path.join(ROOT, 'public', 'robots.txt'), robots)
console.log(`✅ robots.txt → public/robots.txt`)
