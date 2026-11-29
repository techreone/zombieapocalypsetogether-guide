// 全尺寸产物：mark.svg → favicon.svg + 16/32/48/180 PNG + 多分辨率 ICO + 页内 icon-256.webp
// 用法：node scripts/favicon/gen-sizes.mjs --mark /path/mark.svg --out /path/to/public
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'
import path from 'node:path'

const arg = (k) => {
  const i = process.argv.indexOf('--' + k)
  return i > 0 ? process.argv[i + 1] : null
}
const MARK = arg('mark')
const OUT = arg('out')
if (!MARK || !OUT) { console.error('需要 --mark 与 --out'); process.exit(2) }
const svg = fs.readFileSync(MARK, 'utf-8')

fs.mkdirSync(path.join(OUT, 'images/site'), { recursive: true })
fs.writeFileSync(path.join(OUT, 'favicon.svg'), svg)

// 矢量栅格化：64 viewBox，density 按 72dpi 基准放大，保证边缘干净
const render = async (px) =>
  sharp(Buffer.from(svg), { density: (72 * px) / 64 }).resize(px, px).png().toBuffer()

const sizes = [16, 32, 48]
for (const s of sizes) fs.writeFileSync(path.join(OUT, `favicon-${s}x${s}.png`), await render(s))
fs.writeFileSync(path.join(OUT, 'apple-touch-icon.png'), await render(180))
fs.writeFileSync(path.join(OUT, 'images/site/icon-256.webp'),
  await sharp(Buffer.from(svg), { density: (72 * 256) / 64 }).resize(256, 256).webp({ quality: 88 }).toBuffer())

const icoBuf = await pngToIco([await render(16), await render(32), await render(48)])
fs.writeFileSync(path.join(OUT, 'favicon.ico'), icoBuf)

console.log('✓ favicon.svg / 16 / 32 / 48 / apple-touch-180 / favicon.ico / icon-256.webp →', OUT)
