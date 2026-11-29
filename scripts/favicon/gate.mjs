// 确定性门禁：对一份 favicon 产物做量化验收，输出 PASS/FAIL + 原因清单。
// 这是「不过目自动化」的硬指标层；「好不好看」的风格审核见 docs/FAVICON-SPEC.md 的清单。
// 用法：node scripts/favicon/gate.mjs --dir /path/to/public
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const arg = (k) => {
  const i = process.argv.indexOf('--' + k)
  return i > 0 ? process.argv[i + 1] : null
}
const DIR = arg('dir')
if (!DIR) { console.error('需要 --dir'); process.exit(2) }
const reasons = []
const add = (ok, passMsg, failMsg) => { reasons.push(ok ? `✓ ${passMsg}` : `✗ ${failMsg}`); return ok }

// ── 0. 舰队标准标（去指纹独占哈希 + 视觉一致性双重门禁）─────────────────
// 手柄标视觉由底座出厂冻结：换色、重绘、AI 生成、字母徽章都算漂移。
// 同时，为消除全网跨站指纹，每个站点必须拥有独立的二进制哈希（禁止沿用出厂共有哈希）。
const STOCK_MASTER_MD5 = {
  'images/site/mark-256.png': 'd65131143dbe65f59b0efec1fc1d1793',
  'favicon-32x32.png': '3fc6989e84bba9af4c74e082c7ef4f50',
}

const MASTER_DIR = path.join(process.cwd(), 'assets/brand-master')
let fleetOk = true

for (const [rel, stockMd5] of Object.entries(STOCK_MASTER_MD5)) {
  const p = path.join(DIR, rel)
  if (!fs.existsSync(p)) {
    reasons.push(`✗ 缺舰队标准标 ${rel}`)
    fleetOk = false
    continue
  }
  const got = crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex')

  // 1. 跨站指纹拦截：如果仍为出厂固定 MD5，直接 FAIL 强制去重
  if (got === stockMd5) {
    reasons.push(`✗ ${rel} 仍为出厂共有指纹（md5: ${got}），未执行哈希去重！请运行 npm run gen:brand 领取独占哈希`)
    fleetOk = false
    continue
  }

  // 2. 视觉一致性拦截：对比 assets/brand-master 下的母版，最大像素偏差不得超过 2
  const masterFile = path.join(MASTER_DIR, path.basename(rel))
  if (fs.existsSync(masterFile)) {
    const siteImg = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const masterImg = await sharp(masterFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true })

    if (siteImg.info.width !== masterImg.info.width || siteImg.info.height !== masterImg.info.height) {
      reasons.push(`✗ ${rel} 尺寸与标准标不符 (${siteImg.info.width}x${siteImg.info.height})`)
      fleetOk = false
      continue
    }

    let maxDiff = 0
    let totalDiff = 0
    const len = siteImg.data.length
    for (let i = 0; i < len; i++) {
      const d = Math.abs(siteImg.data[i] - masterImg.data[i])
      if (d > maxDiff) maxDiff = d
      totalDiff += d
    }
    const avgDiff = totalDiff / len

    if (maxDiff > 2 || avgDiff > 0.05) {
      reasons.push(`✗ ${rel} 视觉偏离标准手柄标 (maxDiff=${maxDiff}, avgDiff=${avgDiff.toFixed(3)})，禁止重绘/改色`)
      fleetOk = false
      continue
    }
  }

  reasons.push(`✓ ${rel} 舰队标准手柄标（视觉一致性验证通过 + 独占哈希 ${got.slice(0, 8)}...）`)
}
if (fleetOk) reasons.push('✓ 舰队标准手柄标（暖白线框 + 独占指纹）验收通过')

// 位图路线（cutout-favicon.py 产出）：无 favicon.svg，矢量检查整段跳过
const NOSVG = process.argv.includes('--no-svg')

