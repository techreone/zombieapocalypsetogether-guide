#!/usr/bin/env node
/**
 * chrome 颜色门禁：子页头/面包屑/目录/顶栏/侧栏/相关推荐 必须用主题 token。
 * 禁止 zinc 灰、hover:text-white、以及底座历史硬编码灰。
 * 新增站点从底座 fork 后，npm run build 会自动执行本检查。
 */
import fs from 'node:fs'

const FILES = [
  'components/TopicSubHeader.tsx',
  'components/PostArticleView.tsx',
  'components/MainHeader.tsx',
  'components/LeftSidebar.tsx',
  'components/RightSidebar.tsx',
]

const RULES = [
  [/\b(?:text|bg|border|from|to|via|ring|fill|stroke)-zinc-\d{2,3}(?:\/\d+)?\b/g, 'zinc 灰'],
  [/hover:text-white\b/g, 'hover:text-white'],
  [/#(?:09090b|141417|808191|27272a)\b/gi, '硬编码灰'],
]

let bad = 0

// TOC 高亮块单独查：允许全局 CSS 的代码块用深色，但目录高亮必须走 token。
const cssPath = 'styles/globals.css'
if (fs.existsSync(cssPath)) {
  const css = fs.readFileSync(cssPath, 'utf8')
  for (const m of css.matchAll(/a\[data-toc-id\]\.toc-active[^{]*\{[^}]*\}/g)) {
    const hex = m[0].match(/#(?:141417|09090b|808191|27272a)\b/gi)
    if (hex) { bad++; console.error(`✗ ${cssPath}  .toc-active 硬编码 ${hex[0]}`) }
  }
}
for (const rel of FILES) {
  if (!fs.existsSync(rel)) continue
  fs.readFileSync(rel, 'utf8').split('\n').forEach((line, i) => {
    for (const [re, label] of RULES) {
      for (const m of line.matchAll(re)) {
        bad++
        console.error(`✗ ${rel}:${i + 1}  ${label}  ${m[0]}`)
      }
    }
  })
}

if (bad) {
  console.error(`\nchrome 颜色门禁失败：${bad} 处。改用 var(--dark-*) / var(--grey-*) / var(--accent-main)。`)
  process.exit(1)
}
console.log('✓ chrome 颜色全部走主题 token')
