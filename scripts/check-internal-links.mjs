#!/usr/bin/env node
// ── 断链检测（lint 重点项）────────────────────────────────────────────
// 扫描 content/**/*.mdx 正文链接 + 组件/页面源码中的内部 href，
// 对照有效路由集（app/ 动态路由展开 + 静态文件），报出所有断链。
// 用法：node scripts/check-internal-links.mjs [--out out]（--out 模式改为校验构建产物 HTML）
// 退出码：有断链 = 1（阻塞 CI）

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const args = process.argv.slice(2)
const OUT_MODE = args.includes('--out')
const OUT_DIR = OUT_MODE ? args[args.indexOf('--out') + 1] ?? 'out' : null

// ── 路由集构建（源码模式）────────────────────────────
function collectRoutes() {
  const routes = new Set(['/'])
  const appDir = path.join(root, 'app')
  // 递归收集 app/ 下的 page.tsx，推导静态路由；动态段 [slug] 用内容展开
  function walk(dir, prefix) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('_') || e.name === 'node_modules') continue
      const full = path.join(dir, e.name)
      if (e.isDirectory()) {
        walk(full, `${prefix}/${e.name}`)
      } else if (e.name === 'page.tsx' || e.name === 'page.mdx') {
        routes.add(prefix || '/')
      }
    }
  }
  walk(appDir, '')

  // 动态路由展开：app/guides/[slug] → content/{GAME_SLUG}/posts 文件名（草稿排除）
  const cfg = fs.readFileSync(path.join(root, 'lib', 'site-config.ts'), 'utf-8')
  const gameSlug = (cfg.match(/GAME_SLUG = '([^']+)'/) || [])[1] || ''
  const contentPosts = path.join(root, 'content', gameSlug, 'posts')
  if (gameSlug && fs.existsSync(contentPosts)) {
    for (const f of fs.readdirSync(contentPosts)) {
      if (f.endsWith('.mdx') || f.endsWith('.md')) {
        const raw = fs.readFileSync(path.join(contentPosts, f), 'utf-8')
        if (/^draft:\s*true\s*$/m.test(raw)) continue
        routes.add(`/guides/${f.replace(/\.(mdx|md)$/, '')}`)
      }
    }
  }
  return routes
}

// 静态资源（public/ 下实际存在的文件）
function collectStatic() {
  const files = new Set()
  function walk(dir, prefix) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) walk(full, `${prefix}/${e.name}`)
      else files.add(`${prefix}/${e.name}`)
    }
  }
  walk(path.join(root, 'public'), '')
  return files
}

// ── 链接提取 ──────────────────────────────────────────
const SKIP_PREFIX = ['http://', 'https://', 'mailto:', 'tel:', '#', '//', 'data:', '_pagefind']
function isInternal(href) {
  return href && !SKIP_PREFIX.some((p) => href.startsWith(p))
}

function checkSrc(routes, statics) {
  const broken = []
  const seen = new Set()

  // 1) content 正文 markdown 链接
  const contentDir = path.join(root, 'content')
  function walkContent(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) walkContent(full)
      else if (/\.(mdx|md)$/.test(e.name)) {
        const rel = path.relative(root, full)
        const src = fs.readFileSync(full, 'utf-8')
        for (const m of src.matchAll(/\]\(([^)\s]+)\)/g)) {
          const href = m[1]
          if (!isInternal(href) || seen.has(href)) continue
          seen.add(href)
          const clean = href.split('#')[0].split('?')[0]
          if (!clean) continue
          const ok = clean.startsWith('/')
            ? routes.has(clean) || statics.has(clean)
            : false // 正文内相对路径一律按断链处理（规范要求根路径）
          if (!ok) broken.push({ href, from: rel })
        }
      }
    }
  }
  walkContent(contentDir)

  // 2) app/ + components/ 源码中的 href="/..." 与 href={`/...`}
  function walkCode(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) walkCode(full)
      else if (/\.(tsx?|jsx?)$/.test(e.name)) {
        const rel = path.relative(root, full)
        const src = fs.readFileSync(full, 'utf-8')
        // 仅匹配纯字面量 href（模板字符串含 ${ 的是动态路由，跳过）
        for (const m of src.matchAll(/href=["'`](\/[^"'`]*)["'`]/g)) {
          const href = m[1]
          if (!isInternal(href) || seen.has(href)) continue
          seen.add(href)
          const clean = href.split('#')[0].split('?')[0]
          if (!clean || clean === '/') continue
          if (!routes.has(clean) && !statics.has(clean)) broken.push({ href, from: rel })
        }
      }
    }
  }
  walkCode(path.join(root, 'app'))
  walkCode(path.join(root, 'components'))
  return broken
}

// ── 构建产物模式：扫 out/ 全部 href ────────────────────
function checkOut(outDir) {
  const routes = new Set()
  const files = []
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) {
        if (e.name === '_pagefind') continue
        walk(full)
      } else {
        const rel = '/' + path.relative(outDir, full).split(path.sep).join('/')
        if (rel.endsWith('.html')) routes.add(rel.replace(/index\.html$/, '').replace(/\.html$/, '') || '/')
        else routes.add(rel)
        if (rel.endsWith('.html')) files.push(full)
      }
    }
  }
  walk(outDir)
  const broken = []
  const seen = new Set()
  for (const f of files) {
    const h = fs.readFileSync(f, 'utf-8')
    for (const m of h.matchAll(/href="([^"]+)"/g)) {
      const href = m[1]
      if (!isInternal(href) || seen.has(href)) continue
      seen.add(href)
      let clean = href.split('#')[0].split('?')[0]
      if (!clean) continue
      if (!clean.startsWith('/')) clean = '/' + clean // 静态导出内相对路径按根解析
      const target = clean.endsWith('/') ? clean : clean + '/'
      const ok =
        routes.has(clean) ||
        routes.has(clean.replace(/\/$/, '')) ||
        routes.has(target) ||
        routes.has((clean.replace(/\/$/, '') || '/') + '/index.html') ||
        routes.has(clean + '/index.html')
      if (!ok) broken.push({ href, from: path.relative(outDir, f) })
    }
  }
  return broken
}

const broken = OUT_MODE ? checkOut(path.resolve(root, OUT_DIR)) : checkSrc(collectRoutes(), collectStatic())

if (broken.length > 0) {
  console.error(`❌ 断链检测：${broken.length} 条无效内部链接`)
  for (const b of broken) console.error(`   ${b.href}  ← ${b.from}`)
  console.error('\n修复指引：内部链接必须指向真实路由（/guides/<slug>、/、/about 等）或 public/ 实际存在的文件')
  process.exit(1)
} else {
  console.log(`✅ 断链检测通过（内部链接全部有效）`)
}