// fleet 手柄标路线：favicon.svg 必须不存在（存在即说明被自定义 mark 抢过）
if (NOSVG && fs.existsSync(path.join(DIR, 'favicon.svg'))) {
  console.log('✗ public/favicon.svg 存在：手柄标路线不允许 svg favicon，删掉后重跑')
  process.exit(1)
}

// ── 1. 产物齐全 ─────────────────────────────────────────────────────────
const need = NOSVG
  ? ['favicon-16x16.png', 'favicon-32x32.png', 'favicon-48x48.png', 'apple-touch-icon.png', 'favicon.ico']
  : ['favicon.svg', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png', 'favicon.ico']
let allExist = true
for (const f of need) {
  const ok = fs.existsSync(path.join(DIR, f))
  allExist = allExist && ok
  if (!ok) reasons.push(`✗ 缺产物 ${f}`)
}
if (allExist) reasons.push(NOSVG ? '✓ 五件位图产物齐全（16/32/48/180/ico）' : '✓ 五件产物齐全（svg/16/32/180/ico）')

// ── 2. SVG 环境无关性（位图路线跳过）──────────────────────────────────
let svg = null
if (!NOSVG) {
  svg = fs.readFileSync(path.join(DIR, 'favicon.svg'), 'utf-8')
  add(!/<text[\s>]/i.test(svg), 'SVG 无 <text>（不依赖渲染机字体）', 'SVG 含 <text>——换机器渲染会变样，必须转 path')
  add(!/href\s*=\s*"(?!#)/i.test(svg), 'SVG 无外部引用', 'SVG 含外部 href 引用')
  const elCount = (svg.match(/<(path|rect|circle|ellipse|polygon|line|g)\b/g) || []).length
  add(elCount <= 60, `元素数 ${elCount} ≤ 60`, `元素数 ${elCount} > 60，过于复杂难以在小尺寸存活`)
}

// ── 渲染与分析工具 ──────────────────────────────────────────────────────
// 全程 RGBA：alpha 掩膜定瓦片范围，瓦片内量化主色当背景（圆角外透明区不参与统计）
// 位图路线无 svg 可渲，栅格统计源改用 apple-touch-icon.png
const renderRGBA = NOSVG
  ? (px) => loadRGBA(path.join(DIR, 'apple-touch-icon.png'), px)
  : async (px) => {
      const { data, info } = await sharp(Buffer.from(svg), { density: (72 * px) / 64 }).resize(px, px).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      return { data, width: info.width, height: info.height }
    }
const loadRGBA = async (file, px) => {
  const { data, info } = await sharp(file).resize(px, px).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

function analyze(img) {
  const { data, width, height } = img
  const n = width * height
  let opaque = 0
  const counts = new Map()
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3] <= 128) continue
    opaque++
    const key = ((data[i * 4] >> 4) << 8) | ((data[i * 4 + 1] >> 4) << 4) | (data[i * 4 + 2] >> 4)
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  // 主色：量化后取众数的代表像素
  let bgKey = 0, best = -1
  for (const [k, c] of counts) if (c > best) { best = c; bgKey = k }
  const bg = [((bgKey >> 8) & 15) * 16 + 8, ((bgKey >> 4) & 15) * 16 + 8, (bgKey & 15) * 16 + 8]
  const fgMask = new Uint8Array(n)
  let fgCount = 0, fgSum = [0, 0, 0]
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3] <= 128) continue
    const dr = data[i * 4] - bg[0], dg = data[i * 4 + 1] - bg[1], db = data[i * 4 + 2] - bg[2]
    if (Math.sqrt(dr * dr + dg * dg + db * db) > 60) { fgMask[i] = 1; fgCount++; fgSum[0] += data[i * 4]; fgSum[1] += data[i * 4 + 1]; fgSum[2] += data[i * 4 + 2] }
  }
  const fgMean = fgCount ? fgSum.map(v => v / fgCount) : [0, 0, 0]
  return { opaque, bg, fgMask, fgCount, fgMean }
}

const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

