import fs from 'fs'
import path from 'path'

// ── SKIP_INDEXNOW=1 时跳过（本地部署脚本可设该变量；构建期不要对外提交）──
if (process.env.SKIP_INDEXNOW === '1') {
  console.log('[IndexNow] SKIP_INDEXNOW=1，跳过提交')
  process.exit(0)
}

// 域名从 lib/site-config.ts 读取；key 从 scripts/indexnow-key.txt 读取（上线前必须替换占位 key）
import { readFileSync } from 'fs'
const cfg = readFileSync(path.join(process.cwd(), 'lib', 'site-config.ts'), 'utf-8')
const host = (cfg.match(/SITE_URL = 'https:\/\/([^'.]+)\./) || [])[1] ? (cfg.match(/SITE_URL = 'https:\/\/([^'/]+)'/) || [])[1].replace('https://','') : ''
if (!host || host.includes('PLACEHOLDER')) {
  console.error('❌ site-config.ts 的 SITE_URL 仍是占位符，跳过 IndexNow 提交')
  process.exit(0)
}
let key
try {
  key = fs.readFileSync(path.join(process.cwd(), 'scripts', 'indexnow-key.txt'), 'utf-8').trim()
  if (/PLACEHOLDER/i.test(key)) throw new Error('placeholder')
} catch {
  console.error('⚠️ scripts/indexnow-key.txt 缺失或仍是占位符，跳过 IndexNow 提交')
  process.exit(0)
}
const keyLocation = `https://${host}/indexnow-${key}.txt`

// 铁律：key 文件必须先上线，再提交。Bing 会把“部署前提交、验证失败”的 key
// 记成未授权，之后一直 403 UserForbiddedToAccessSite；换 key 后若又提前提交，
// 新 key 也会被污染。这里先 fetch 线上文件，非 200 或内容不一致就拒绝提交。
try {
  const liveRes = await fetch(keyLocation, { cache: 'no-store' })
  const liveKey = (await liveRes.text()).trim()
  if (!liveRes.ok || liveKey !== key) {
    console.error(`❌ 线上 key 文件不可用或内容不一致：${keyLocation}（HTTP ${liveRes.status}）`)
    console.error('   先部署 key 文件，确认线上 200 且内容一致，再运行本脚本。')
    process.exit(1)
  }
  console.log(`[IndexNow] 线上 key 校验通过：${keyLocation}`)
} catch (err) {
  console.error(`❌ 无法校验线上 key 文件：${keyLocation}`, err)
  process.exit(1)
}

// 收集全站静态页面 URL
const urls = [
  `https://${host}`,
  `https://${host}/about`,
  `https://${host}/privacy`,
  `https://${host}/tos`
]

const contentDir = path.join(process.cwd(), 'content')
if (fs.existsSync(contentDir)) {
  const topics = fs.readdirSync(contentDir)
  for (const topic of topics) {
    if (topic.startsWith('.')) continue
    urls.push(`https://${host}/`)
    urls.push(`https://${host}/guides`)
    
    const guidesDir = path.join(contentDir, topic, 'posts')
    if (fs.existsSync(guidesDir)) {
      const files = fs.readdirSync(guidesDir)
      for (const file of files) {
        if (file.endsWith('.md') || file.endsWith('.mdx')) {
          // 草稿不同步（与 listPosts 口径一致）
          const raw = fs.readFileSync(path.join(guidesDir, file), 'utf-8')
          if (/^draft:\s*true\s*$/m.test(raw)) continue
          const slug = file.replace(/\.mdx?$/, '')
          urls.push(`https://${host}/guides/${slug}`)
        }
      }
    }
  }
}

console.log(`[IndexNow] 共收集到 ${urls.length} 个 URL 准备提交给 Bing/IndexNow API...`)

const payload = {
  host: host,
  key: key,
  keyLocation: keyLocation,
  urlList: urls
}

// 判定标准：
// - api.indexnow.org 200 = 已接收并验证，才算完成；
// - 202 = 仅排队，不是成功；
// - 403 UserForbiddedToAccessSite = 这个 key 已被记成验证失败（常见于部署前提交）。
//   key 已废，必须换全新 key，重新“部署 → 线上核对 → 提交”，不要重试旧 key。
// - Yandex 只是旁路，不能替代通用端点成功。
const ENDPOINTS = [
  'https://api.indexnow.org/indexnow',
  'https://yandex.com/indexnow',
]

let apiOk = false
for (const endpoint of ENDPOINTS) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload)
    })
    if (res.status === 200) {
      console.log(`✅ ${endpoint} 返回 200：已提交 ${urls.length} 个 URL`)
      if (endpoint.includes('api.indexnow.org')) apiOk = true
    } else {
      const text = await res.text()
      console.log(`⚠️ ${endpoint} 返回 ${res.status}: ${text.slice(0, 300)}`)
    }
  } catch (err) {
    console.error(`❌ POST ${endpoint} 失败:`, err)
  }
}
if (!apiOk) {
  console.error('❌ IndexNow 通用端点未返回 200，本次不算完成。')
  console.error('   若为 403 UserForbiddedToAccessSite：换全新 key，先部署并核对线上 200/内容一致，再提交；旧 key 已作废。')
  process.exit(1)
}
