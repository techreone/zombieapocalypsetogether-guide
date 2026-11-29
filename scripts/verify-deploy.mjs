#!/usr/bin/env node
// 部署后核验 —— 不只信 wrangler 退出码，回读「线上到底是什么」
//
// 2026-11-20 起部署走本地 build + wrangler 直传，GitHub Actions 已停用。
// 本脚本保留为 CF API 核验工具；直传时 canonical deployment 的 commit 元数据可能为空，
// 此时以「deployment status=success + 线上内容标记」为准（见 cf-deploy/LOCAL-DEPLOY.md）。
//
// 查四件事：
//   1. CF Pages 最新 deployment 是否成功（有 commit 时再比对 EXPECT_COMMIT）
//   2. 该 deployment 的 stage 是不是 success
//   3. 首页 HTTP 200（域名/路由活着）
//   4. ADS_LIVE=true 时，线上 HTML 里确实有 Adsterra 脚本（广告没被静默吞掉）
//
// 用法：
//   node scripts/verify-deploy.mjs --project=xxx --url=https://x.wiki
// 退出码 1 = 核验失败（阻止「假成功」）

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '')
const arg = (n) => {
  const hit = process.argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.split('=').slice(1).join('=') : ''
}

const wf = read(path.join(ROOT, '.github', 'workflows', 'deploy.yml'))
const project = arg('project') || (wf.match(/--project-name[= ]([A-Za-z0-9_.-]+)/) || [])[1] || ''
const cfg = read(path.join(ROOT, 'lib', 'site-config.ts'))
const siteUrl = (arg('url') || (cfg.match(/SITE_URL\s*=\s*['"`]([^'"`]+)['"`]/) || [])[1] || '').replace(/\/+$/, '')
const expectCommit = (process.env.EXPECT_COMMIT || process.env.GITHUB_SHA || '').slice(0, 7)
const token = process.env.CLOUDFLARE_API_TOKEN || ''
const account = process.env.CLOUDFLARE_ACCOUNT_ID || ''

const fail = []
const ok = []
const warn = []

if (!project) fail.push('拿不到 CF Pages 项目名（用 --project=xxx 或 deploy.yml 的 --project-name）')
if (!siteUrl) fail.push('拿不到 SITE_URL（lib/site-config.ts）')

// ── 1/2) CF API 回读 canonical deployment ────────────────────────
if (project && token && account) {
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects/${project}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const j = await r.json()
    if (!j.success) {
      fail.push(`CF API 读取项目 ${project} 失败：${JSON.stringify(j.errors)}`)
    } else {
      const cd = j.result.canonical_deployment
      const sha = (cd?.deployment_trigger?.metadata?.commit_hash || '').slice(0, 7)
      const stage = cd?.latest_stage?.status
      if (!cd) fail.push(`项目 ${project} 没有任何线上部署`)
      else if (expectCommit && sha !== expectCommit) {
        fail.push(`线上还是 ${sha}（${cd.created_on?.slice(0, 16)}），这次要上的是 ${expectCommit} —— 本次部署没生效`)
      } else ok.push(`线上 commit = ${sha}${stage ? `（stage ${stage}）` : ''}`)
      if (stage && stage !== 'success') fail.push(`最新部署 stage = ${stage}（不是 success）`)
      const custom = (j.result.domains || []).filter((d) => !d.endsWith('.pages.dev'))
      if (siteUrl && custom.length && !custom.some((d) => siteUrl.includes(d))) {
        warn.push(`自定义域 ${custom.join(', ')} 与 SITE_URL ${siteUrl} 不一致`)
      }
    }
  } catch (e) {
    fail.push(`CF API 请求异常：${String(e).slice(0, 120)}`)
  }
} else if (!token || !account) {
  warn.push('没有 CLOUDFLARE_API_TOKEN/ACCOUNT_ID，跳过「线上 commit 是否等于本次」的核对')
}

// ── 3) 首页可达 ─────────────────────────────────────────────────
let html = ''
if (siteUrl) {
  try {
    const r = await fetch(`${siteUrl}/?verify=${Date.now()}`, { redirect: 'follow', signal: AbortSignal.timeout(30000) })
    html = await r.text()
    if (r.status === 200) ok.push(`首页 ${siteUrl} → 200（${html.length} 字节）`)
    else fail.push(`首页 ${siteUrl} → HTTP ${r.status}`)
  } catch (e) {
    fail.push(`首页 ${siteUrl} 拉取失败：${String(e).slice(0, 120)}`)
  }
}

// ── 4) 广告是否真的在线上 ───────────────────────────────────────
const ads = read(path.join(ROOT, 'lib', 'ads.ts'))
const adsLive = /export const ADS_LIVE\s*=\s*true/.test(ads)
if (adsLive && html) {
  const markers = ['abscloud.org', 'bauval.org', 'highrevenueformat.com', 'profitableratecpmnetwork.com'].filter((m) => html.includes(m))
  if (markers.length) ok.push(`广告脚本在线上（${markers.join(', ')}）`)
  else fail.push('ADS_LIVE=true 但线上 HTML 里没有任何 Adsterra 脚本 —— 页面是旧的，或者广告 key 没配置')
} else if (adsLive) {
  warn.push('ADS_LIVE=true，但首页没取到 HTML，无法核对广告')
}

for (const o of ok) console.log(`✅ ${o}`)
for (const w of warn) console.log(`⚠️  ${w}`)
if (fail.length) {
  console.error(`\n❌ 部署核验失败（${fail.length} 项）——别当它上线了：\n`)
  for (const f of fail) console.error(`   • ${f}`)
  console.error('\n排查顺序见 gamewiki-launch/LAUNCH-GATE.md「部署链」一节\n')
  process.exit(1)
}
console.log('\n✅ 部署核验通过：线上就是这次提交的构建')
