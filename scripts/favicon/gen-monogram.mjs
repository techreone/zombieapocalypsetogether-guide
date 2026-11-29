// 字母纹章生成器（Track A）：艺术字体字母 → SVG path → 金属渐变纹章 mark.svg
// 设计基准 = roguewiki「RW」：字母撑满瓦片（~90% 宽）、双字母负字距咬合 + 下沉错位、
// 金属倒角=上亮边/下暗边双层。环饰（--deco ring）是可选项，默认不加环——环会吃掉字号。
// 用法：
//   node scripts/favicon/gen-monogram.mjs --name "Ace Combat 8 Wiki" \
//     --theme /path/theme.config.ts --out /path/public/images/site/mark.svg \
//     [--font cinzel] [--letters AC] [--deco plain|ring] [--stagger 4] [--overlap 10]
import * as fontkitNS from 'fontkit'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pickLetters } from './pick-letters.mjs'
import { familyFromAccent, bgColorFromTheme, family as getFamily } from './metal.mjs'

const fontkit = fontkitNS.default ?? fontkitNS
const HERE = path.dirname(fileURLToPath(import.meta.url))

// ── 参数 ────────────────────────────────────────────────────────────────
const arg = (k, d = null) => {
  const i = process.argv.indexOf('--' + k)
  return i > 0 ? process.argv[i + 1] : d
}
const NAME = arg('name')
const OUT = arg('out')
if (!NAME || !OUT) { console.error('需要 --name 与 --out'); process.exit(2) }

let accent = '#cfa957', colorBg = '#141a20'
const themePath = arg('theme')
const colorsJson = arg('colors')
if (themePath && fs.existsSync(themePath)) {
  const t = fs.readFileSync(themePath, 'utf-8')
  const a = t.match(/accent:\s*'(#[0-9a-fA-F]{6})'/)
  const b = t.match(/colorBg:\s*'(#[0-9a-fA-F]{6})'/)
  if (a) accent = a[1]
  if (b) colorBg = b[1]
} else if (colorsJson) {
  const c = JSON.parse(colorsJson)
  if (c.accent) accent = c.accent
  if (c.bg) colorBg = c.bg
}

const manifest = JSON.parse(fs.readFileSync(path.join(HERE, 'fonts', 'fonts.json'), 'utf-8'))
const fontId = arg('font') || 'cinzel'
const fontDef = manifest.fonts.find(f => f.id === fontId) || manifest.fonts[0]
const font = fontkit.openSync(path.join(HERE, 'fonts', fontDef.file))
const run = fontDef.variable ? font.getVariation({ wght: fontDef.wght || 800 }) : font

const letters = (arg('letters') || pickLetters(NAME).letters || 'W').toUpperCase()
const DECO = arg('deco') || 'plain'
const STAGGER = parseFloat(arg('stagger') ?? (letters.length >= 2 ? '4' : '0')) // 后字母下沉（64 网格单位）
const OVERLAP = parseFloat(arg('overlap') ?? (letters.length >= 2 ? '10' : '0')) // 字间咬合（占字号 %）

// ── 字形 → path ────────────────────────────────────────────────────────
function glyphPath(ch) {
  const g = run.glyphForCodePoint(ch.codePointAt(0))
  if (!g || g.advanceWidth === 0) return null
  return { d: g.path.toSVG(), bbox: g.path.bbox || g.bbox, advance: g.advanceWidth }
}

// 组合：size 为 em 字号（upm 缩放）。咬合按「字形包围盒」算视觉重叠（不按 advance，
// 否则被 sidebearing 吃掉空转）；第 n(n≥2) 字母下沉 stagger*i。返回 64 网格坐标（y 向上）。
function compose(str, size) {
  const scale = size / run.unitsPerEm
  let x = 0
  const parts = []
  const gs = [...str].map(glyphPath)
  const overlapPx = OVERLAP * 0.35 * (size / 100) // OVERLAP 1% ≈ 字号 0.35% 的视觉实叠
  for (let i = 0; i < gs.length; i++) {
    const g = gs[i]
    if (!g) continue
    const dy = i > 0 ? (STAGGER * i) : 0
    parts.push({ g, dx: x, dy, scale })
    if (i < gs.length - 1 && gs[i + 1]) {
      const cur = g, next = gs[i + 1]
      // 字形盒贴合所需推进 = advance − (cur.maxX − next.minX)；再减 overlapPx 得实叠
      const fitEm = cur.advance - (cur.bbox.maxX - next.bbox.minX)
      const advEm = Math.max(fitEm - overlapPx / scale, cur.advance * 0.55)
      x += advEm * scale
    }
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of parts) {
    minX = Math.min(minX, p.g.bbox.minX * p.scale + p.dx)
    maxX = Math.max(maxX, p.g.bbox.maxX * p.scale + p.dx)
    minY = Math.min(minY, p.g.bbox.minY * p.scale + p.dy)
    maxY = Math.max(maxY, p.g.bbox.maxY * p.scale + p.dy)
  }
  return { parts, bbox: { minX, minY, maxX, maxY } }
}

