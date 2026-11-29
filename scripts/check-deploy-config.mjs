#!/usr/bin/env node
// 部署配置硬门禁 —— 在本地构建/直传之前就拦住「静默失败」
//
// 背景（2026-10 roco-kingdoms.wiki 事故）：
//   部署项目名还是占位值，构建/上传失败却没人核验，
//   线上一直停在旧构建，广告开了两天没上一分钱。
//
// 2026-11-20 起部署改为本地 `npm run build` + `wrangler` 直传，不再走 GitHub Actions。
// 本脚本在 build 前后手动跑：把「上线后才发现」变成「直传前就告诉你怎么改」。
// 用法：node scripts/check-deploy-config.mjs

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '')
const errors = []
const warns = []
const oks = []

// ── 1) 部署项目名：占位 / 缺失 ──────────────────────────────────
// 项目名仍可从历史 deploy.yml 读取；本地直传时也可以直接用 --project-name 指定。
const wfPath = path.join(ROOT, '.github', 'workflows', 'deploy.yml')
const wf = read(wfPath)
let deployProject = process.env.PAGES_PROJECT || ''
if (!wf) {
  warns.push('没有 `.github/workflows/deploy.yml`（本地直传不需要）—— 请确认 wrangler 的 --project-name 与 CF 项目一致')
} else {
  const placeholder = wf.match(/PLACEHOLDER_[A-Z_]+/g)
  if (placeholder) {
    errors.push(
      `deploy.yml 里还有占位项目名 ${[...new Set(placeholder)].join(', ')} —— 直传会失败或传到错误项目。` +
        `\n     修复：把 --project-name= 换成 CF Pages 项目名（一般等于仓库名），例如 --project-name=my-site-wiki`
    )
  }
  const proj = wf.match(/--project-name[= ]([A-Za-z0-9_.-]+)/)
  if (!proj && !placeholder) warns.push('deploy.yml 里找不到 --project-name=，本地直传时请显式指定')
  else if (proj && !placeholder) { deployProject = proj[1]; oks.push(`部署项目名 = ${proj[1]}`) }
}
if (deployProject) oks.push(`本地直传目标项目 = ${deployProject}`)

// ── 2) 凭据：本地直传需要环境变量；这里只提示，不读取用户 shell ──
if (process.env.CI === 'true') {
  const missing = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'].filter((k) => !process.env[k])
  if (missing.length) errors.push(`CI 环境缺变量：${missing.join(', ')}`)
  else oks.push('CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID 已配置')
} else if (!process.env.CLOUDFLARE_API_TOKEN) {
  warns.push('当前 shell 未设置 CLOUDFLARE_API_TOKEN —— 直传前按 cf-deploy/LOCAL-DEPLOY.md 设置')
}

// ── 3) 站点身份：SITE_URL 不能是占位/示例域名 ────────────────────
const cfg = read(path.join(ROOT, 'lib', 'site-config.ts'))
if (!cfg) {
  warns.push('lib/site-config.ts 不存在（非 gamewiki-base 站点可忽略）')
} else {
  const m = cfg.match(/SITE_URL\s*=\s*['"`]([^'"`]+)['"`]/)
  if (!m) errors.push('lib/site-config.ts 里没有 SITE_URL，部署后核验与 sitemap 都会错')
  else if (/PLACEHOLDER|example\.com/i.test(m[1])) errors.push(`SITE_URL 还是占位值 ${m[1]}`)
  else oks.push(`SITE_URL = ${m[1]}`)
}

// ── 4) 广告：开了总闸却还是占位 key = 白开 ───────────────────────
const ads = read(path.join(ROOT, 'lib', 'ads.ts'))
if (ads) {
  const live = /export const ADS_LIVE\s*=\s*true/.test(ads)
  // 只看 Adsterra 位：ADSENSE_CLIENT/GA4_ID 留占位是合法状态（没接 AdSense/GA4 就不渲染）
  const ph = [...ads.matchAll(/export const (ADSTERRA_\w+) = '(PLACEHOLDER[^']*)'/g)].map((x) => x[1])
  if (live && ph.length) errors.push(`ADS_LIVE=true 但 Adsterra 广告位仍是占位：${ph.join(', ')}（线上不会有广告）`)
  else if (live) oks.push('ADS_LIVE=true 且 Adsterra 广告位已配置')
  else if (/export const ADS_LIVE\s*=\s*false/.test(ads)) oks.push('ADS_LIVE=false（广告闸门关闭，正常）')
}

// ── 输出 ─────────────────────────────────────────────────────────
for (const o of oks) console.log(`✅ ${o}`)
for (const w of warns) console.log(`⚠️  ${w}`)
if (errors.length) {
  console.error(`\n❌ 部署配置自检未通过（${errors.length} 项）——现在直传不会成功或会传错项目：\n`)
  for (const e of errors) console.error(`   • ${e}`)
  console.error('\n修完再 build + 直传；排查手册见 gamewiki-launch/LAUNCH-GATE.md 与 cf-deploy/LOCAL-DEPLOY.md\n')
  process.exit(1)
}
console.log('\n✅ 部署配置自检通过')
