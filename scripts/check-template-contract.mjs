#!/usr/bin/env node
// 模板契约检查：建站/上线前跑一遍，专门拦「模型自由发挥」。
//
//   node scripts/check-template-contract.mjs            # 源站结构检查（prebuild/lint 可接）
//   node scripts/check-template-contract.mjs --launch   # 上线前全量检查（新站，要求 ADS_LIVE=false）
//   node scripts/check-template-contract.mjs --launch --live  # 已开广告的存量站
//   node scripts/check-template-contract.mjs --strict   # 警告也当失败
//
// 规则来源：gamewiki-launch 技能 + 站长 2026-11-06 的明确要求：
//   1. 右栏只放 160x600 广告，不许把广告换成 Related Guides / 相关攻略；
//   2. 三个广告结构位（Header 728 / 正文 300x250 / 右栏 160x600）不许拆；
//      当前实验期它们由 AD_UNITS_ENABLED 关闭，但结构必须保留，不要为了关广告拆骨架；
//   3. 左栏折叠态必须有工具图标，nav.json 的 img 必须真实存在；
//   4. About / Privacy / TOS 必须写本站内容，不许留 PLACEHOLDER；
//   5. 新站 ADS_LIVE=false，6 个 Adsterra key 全部埋好；展示开关在 AD_UNITS_ENABLED（当前只开 socialbar/native）；上线产物不许有占位/示例内容；
//   6. 受保护组件/页面不许改（有 .template-lock.json 时按 hash 硬拦）。

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'

const ROOT = process.cwd()
const ARGS = new Set(process.argv.slice(2))
const LAUNCH = ARGS.has('--launch')
const LIVE = ARGS.has('--live')
const STRICT = ARGS.has('--strict')

const results = []
const ok = (msg) => { results.push({ level: 'ok', msg }); if (process.env.CONTRACT_QUIET !== '1') console.log(`  ✅ ${msg}`) }
const warn = (msg) => { results.push({ level: 'warn', msg }); if (process.env.CONTRACT_QUIET !== '1') console.log(`  ⚠️  ${msg}`) }
const fail = (msg) => { results.push({ level: 'fail', msg }); if (process.env.CONTRACT_QUIET !== '1') console.log(`  ❌ ${msg}`) }

const exists = (rel) => fs.existsSync(path.join(ROOT, rel))
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const norm = (s) => s.replace(/\r\n/g, '\n')
const sha = (s) => crypto.createHash('sha256').update(norm(s), 'utf8').digest('hex')

function exportString(src, name) {
  const m = src.match(new RegExp(`export\\s+const\\s+${name}\\s*=\\s*(['"\`])([\\s\\S]*?)\\1`))
  return m ? m[2] : null
}

function stripThemeBlock(css) {
  return css.replace(/\/\* __THEME_TOKENS__ \*\/[\s\S]*?\/\* __\/THEME_TOKENS__ \*\//, '/* __THEME_TOKENS__ */')
}

// 只读 frontmatter，不引第三方依赖；够用来取 img/title。
function frontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!m) return {}
  const data = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/)
    if (!kv) continue
    let val = kv[2].trim()
    val = val.replace(/^['"]|['"]$/g, '')
    data[kv[1]] = val
  }
  return data
}