// ── 布局：宽度驱动，字母撑满瓦片（RW 基准）────────────────────────────
const G = 64
const TARGET_W = DECO === 'ring' ? 32 : 58   // 双字母目标总宽（90% 瓦片）
const TARGET_W1 = DECO === 'ring' ? 26 : 42  // 单字母目标宽
const CAP_MAX = DECO === 'ring' ? 22.5 : 38  // 大写字高上限（plain 允许 ~56% 瓦片高）

const probe = compose(letters, 100)
const naturalW = probe.bbox.maxX - probe.bbox.minX
const naturalH = probe.bbox.maxY - probe.bbox.minY
let size = Math.min(((letters.length > 1 ? TARGET_W : TARGET_W1) / naturalW) * 100, (CAP_MAX / naturalH) * 100)
const comp = compose(letters, size)

const cx = G / 2, cy = G / 2 + (DECO === 'ring' ? 0 : 1)
const midX = (comp.bbox.minX + comp.bbox.maxX) / 2
const midY = (comp.bbox.minY + comp.bbox.maxY) / 2
const tx = cx - midX
const ty = cy + midY // SVG y 向下，fontkit y 向上：ty = cy + midY（数学 y 翻转）

const fam = getFamily(familyFromAccent(accent))
const [cLight, cMid, cDark, cDeep] = fam.stops
const bg = bgColorFromTheme(colorBg)

const layer = (dz, fill, opacity) => comp.parts.map(p =>
  `<g transform="translate(${(tx + p.dx).toFixed(2)},${(ty + p.dy + dz).toFixed(2)}) scale(${p.scale.toFixed(5)},${(-p.scale).toFixed(5)})"${opacity ? ` opacity="${opacity}"` : ''}><path d="${p.g.d}"/></g>`
).join('\n  ')

const allPaths = layer(0)

const ringSvg = DECO === 'ring' ? `
  <g stroke="url(#ring)" stroke-width="2" fill="none">
    <circle cx="${cx}" cy="${G / 2}" r="25.5"/>
    <path d="M${cx} 3.5v6M${cx} 54.5v6M3.5 ${G / 2}h6M54.5 ${G / 2}h6"/>
  </g>` : ''

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${G} ${G}">
  <!-- 字母纹章 mark（Track A gen-monogram）：字体 ${fontDef.family} / 色族 ${familyFromAccent(accent)} / 字母 ${letters} / 咬合 ${OVERLAP}% / 错位 ${STAGGER} -->
  <defs>
    <linearGradient id="metal" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0" stop-color="${cLight}"/>
      <stop offset=".42" stop-color="${cMid}"/>
      <stop offset="1" stop-color="${cDark}"/>
    </linearGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${fam.ring[0]}"/>
      <stop offset="1" stop-color="${fam.ring[1]}"/>
    </linearGradient>
    <clipPath id="letters"><g>${allPaths}</g></clipPath>
  </defs>
  <rect width="${G}" height="${G}" rx="12" fill="${bg}"/>
  <rect x="2.5" y="2.5" width="${G - 5}" height="${G - 5}" rx="10" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="1"/>${ringSvg}
  <g fill="${cDeep}">${layer(1.4)}</g>
  <g fill="#ffffff" opacity=".55">${layer(-0.9)}</g>
  <g fill="url(#metal)">${layer(0)}</g>
  <g fill="#ffffff" opacity=".05" clip-path="url(#letters)"><rect x="0" y="0" width="${G}" height="${(G * 0.42).toFixed(1)}"/></g>
</svg>
`

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, svg)
console.log(`✓ mark.svg 写入 ${OUT}`)
console.log(`  字母=${letters} 字体=${fontDef.family} 色族=${familyFromAccent(accent)} 装饰=${DECO} 咬合=${OVERLAP}% 错位=${STAGGER} 字号=${size.toFixed(1)} 大写高=${(comp.bbox.maxY - comp.bbox.minY).toFixed(1)}/64 总宽=${(comp.bbox.maxX - comp.bbox.minX).toFixed(1)}/64`)
