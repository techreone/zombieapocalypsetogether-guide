#!/usr/bin/env node
// 上线前硬闸门：在交站前的最后一刻拦住“占位项目 / 缺 secret / 域名写错 / 广告带占位”。
//
// 两种部署方式都支持：
//   - Cloudflare Pages：deploy.yml 里出现 `pages deploy --project-name=...`
//   - Cloudflare Workers Static Assets：deploy.yml 里出现 `wrangler deploy`，读 wrangler.jsonc 的 name
//
// 用法：node scripts/check-deploy-config.mjs（CI 自动跑，本地也可跑）

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '')
const errors = []
const warns = []
const oks = []

// 闸门 1) deploy.yml：占位项目 / 缺失入口 / 部署方式
const wfPath = path.join(ROOT, '.github', 'workflows', 'deploy.yml')
const wf = read(wfPath)
let wranglerName = ''
if (!wf) {
  errors.push('.github/workflows/deploy.yml 不存在 —— 仓库没有自动部署')
} else {
  const placeholder = wf.match(/PLACEHOLDER_[A-Z_]+/g)
  if (placeholder) {
    errors.push(`deploy.yml 里还有占位项目 ${[...new Set(placeholder)].join(', ')} —— Actions 每次都会失败`)
  }
  const isWorkers = /wrangler-action|wrangler deploy/.test(wf)
  if (isWorkers) {
    const cfgPath = path.join(ROOT, 'wrangler.jsonc')
    const raw = read(cfgPath)
    if (!raw) {
      errors.push('deploy.yml 用 wrangler deploy，但根目录没有 wrangler.jsonc')
    } else {
      const jsonc = raw.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
      try {
        const cfg = JSON.parse(jsonc)
        wranglerName = cfg.name || ''
        if (!wranglerName || /PLACEHOLDER|gamewiki-base/i.test(wranglerName)) {
          errors.push(`wrangler.jsonc 的 name 无效：${wranglerName || '(空)'}`)
        } else oks.push(`Workers 项目名 = ${wranglerName}`)
        if (cfg.assets?.directory !== './out') errors.push(`wrangler.jsonc assets.directory 应为 ./out，现为 ${cfg.assets?.directory}`)
        if (!Array.isArray(cfg.routes) || !cfg.routes.length) errors.push('wrangler.jsonc 没有 routes，custom_domain 不会自动绑定')
      } catch (e) {
        errors.push(`wrangler.jsonc 解析失败：${String(e).slice(0, 120)}`)
      }
    }
    oks.push('部署方式 = Workers Static Assets')
  } else if (/pages deploy/.test(wf)) {
    const proj = wf.match(/--project-name[= ]([A-Za-z0-9_.-]+)/)
    if (!proj && !placeholder) errors.push('deploy.yml 找不到 --project-name=，无法确定部署到哪个 Pages 项目')
    else if (proj && !placeholder) oks.push(`Pages 项目名 = ${proj[1]}`)
    oks.push('部署方式 = Cloudflare Pages')
  } else {
    errors.push('deploy.yml 既没有 `wrangler deploy` 也没有 `pages deploy`')
  }
}

// 闸门 2) secrets：CI 里缺 token 会直接失败
if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true') {
  const missing = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'].filter((k) => !process.env[k])
  if (missing.length) {
    const repo = process.env.GITHUB_REPOSITORY || '<owner>/<repo>'
    errors.push(
      `仓库缺 secret：${missing.join(', ')}，wrangler 会报 "CLOUDFLARE_API_TOKEN environment variable" 失败。` +
        `\n     修复：gh secret set CLOUDFLARE_API_TOKEN --repo ${repo} --body <token>` +
        `\n           gh secret set CLOUDFLARE_ACCOUNT_ID --repo ${repo} --body dbc6f3351a5afdbd23572ba22d2b5b92`
    )
  } else oks.push('CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID 已注入')
}

// 闸门 3) 站点身份：SITE_URL 不能是占位/示例
const cfg = read(path.join(ROOT, 'lib', 'site-config.ts'))
let siteUrl = ''
if (!cfg) {
  warns.push('lib/site-config.ts 不存在，跳过站点身份检查')
} else {
  const m = cfg.match(/SITE_URL\s*=\s*['"`]([^'"`]+)['"`]/)
  siteUrl = m ? m[1] : ''
  if (!siteUrl) errors.push('lib/site-config.ts 没有 SITE_URL，sitemap 和 canonical 会全错')
  else if (/PLACEHOLDER|example\.com/i.test(siteUrl)) errors.push(`SITE_URL 还是占位值 ${siteUrl}`)
  else oks.push(`SITE_URL = ${siteUrl}`)
}

// 闸门 4) wrangler routes 必须覆盖自己的域名
if (wranglerName && siteUrl) {
  const raw = read(path.join(ROOT, 'wrangler.jsonc')).replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
  try {
    const cfgJson = JSON.parse(raw)
    const host = new URL(siteUrl).hostname
    const routes = Array.isArray(cfgJson.routes) ? cfgJson.routes : []
    if (!routes.some((r) => (r.pattern || '').replace(/\/\*$/, '') === host)) {
      errors.push(`wrangler.jsonc routes 没有覆盖 ${host}`)
    } else oks.push(`Workers route 覆盖 ${host}`)
  } catch {}
}

// 闸门 5) 广告：ADS_LIVE=true 时 Adsterra 槽位不能是占位 key
const ads = read(path.join(ROOT, 'lib', 'ads.ts'))
if (ads) {
  const live = /export const ADS_LIVE\s*=\s*true/.test(ads)
  const ph = [...ads.matchAll(/export const (ADSTERRA_\w+) = '(PLACEHOLDER[^']*)'/g)].map((x) => x[1])
  if (live && ph.length) errors.push(`ADS_LIVE=true 但 Adsterra 槽位还是占位：${ph.join(', ')}`)
  else if (live) oks.push('ADS_LIVE=true 且 Adsterra 槽位已配置')
  else if (/export const ADS_LIVE\s*=\s*false/.test(ads)) {
    const configured = [...ads.matchAll(/export const (ADSTERRA_\w+) = '(?!PLACEHOLDER)[^']+'/g)].map((x) => x[1])
    oks.push(`ADS_LIVE=false（广告闸门关闭，已埋 ${configured.length} 个槽位）`)
  }
}

for (const o of oks) console.log(`✓ ${o}`)
for (const w of warns) console.log(`⚠️  ${w}`)
if (errors.length) {
  console.error(`\n✗ 上线前自检未通过（${errors.length} 项），不允许 push 上线：\n`)
  for (const e of errors) console.error(`   ✗ ${e}`)
  console.error('\n修复后再 push，排查顺序见 gamewiki-launch/LAUNCH-GATE.md\n')
  process.exit(1)
}
console.log('\n✓ 上线前自检通过')