// ── 3. 主体存在感 + 对比度（180px）────────────────────────────────────
const big = await renderRGBA(180)
const A = analyze(big)
const ratio = A.opaque ? A.fgCount / A.opaque : 0
add(ratio >= 0.04 && ratio <= 0.85, `主体像素占比 ${(ratio * 100).toFixed(1)}% 在合理区间`, `主体占比 ${(ratio * 100).toFixed(1)}% 异常（<4% 近乎空图，>85% 糊满）`)
if (A.fgCount > 0) {
  const fgLum = lum(...A.fgMean), bgLum = lum(...A.bg)
  const cr = (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05)
  add(cr >= 2.0, `主体/底色对比度 ${cr.toFixed(1)}:1 ≥ 2.0`, `对比度 ${cr.toFixed(1)}:1 < 2.0，16px 下会糊成一片`)
} else {
  reasons.push('✗ 未检出任何主体像素')
}

// ── 4. 16px 形状存活：直渲 16 vs 180 缩到 16 的剪影 IoU（矢量路线）──────
// 位图路线：16 是实心剪影变体、180 是线稿变体，二者本就不同形，IoU/一致性无意义；
// 改为直接验收 16px 成品的主体占比与对比度。
if (NOSVG) {
  const s16 = analyze(await loadRGBA(path.join(DIR, 'favicon-16x16.png'), 16))
  const r16 = s16.opaque ? s16.fgCount / s16.opaque : 0
  add(r16 >= 0.15 && r16 <= 0.98, `16px 实心剪影主体占比 ${(r16 * 100).toFixed(0)}% 合理`, `16px 主体占比 ${(r16 * 100).toFixed(0)}% 异常（近空/糊满）`)
  if (s16.fgCount > 0) {
    const fl = lum(...s16.fgMean), bl = lum(...s16.bg)
    const cr16 = (Math.max(fl, bl) + 0.05) / (Math.min(fl, bl) + 0.05)
    add(cr16 >= 2.0, `16px 对比度 ${cr16.toFixed(1)}:1 ≥ 2.0`, `16px 对比度 ${cr16.toFixed(1)}:1 < 2.0`)
  }
} else {
  const small = analyze(await renderRGBA(16))
  const down = analyze(await loadRGBA(path.join(DIR, 'apple-touch-icon.png'), 16))
  let inter = 0, uni = 0
  for (let i = 0; i < small.fgMask.length; i++) { if (small.fgMask[i] && down.fgMask[i]) inter++; if (small.fgMask[i] || down.fgMask[i]) uni++ }
  const iou = uni ? inter / uni : 0
  add(iou >= 0.5, `16px 剪影存活 IoU ${iou.toFixed(2)} ≥ 0.50`, `16px 剪影存活 IoU ${iou.toFixed(2)} < 0.50——小尺寸形状散架，必须简化图形`)
  let diff = 0, cnt = 0
  // 直渲 16 与缩放 16 的逐像素差（RGB 三通道）
  const raw16 = await renderRGBA(16)
  const rawDown = await loadRGBA(path.join(DIR, 'apple-touch-icon.png'), 16)
  for (let i = 0; i < raw16.width * raw16.height; i++) {
    if (raw16.data[i * 4 + 3] <= 128) continue
    for (let c = 0; c < 3; c++) diff += Math.abs(raw16.data[i * 4 + c] - rawDown.data[i * 4 + c])
    cnt++
  }
  diff = cnt ? diff / (cnt * 3) : 0
  add(diff <= 45, `直渲/缩放一致性 Δ${diff.toFixed(1)} ≤ 45`, `一致性 Δ${diff.toFixed(1)} > 45，svg 与 png 产物可能不同源`)
}

// ── 结论 ───────────────────────────────────────────────────────────────
const fail = reasons.filter(r => r.startsWith('✗'))
console.log(reasons.join('\n'))
if (fail.length) { console.log(`\nGATE FAIL（${fail.length} 项不过）`); process.exit(1) }
console.log('\nGATE PASS')
