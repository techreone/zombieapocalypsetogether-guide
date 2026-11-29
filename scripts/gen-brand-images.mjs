// 品牌图四件套生成：SVG → webp（sharp）。同内容同输出，可重复执行。
// 身份从 lib/site-config.ts 读取（SITE_NAME / SITE_TAGLINE / SITE_URL），
// 配色从 theme.config.ts 读取（accent / accent2 / colorBg / colorSurface，缺失则回落中性值）。
// 用法：npm run gen:brand（或 node scripts/gen-brand-images.mjs）
import sharp from 'sharp'
import fs from 'node:fs'
import { perturbAllBrandAssets } from './perturb-brand.mjs'

const cfg = fs.readFileSync('lib/site-config.ts', 'utf-8')
const pick = (rx, fb) => (cfg.match(rx) || [])[1] || fb
const BRAND = pick(/SITE_NAME = '([^']+)'/, 'Sample Game Guide')
const TAGLINE = pick(/SITE_TAGLINE = '([^']+)'/, '')
const DOMAIN = (pick(/SITE_URL = '(https?:\/\/[^']+)'/, '').replace(/^https?:\/\//, '') || 'example.com')

const theme = fs.existsSync('theme.config.ts') ? fs.readFileSync('theme.config.ts', 'utf-8') : ''
const tpick = (rx, fb) => {
  const m = theme.match(rx)
  return m && m[1] && !m[1].includes('__') ? m[1] : fb
}
// accent2Soft/Border 是 rgba()，取纯色 accent2；colorBg 取底色
const C = {
  deep: tpick(/colorBg:\s*'([^']+)'/, '#162638'),
  ocean: tpick(/accent:\s*'([^']+)'/, '#38bdf8'),
  amber: tpick(/accent2:\s*'([^']+)'/, '#fbbf24'),
  foam: '#f1f5f9',
}

const WORD2 = (BRAND.split(' ')[1] || 'GUIDE').toUpperCase().slice(0, 12)
const INITIAL = (BRAND.trim()[0] || 'G').toUpperCase()

// ── 徽标 ──────────────────────────────────────────────────────────────
// fleet 默认是底座手柄标（public/images/site/mark-256.*），本脚本不碰它。
// 只有站长点名「这站要自己的纹章」时才用 mark.svg，且必须显式 --custom-mark。
// 字母徽章只是「既无手柄标也无特版」的兜底，不是建站必做项。
const CUSTOM_MARK = process.argv.includes('--custom-mark')
const fleetMark = fs.existsSync('public/images/site/mark-256.png') || fs.existsSync('public/images/site/mark-256.webp')
const MARK_PATH = 'public/images/site/mark.svg'
const markSvg = CUSTOM_MARK && fs.existsSync(MARK_PATH)
  ? fs.readFileSync(MARK_PATH, 'utf-8').replace(/<!--[\s\S]*?-->/g, '').trim()
  : null
if (markSvg) console.log('✓ 站级特版徽标取自', MARK_PATH)
else if (fleetMark) console.log('✓ 使用 fleet 手柄标（mark-256），跳过字母徽章与 favicon')
else console.warn('⚠ 未找到手柄标与特版 mark.svg —— 兜底字母徽章（仅限无游戏标的工具站）')
if (!CUSTOM_MARK && fs.existsSync(MARK_PATH)) {
  console.log('⚠ 发现 public/images/site/mark.svg，但 fleet 手柄标优先，已忽略（要特版请加 --custom-mark）')
}

const iconSvg = markSvg ?? `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="${C.deep}"/>
  <circle cx="256" cy="200" r="120" fill="${C.ocean}" opacity=".18"/>
  <text x="256" y="330" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="220" text-anchor="middle" fill="${C.foam}">${INITIAL}</text>
  <rect x="96" y="392" width="320" height="16" rx="8" fill="${C.amber}"/>
</svg>`

