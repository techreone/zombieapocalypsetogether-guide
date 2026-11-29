#!/usr/bin/env node
// 模板契约锁：记录「不允许站点改」的结构文件 hash。
// 用法：
//   node scripts/template-lock.mjs --write   # 模板仓库里重新生成 .template-lock.json
//   node scripts/template-lock.mjs            # 只打印当前锁摘要
//
// 站点 fork 模板时会带上这把锁；之后 check-template-contract.mjs 发现
// 受保护文件被改，就直接失败。主题色/品牌/内容/广告 key 不在锁里。

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const ROOT = process.cwd()
const LOCK_PATH = path.join(ROOT, '.template-lock.json')

// 受保护：布局、组件、核心 lib、页面骨架。明确排除：
// - lib/site-config.ts / lib/ads.ts（站点身份与广告 key）
// - app/about|privacy|tos（站点必须自己写内容）
// - app/calculators（没工具的站可以删）
// - app/guides/[slug]/page.tsx 与 components/PostArticleView.tsx（只做广告位定点检查，
//   允许文末 related；右栏 related 由 check-template-contract 单独拦）
const PROTECTED_GLOBS = [
  /^components\/(?!PostArticleView\.tsx$).+\.tsx$/,
  /^lib\/(?!ads\.ts$|site-config\.ts$).+\.ts$/,
  /^app\/(?!about\/|privacy\/|tos\/|calculators\/|guides\/\[slug\]\/).+\.tsx$/,
  /^next\.config\.mjs$/,
  /^tailwind\.config\.js$/,
  /^postcss\.config\.js$/,
]

const norm = (s) => s.replace(/\r\n/g, '\n')
const sha = (s) => crypto.createHash('sha256').update(norm(s), 'utf8').digest('hex')

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.next' || e.name === 'out') continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(path.relative(ROOT, p).replace(/\\/g, '/'))
  }
  return out
}

const all = [...walk(path.join(ROOT, 'components')), ...walk(path.join(ROOT, 'lib')), ...walk(path.join(ROOT, 'app'))]
for (const f of ['next.config.mjs', 'tailwind.config.js', 'postcss.config.js']) {
  if (fs.existsSync(path.join(ROOT, f))) all.push(f)
}

const files = [...new Set(all)]
  .filter((f) => PROTECTED_GLOBS.some((rx) => rx.test(f)))
  .sort()

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const lock = {
  $comment: '模板结构契约。只允许主题 token、站点配置、广告 key、内容/数据/图片改动；改到这里列出的文件会被 check-template-contract 拦截。',
  templateVersion: pkg.templateVersion || pkg.version || 'unknown',
  generatedAt: new Date().toISOString(),
  files: {},
  css: null,
}

for (const f of files) {
  lock.files[f] = sha(fs.readFileSync(path.join(ROOT, f), 'utf8'))
}

// globals.css 只锁「主题 token 块之外」的部分；颜色由 theme.config.ts 写入 token 块。
const cssPath = path.join(ROOT, 'styles', 'globals.css')
if (fs.existsSync(cssPath)) {
  const css = fs.readFileSync(cssPath, 'utf8')
  const outside = css.replace(/\/\* __THEME_TOKENS__ \*\/[\s\S]*?\/\* __\/THEME_TOKENS__ \*\//, '/* __THEME_TOKENS__ */')
  lock.css = { path: 'styles/globals.css', outsideThemeBlock: sha(outside) }
}

if (process.argv.includes('--write')) {
  fs.writeFileSync(LOCK_PATH, JSON.stringify(lock, null, 2) + '\n')
  console.log(`✅ 已写入 ${path.relative(ROOT, LOCK_PATH)}：${Object.keys(lock.files).length} 个受保护文件 + globals.css 非 token 部分`)
} else {
  const old = fs.existsSync(LOCK_PATH) ? JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8')) : null
  console.log(old ? `锁版本 ${old.templateVersion}，${Object.keys(old.files || {}).length} 个文件` : '尚无 .template-lock.json，运行 --write 生成')
}