function plainText(tsx) {
  return tsx
    .replace(/^import[\s\S]*?$/gm, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/\{[^{}]*\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.next' || e.name === '.git') continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

// ── 0. 读取站点身份 ────────────────────────────────────────────────
const configPath = 'lib/site-config.ts'
const adsPath = 'lib/ads.ts'
if (!exists(configPath)) {
  console.error('找不到 lib/site-config.ts，请在站点根目录运行')
  process.exit(1)
}
const configSrc = read(configPath)
const siteName = exportString(configSrc, 'SITE_NAME') || ''
const siteUrl = exportString(configSrc, 'SITE_URL') || ''
const gameSlug = exportString(configSrc, 'GAME_SLUG') || ''
const gscVerification = exportString(configSrc, 'GSC_VERIFICATION') || ''
const isTemplate = /PLACEHOLDER/i.test(siteName) || /PLACEHOLDER/i.test(gameSlug)
const pkg = JSON.parse(read('package.json'))

console.log(`\n[contract] ${siteName || '(未命名)'} · template ${pkg.templateVersion || '?'}${LAUNCH ? ' · launch' : ''}${LIVE ? ' · live' : ''}`)
if (isTemplate) console.log('  ℹ️  模板仓库：跳过站点内容/法务页/广告 key 检查，只验结构')

// ── 1. 模板锁 ────────────────────────────────────────────────────
const lockPath = '.template-lock.json'
if (exists(lockPath)) {
  const lock = JSON.parse(read(lockPath))
  if (lock.templateVersion && pkg.templateVersion && lock.templateVersion !== pkg.templateVersion) {
    warn(`模板锁版本 ${lock.templateVersion} ≠ package.templateVersion ${pkg.templateVersion}，请重新生成锁`)
  }
  let drift = 0
  for (const [rel, expected] of Object.entries(lock.files || {})) {
    if (!exists(rel)) {
      fail(`受保护文件被删除：${rel}`)
      drift++
      continue
    }
    const actual = sha(read(rel))
    if (actual !== expected) {
      fail(`受保护文件被改：${rel}（模板结构锁不通过；只允许改主题/站点配置/广告 key/内容）`)
      drift++
    }
  }
  if (lock.css?.path && exists(lock.css.path)) {
    const actual = sha(stripThemeBlock(read(lock.css.path)))
    if (actual !== lock.css.outsideThemeBlock) fail(`${lock.css.path} 的「主题 token 块之外」被改（布局/组件样式不允许改）`)
  }
  if (drift === 0) ok(`模板结构锁通过（${Object.keys(lock.files || {}).length} 个文件）`)
} else {
  warn('没有 .template-lock.json：老站只做结构检查；新站应从模板 fork 并保留锁文件')
}

// ── 2. 右栏：只许 160x600 广告 ──────────────────────────────────
const postPath = 'components/PostArticleView.tsx'
if (!exists(postPath)) {
  fail(`缺少 ${postPath}`)
} else {
  const src = read(postPath)
  const asides = [...src.matchAll(/<aside\b[\s\S]*?<\/aside>/g)].map((m) => m[0])
  const right = [...asides].reverse().find((a) => /lg:col-span-3/.test(a)) || asides.at(-1) || ''
  if (!right) {
    fail('找不到右栏 <aside>（右侧 160x600 广告位不存在）')
  } else {
    const adIdx = right.indexOf('AdsterraSideAd')
    const relMatch = right.match(/related|related guides|more\s+[\w{}]+\s+guides|you may also like/i)
    if (adIdx < 0) {
      fail('右栏没有 <AdsterraSideAd />：160x600 广告被移除')
    } else if (relMatch) {
      const relIdx = right.search(/related|related guides|more\s+[\w{}]+\s+guides|you may also like/i)
      fail(`右栏出现 Related Guides（${relIdx < adIdx ? '在广告之前' : '在广告之后'}）：模板规定右栏只放 160x600 广告`)
    } else {
      ok('右栏只有 160x600 广告位')
    }
    if (!/<AdsterraHeaderAd\b/.test(src)) fail('正文标题下 728x90 广告被移除（<AdsterraHeaderAd /> 不存在）')
    if (!/InArticleAds|AdsterraBanner\b/.test(src)) fail('正文穿插 300x250 广告被移除（InArticleAds / AdsterraBanner 不存在）')
  }
  if (!exists('components/AdsterraSideAd.tsx')) fail('components/AdsterraSideAd.tsx 不存在')
  else if (!/ADS\.sidebar160/.test(read('components/AdsterraSideAd.tsx'))) fail('AdsterraSideAd 没有走 ADS.sidebar160 总闸')
  if (!exists('components/AdsterraHeaderAd.tsx')) fail('components/AdsterraHeaderAd.tsx 不存在')
  else if (!/ADS\.header728/.test(read('components/AdsterraHeaderAd.tsx'))) fail('AdsterraHeaderAd 没有走 ADS.header728 总闸')
}

// ── 3. 左栏图标 + 右栏卡片 ───────────────────────────────────────
const leftPath = 'components/LeftSidebar.tsx'
if (!exists(leftPath)) {
  fail(`缺少 ${leftPath}`)
} else {
  const src = read(leftPath)
  if (!/game-icon-item/.test(src)) fail('左栏 game-icon-item 结构被删除')
  else if (!/item\.img/.test(src)) fail('左栏不再读取 item.img（折叠/展开都不会显示工具图标）')
  else ok('左栏保留 game-icon-item + item.img')
}

const rightSidebarPath = 'components/RightSidebar.tsx'
if (!exists(rightSidebarPath)) {
  fail(`缺少 ${rightSidebarPath}`)
} else {
  const src = read(rightSidebarPath)
  if (!/social-card/.test(src)) fail('右栏 Share 卡片（social-card）被删除')
  if (!/quick-tools-card/.test(src)) fail('右栏 Quick Topic Guides & Tools（quick-tools-card）被删除')
  if (/social-card/.test(src) && /quick-tools-card/.test(src)) ok('右栏 Share / Quick Tools 卡片仍在')
}

// ── 4. 首页骨架 ─────────────────────────────────────────────────
const homePath = 'app/page.tsx'
if (!exists(homePath)) {
  fail(`缺少 ${homePath}`)
} else {
  const src = read(homePath)
  for (const token of ['welcome-hero', 'FEATURED_MAIN', 'news-feed']) {
    if (!src.includes(token)) fail(`首页骨架被改：缺少 ${token}`)
  }
  if (!src.includes('SITE_TAGLINE')) warn('首页 hero 不再使用 SITE_TAGLINE（若是刻意精简可忽略）')
  if (src.includes('welcome-hero') && src.includes('FEATURED_MAIN') && src.includes('news-feed')) ok('首页 welcome-hero / FEATURED_MAIN / news-feed 仍在')
}

// ── 5. 主题 token 块 ────────────────────────────────────────────
const cssPath = 'styles/globals.css'
if (!exists(cssPath)) {
  fail(`缺少 ${cssPath}`)
} else {
  const css = read(cssPath)
  const block = css.match(/\/\* __THEME_TOKENS__ \*\/[\s\S]*?\/\* __\/THEME_TOKENS__ \*\//)
  if (!block) fail('globals.css 缺少主题 token 块（主题换肤必须走 sync-theme）')
  else {
    const count = (block[0].match(/--[a-z0-9-]+\s*:/gi) || []).length
    if (count < 18) warn(`主题 token 只有 ${count} 个（模板为 18 个）`)
    else ok('主题 token 块完整')
  }
}

// ── 6. nav.json / 文章 / 图片 ───────────────────────────────────
if (!isTemplate) {
  const navPath = `data/${gameSlug}/nav.json`
  const postsDir = `content/${gameSlug}/posts`
  if (!exists(navPath)) {
    fail(`缺少 ${navPath}`)
  } else if (!exists(postsDir)) {
    fail(`缺少内容目录 ${postsDir}`)
  } else {
    let nav
    try { nav = JSON.parse(read(navPath)) } catch (e) { fail(`${navPath} 不是合法 JSON：${e.message}`); nav = [] }
    const groups = Array.isArray(nav) ? nav : (nav.groups || [])
    const slugs = groups.flatMap((g) => g.slugs || [])
    let missingPost = 0
    let missingImg = 0
    let badImg = 0
    for (const slug of slugs) {
      const file = [`${postsDir}/${slug}.mdx`, `${postsDir}/${slug}.md`].find(exists)
      if (!file) { missingPost++; continue }
      let data = {}
      try { data = frontmatter(read(file)) } catch { /* frontmatter 由 check-frontmatter 负责 */ }
      const img = typeof data.img === 'string' ? data.img.trim() : ''
      if (!img || /PLACEHOLDER/i.test(img)) { missingImg++; continue }
      if (img.startsWith('http')) continue
      const pub = img.startsWith('/') ? `public${img}` : `public/${img}`
      if (!exists(pub)) badImg++
    }
    if (!slugs.length) fail(`${navPath} 没有任何导航 slug`)
    if (missingPost) fail(`nav.json 有 ${missingPost} 个 slug 找不到对应文章`)
    if (missingImg) fail(`nav.json 有 ${missingImg} 个 slug 的文章 frontmatter 缺 img（左栏图标会退化成首字母）`)
    if (badImg) fail(`nav.json 有 ${badImg} 个 img 指向的 public 文件不存在`)
    if (slugs.length && !missingPost && !missingImg && !badImg) ok(`nav.json ${slugs.length} 个 slug 的文章与图片齐全`)
    if (slugs.length < 15) warn(`导航只有 ${slugs.length} 个 slug（上线建议 ≥15）`)
    if (slugs.some((s) => /sample-post|sample-game/i.test(s))) fail('nav.json 仍含 sample-post / sample-game 示例 slug')
  }
}

// ── 7. About / Privacy / TOS ───────────────────────────────────
if (!isTemplate) {
  const legal = [
    ['app/about/page.tsx', 'About', 500],
    ['app/privacy/page.tsx', 'Privacy', 500],
    ['app/tos/page.tsx', 'Terms', 500],
  ]
  for (const [rel, label, min] of legal) {
    if (!exists(rel)) { fail(`缺少 ${label} 页面：${rel}`); continue }
    const src = read(rel)
    if (/PLACEHOLDER/i.test(src)) { fail(`${label} 仍是 PLACEHOLDER（模板占位没有改写）`); continue }
    const text = plainText(src)
    const paragraphs = (src.match(/<p\b/g) || []).length
    if (text.length < min) fail(`${label} 正文只有 ${text.length} 字（要求 ≥${min}）`)
    else if (paragraphs < 2) fail(`${label} 只有 ${paragraphs} 个段落（要求 ≥2）`)
    else ok(`${label} 已写本站内容（${text.length} 字，${paragraphs} 段）`)
  }
}

// ── 8. site-config 实际值 ───────────────────────────────────────
if (!isTemplate) {
  const keys = ['SITE_NAME', 'SITE_URL', 'CONTACT_EMAIL', 'SITE_TAGLINE', 'GAME_SLUG']
  const bad = keys.filter((k) => {
    const v = exportString(configSrc, k)
    return !v || /PLACEHOLDER/i.test(v)
  })
  if (bad.length) fail(`site-config 仍是占位值：${bad.join(', ')}`)
  else ok('site-config 站点身份字段已填')
  if (!/^https:\/\//.test(siteUrl)) fail(`SITE_URL 不是 https：${siteUrl}`)
  if (/PLACEHOLDER/i.test(gscVerification)) {
    if (LAUNCH) fail('GSC_VERIFICATION 仍是 PLACEHOLDER（GSC 验证会失败）')
    else warn('GSC_VERIFICATION 仍是 PLACEHOLDER')
  } else if (gscVerification) {
    ok('GSC_VERIFICATION 已填')
  }
}

// ── 9. ads.ts 总闸 / 6 个 Adsterra key ──────────────────────────
const AD_KEYS = [
  ['socialbar', 'ADSTERRA_SOCIALBAR_SRC'],
  ['inarticle', 'ADSTERRA_INARTICLE_KEY'],
  ['native', 'ADSTERRA_NATIVE_SRC'],
  ['sticky', 'ADSTERRA_STICKY_KEY'],
  ['header728', 'ADSTERRA_HEADER_728_KEY'],
  ['sidebar160', 'ADSTERRA_SIDEBAR_160_KEY'],
]
if (!exists(adsPath)) {
  fail(`缺少 ${adsPath}`)
} else {
  const ads = read(adsPath)
  const liveMatch = ads.match(/export\s+const\s+ADS_LIVE\s*=\s*(true|false)/)
  const adsLive = liveMatch ? liveMatch[1] === 'true' : null
  if (adsLive === null) fail('ads.ts 找不到 ADS_LIVE 总闸')
  else if (LAUNCH && !LIVE && adsLive) fail('ADS_LIVE=true：新站上线前必须保持 false（先埋码，不展示）')
  else if (LAUNCH && LIVE && !adsLive) warn('ADS_LIVE=false：--live 模式通常用于已开广告的存量站')
  else ok(`ADS_LIVE=${adsLive}`)

  const missing = []
  const ungated = []
  for (const [slot, key] of AD_KEYS) {
    const val = exportString(ads, key)
    if (!val || /PLACEHOLDER/i.test(val)) missing.push(key)
    const adsBlock = ads.slice(ads.indexOf('export const ADS ='))
    const line = adsBlock.split('\n').find((l) => new RegExp(`^\\s*${slot}\\s*:`).test(l)) || ''
    if (line && !/ADS_LIVE\s*&&/.test(line)) ungated.push(slot)
  }
  if (missing.length) {
    if (!isTemplate) (LAUNCH ? fail : warn)(`Adsterra key 未配置：${missing.join(', ')}`)
  } else ok('6 个 Adsterra key 全部已配置')
  if (ungated.length) fail(`广告位绕过总闸（没有 ADS_LIVE &&）：${ungated.join(', ')}`)
  else if (adsLive !== null) ok('6 个广告位全部经过 ADS_LIVE 总闸（展示另由 AD_UNITS_ENABLED 控制）')
  if (!/export\s+const\s+GA4_ID\s*=\s*['"`]G-[A-Z0-9]+/i.test(ads)) {
    if (!isTemplate) (LAUNCH ? fail : warn)('GA4_ID 未配置')
  } else ok('GA4_ID 已配置')
  if (!/export\s+const\s+ADSENSE_CLIENT/.test(ads)) warn('没有 ADSENSE_CLIENT（不用 AdSense 可忽略）')
}

// ── 10. 上线产物 ────────────────────────────────────────────────
if (LAUNCH) {
  if (isTemplate) {
    fail('模板仓库不能作为站点上线（site-config 仍是 PLACEHOLDER）')
  } else if (!exists('out')) {
    fail('out/ 不存在：先 npm run build，再跑 check:launch')
  } else {
    const htmlFiles = walk(path.join(ROOT, 'out')).filter((f) => /\.(html|xml|txt)$/i.test(f))
    const badPatterns = [/PLACEHOLDER_/i, /\bsample-game\b/i, /\broguewiki\b/i, /example\.com/i]
    let hits = 0
    for (const f of htmlFiles) {
      const txt = fs.readFileSync(f, 'utf8')
      for (const rx of badPatterns) {
        if (rx.test(txt)) {
          if (hits < 8) fail(`上线产物含占位/示例内容：${path.relative(ROOT, f)}（${rx}）`)
          hits++
        }
      }
    }
    if (!hits) ok(`上线产物扫描通过（${htmlFiles.length} 个 html/xml/txt）`)

    for (const p of ['about', 'privacy', 'tos']) {
      if (!exists(`out/${p}/index.html`) && !exists(`out/${p}.html`)) fail(`上线产物缺少 out/${p}.html 或 out/${p}/index.html`)
    }
    if (!exists('out/index.html')) fail('上线产物缺少 out/index.html')

    const sitemaps = walk(path.join(ROOT, 'out')).filter((f) => /sitemap.*\.xml$/i.test(f))
    if (!sitemaps.length) {
      fail('out/ 没有 sitemap.xml')
    } else {
      const locs = []
      for (const f of sitemaps) {
        locs.push(...[...fs.readFileSync(f, 'utf8').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]))
      }
      const host = (() => { try { return new URL(siteUrl).host } catch { return '' } })()
      const badHost = locs.filter((u) => { try { return new URL(u).host !== host } catch { return true } })
      if (locs.length < 15) fail(`sitemap 只有 ${locs.length} 个 URL（上线建议 ≥15）`)
      else if (badHost.length) fail(`sitemap 有 ${badHost.length} 个 URL 域名不等于 ${host}（首条：${badHost[0]}）`)
      else ok(`sitemap ${locs.length} 个 URL，域名一致`)
    }

    if (exists('out/robots.txt') && !/Sitemap:/i.test(read('out/robots.txt'))) warn('out/robots.txt 没有 Sitemap: 行')

    if (/^G-[A-Z0-9]+/i.test(exportString(read(adsPath), 'GA4_ID') || '')) {
      const idx = read('out/index.html')
      const ga = exportString(read(adsPath), 'GA4_ID')
      if (!idx.includes(ga)) fail(`out/index.html 没有 GA4 脚本（${ga}）`)
      else ok('GA4 脚本已进入首页产物')
    }

    const indexnow = exists('scripts/indexnow-key.txt') ? read('scripts/indexnow-key.txt').trim() : ''
    if (!indexnow || /PLACEHOLDER/i.test(indexnow)) fail('scripts/indexnow-key.txt 未填（IndexNow 不会提交）')
    else if (!/^[a-f0-9-]{16,}$/i.test(indexnow)) warn('IndexNow key 格式不像 32 位 hex，确认一下')
    else ok('IndexNow key 已填')

    const deployPath = exists('deploy.yml') ? 'deploy.yml' : (exists('.github/workflows/deploy.yml') ? '.github/workflows/deploy.yml' : '')
    if (deployPath) {
      const r = spawnSync(process.execPath, ['scripts/check-deploy-config.mjs'], { cwd: ROOT, encoding: 'utf8' })
      if (r.status === 0) ok(`${deployPath} 配置检查通过`)
      else fail(`${deployPath} 配置检查失败：${(r.stdout + r.stderr).trim().split('\n').slice(-4).join(' | ')}`)
    } else {
      warn('没有 deploy.yml（本地直传可忽略；部署项目名以 wrangler --project-name 为准）')
    }
  }
}

// ── 11. 汇总 ────────────────────────────────────────────────────
const fails = results.filter((r) => r.level === 'fail')
const warns = results.filter((r) => r.level === 'warn')
const passes = results.filter((r) => r.level === 'ok')
console.log(`\n[contract] 通过 ${passes.length} · 警告 ${warns.length} · 失败 ${fails.length}`)
if (fails.length) {
  console.log('\n需要修的问题：')
  for (const f of fails) console.log(`  - ${f.msg}`)
}
const exitCode = fails.length || (STRICT && warns.length) ? 1 : 0
process.exit(exitCode)