// ── 字标：先按字宽表把字号缩到画布内，再居中画 ────────────────────────
// 原实现固定 font-size = h*0.4 且 x=20 起排，名字一长就溢出 viewBox 被裁
// （"WARRIOR CATS WIKI" 被裁成 "WARRIOR CATS V"）。Arial Black 全大写的
// 近似 advance（单位 em）如下，估宽宁可偏大 —— 略小不裁。
const ADV = { M: 0.95, W: 0.95, I: 0.45, J: 0.45, L: 0.45, ' ': 0.32, ':': 0.35, '.': 0.35, ',': 0.35, '-': 0.42 }
const advanceOf = (ch) => ADV[ch] ?? (/[0-9]/.test(ch) ? 0.66 : 0.79)
const textWidth = (s, size) => [...s].reduce((sum, ch) => sum + advanceOf(ch), 0) * size

// 第二行副标：只在站名末段是「实义词」时才有意义。站名以 Wiki/Guide 这类
// 通用品类后缀收尾时（如 "Warrior Cats Wiki"）不画 —— 原实现取的是站名
// 第二个词，三个站分别画出了 "CATS" / "404" / "ABYSS"，全是废话。
const GENERIC_SUFFIX = /^(wiki|wikia|guide|guides|handbook|companion|compendium|index|home|site)$/i
const words = BRAND.split(/\s+/).filter(Boolean)
const lastWord = words[words.length - 1] ?? ''
const sub = words.length >= 2 && !GENERIC_SUFFIX.test(lastWord) ? lastWord.toUpperCase().slice(0, 12) : ''

const logoText = (w, h) => {
  const name = BRAND.toUpperCase().slice(0, 28)
  const pad = Math.round(w * 0.05)
  const avail = w - pad * 2
  const maxSize = sub ? h * 0.40 : h * 0.52
  const size = Math.max(8, Math.min(maxSize, avail / (textWidth(name, 1) || 1)))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <text x="${w / 2}" y="${sub ? h * 0.46 : h * 0.62}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${size.toFixed(2)}" fill="#ffffff">${name}</text>
  ${sub ? `<text x="${w / 2}" y="${h * 0.85}" text-anchor="middle" font-family="Verdana, sans-serif" font-weight="700" letter-spacing="6" font-size="${h * 0.2}" fill="${C.amber}">${sub}</text>` : ''}
</svg>`
}

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${C.deep}"/><stop offset="1" stop-color="#0b1622"/>
  </linearGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="1050" cy="80" r="260" fill="${C.ocean}" opacity=".12"/>
  <text x="72" y="330" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="84" fill="#ffffff">${BRAND.toUpperCase().slice(0, 26)}</text>
  <text x="76" y="400" font-family="Verdana, sans-serif" font-size="34" fill="#bae6fd">${TAGLINE.slice(0, 80)}</text>
  <rect x="76" y="440" width="330" height="10" rx="5" fill="${C.amber}"/>
  <text x="76" y="520" font-family="Verdana, sans-serif" font-size="26" fill="#7dd3fc">${DOMAIN}</text>
</svg>`

const fleetBrand = fleetMark && !CUSTOM_MARK
const jobs = [
  ...(fleetBrand ? [] : [
    ['public/images/site/icon-256.webp', iconSvg, 256],
    ['public/images/site/logo-full.webp', logoText(560, 160), null],
    ['public/images/site/logo-text.webp', logoText(430, 120), null],
  ]),
  ['public/images/site/og-default.webp', og, null],
]

for (const [out, svg, size] of jobs) {
  const img = sharp(Buffer.from(svg))
  if (size) await img.resize(size, size)
  await img.webp({ quality: 88 }).toFile(out)
  console.log('✓', out)
}

// favicon 附加产物 —— fleet 手柄标默认，任何 mark.svg 都不许抢：
// 要站级特版必须显式 --custom-mark（见 docs/FAVICON-SPEC.md，仅站长点名时用）
const universalMark = fleetBrand
if (universalMark) {
  console.log('⚡ 正在对通用手柄标执行视觉无损哈希去重...')
  await perturbAllBrandAssets()
} else {
  await sharp(Buffer.from(iconSvg)).resize(32, 32).png().toFile('public/favicon-32x32.png')
  await sharp(Buffer.from(iconSvg)).resize(180, 180).png().toFile('public/apple-touch-icon.png')
  // favicon.svg 与页内 logo 同源，避免两套徽标各自漂移（app/layout.tsx 第一个 link 引它）
  if (markSvg) {
    fs.writeFileSync('public/favicon.svg', markSvg + '\n')
    console.log('✓ public/favicon.svg')
  }
  console.log('✓ favicons')
}
