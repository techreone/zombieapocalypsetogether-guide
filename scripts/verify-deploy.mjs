#!/usr/bin/env node
// 部署核验：不看 Actions 绿灯，只看线上真实状态。
//
// 检查项：
//   1. 线上 /deploy-commit.txt 的前 7 位 == 本次 push 的 commit（CI 传 EXPECT_COMMIT）
//   2. 首页 HTTP 200
//   3. Workers 脚本存在（有 token 时）
//   4. ADS_LIVE=true 时首页 HTML 里确实有 Adsterra 脚本
//
// 用法：
//   node scripts/verify-deploy.mjs
//   node scripts/verify-deploy.mjs --url=https://x.wiki
// 退出码 1 = 核验失败，CI 会红，阻止“假上线”。

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '')
const arg = (n) => {
  const hit = process.argv.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.split('=').slice(1).join('=') : ''
}

const wf = read(path.join(ROOT, '.github', 'workflows', 'deploy.yml'))
const wranglerRaw = read(path.join(ROOT, 'wrangler.jsonc')).replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
let workerName = ''
try {
  workerName = JSON.parse(wranglerRaw).name || ''
} catch {}
const workerProject = arg('project') || workerName || (wf.match(/--project-name[= ]([A-Za-z0-9_.-]+)/) || [])[1] || ''
const cfg = read(path.join(ROOT, 'lib', 'site-config.ts'))
const siteUrl = (arg('url') || (cfg.match(/SITE_URL\s*=\s*['"`]([^'"`]+)['"`]/) || [])[1] || '').replace(/\/+$/, '')
const expectCommit = (process.env.EXPECT_COMMIT || process.env.GITHUB_SHA || '').slice(0, 7)
const token = process.env.CLOUDFLARE_API_TOKEN || ''
const account = process.env.CLOUDFLARE_ACCOUNT_ID || ''

const fail = []
const ok = []
const warn = []

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 自定义域刚创建时 DNS 可能还没生效，给 8 次、每次 10 秒的窗口。
async function fetchText(url, attempts = 8) {
  let lastErr
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30000) })
      return { status: r.status, text: await r.text() }
    } catch (e) {
      lastErr = e
      if (i < attempts) await sleep(10000)
    }
  }
  throw lastErr
}

if (!workerProject) fail.push('找不到部署项目名（wrangler.jsonc 的 name 或 deploy.yml 的 --project-name）')
if (!siteUrl) fail.push('找不到 SITE_URL（lib/site-config.ts）')

// 1) 线上 commit 标记
if (siteUrl) {
  try {
    const r = await fetchText(`${siteUrl}/deploy-commit.txt?verify=${Date.now()}`)
    const text = r.text.trim()
    const online = (text.match(/[0-9a-f]{7,40}/i) || [''])[0].slice(0, 7)
    if (r.status !== 200) fail.push(`/deploy-commit.txt 返回 HTTP ${r.status}`)
    else if (!online) fail.push(`/deploy-commit.txt 内容不是 commit：${text.slice(0, 80)}`)
    else if (expectCommit && online !== expectCommit) {
      fail.push(`线上 commit = ${online}，本次要上线 ${expectCommit} —— 部署没有生效或是旧版本`)
    } else ok.push(`线上 commit = ${online}${expectCommit ? '（与本次一致）' : ''}`)
  } catch (e) {
    fail.push(`读取 /deploy-commit.txt 失败：${String(e).slice(0, 120)}`)
  }
}

// 2) 首页可访问
let html = ''
if (siteUrl) {
  try {
    const r = await fetchText(`${siteUrl}/?verify=${Date.now()}`)
    html = r.text
    if (r.status === 200) ok.push(`首页 ${siteUrl} 返回 200（${html.length} 字节）`)
    else fail.push(`首页 ${siteUrl} 返回 HTTP ${r.status}`)
  } catch (e) {
    fail.push(`首页 ${siteUrl} 读取失败：${String(e).slice(0, 120)}`)
  }
}

// 3) Workers 脚本存在
if (workerProject && token && account) {
  try {
    const r = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/${encodeURIComponent(workerProject)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    if (r.status >= 200 && r.status < 300) ok.push(`Workers 脚本 ${workerProject} 存在`)
    else fail.push(`Workers 脚本 ${workerProject} 查询失败：HTTP ${r.status}`)
  } catch (e) {
    warn.push(`Workers API 查询异常：${String(e).slice(0, 120)}`)
  }
} else if (!token || !account) {
  warn.push('没有 CLOUDFLARE_API_TOKEN/ACCOUNT_ID，跳过 Workers 脚本核验')
}

// 4) 广告实装
const ads = read(path.join(ROOT, 'lib', 'ads.ts'))
const adsLive = /export const ADS_LIVE\s*=\s*true/.test(ads)
if (adsLive && html) {
  const markers = ['abscloud.org', 'bauval.org', 'highrevenueformat.com', 'profitableratecpmnetwork.com'].filter((m) => html.includes(m))
  if (markers.length) ok.push(`广告脚本已上线（${markers.join(', ')}）`)
  else fail.push('ADS_LIVE=true 但首页 HTML 里没有任何 Adsterra 脚本')
} else if (adsLive) {
  warn.push('ADS_LIVE=true，但首页没有取到 HTML，无法核对广告')
} else {
  ok.push('ADS_LIVE=false，跳过广告脚本核验')
}

for (const o of ok) console.log(`✓ ${o}`)
for (const w of warn) console.log(`⚠️  ${w}`)
if (fail.length) {
  console.error(`\n✗ 部署核验失败（${fail.length} 项）：\n`)
  for (const f of fail) console.error(`   ✗ ${f}`)
  console.error('\n排查顺序见 gamewiki-launch/LAUNCH-GATE.md\n')
  process.exit(1)
}
console.log('\n✓ 部署核验通过：线上就是这次提交的构建')
