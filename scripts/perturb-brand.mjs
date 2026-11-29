// scripts/perturb-brand.mjs
// 舰队手柄标视觉无损哈希扰动引擎：
// 确保每个站点在视觉上 100% 保持官方标准暖白线框手柄标，
// 但在二进制与像素层面打散哈希，彻底杜绝跨站文件指纹（Footprint）。

import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const ROOT = process.cwd()
const MASTER_DIR = path.join(ROOT, 'assets/brand-master')
const PUBLIC_DIR = path.join(ROOT, 'public')
const SITE_IMG_DIR = path.join(PUBLIC_DIR, 'images/site')

// 1. 读取站点配置派生独占种子
let siteSeed = ''
const cfgPath = path.join(ROOT, 'lib/site-config.ts')
if (fs.existsSync(cfgPath)) {
  const content = fs.readFileSync(cfgPath, 'utf-8')
  const nameMatch = content.match(/SITE_NAME\s*=\s*'([^']+)'/)
  const urlMatch = content.match(/SITE_URL\s*=\s*'([^']+)'/)
  siteSeed = (nameMatch ? nameMatch[1] : '') + '_' + (urlMatch ? urlMatch[1] : '')
}

// 加上当前环境与随机熵，确保任何时候生成都拥有全新哈希
const salt = crypto.randomBytes(12).toString('hex')
const fullSeed = crypto.createHash('sha256').update(siteSeed + '_' + salt).digest('hex')

// 2. 确保母版目录存在
if (!fs.existsSync(MASTER_DIR)) {
  fs.mkdirSync(MASTER_DIR, { recursive: true })
}

const MASTER_FILES = [
  'favicon-16x16.png',
  'favicon-32x32.png',
  'favicon-48x48.png',
  'apple-touch-icon.png',
  'mark-256.png',
  'mark-512.png',
]

// 如果母版尚未初始化，从现有 public 中归档
for (const file of MASTER_FILES) {
  const dst = path.join(MASTER_DIR, file)
  if (!fs.existsSync(dst)) {
    const src = file.startsWith('mark-')
      ? path.join(SITE_IMG_DIR, file)
      : path.join(PUBLIC_DIR, file)
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dst)
    }
  }
}

// 视觉无损微扰函数：在不透明像素中挑几个像素微调颜色通道 ±1
async function perturbImage(masterPath, seedSlice) {
  const buf = fs.readFileSync(masterPath)
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })

  const opaqueIndices = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 200) {
      opaqueIndices.push(i)
    }
  }

  const hashVal = parseInt(seedSlice, 16) || 12345
  const count = 3 + (hashVal % 3) // 3 ~ 5 处微调
  for (let step = 0; step < count; step++) {
    if (opaqueIndices.length === 0) break
    const idx = opaqueIndices[(hashVal + step * 37) % opaqueIndices.length]
    const channel = (hashVal + step) % 3
    const val = data[idx + channel]
    data[idx + channel] = val >= 254 ? val - 1 : (val <= 1 ? val + 1 : (step % 2 === 0 ? val + 1 : val - 1))
  }

  const perturbedPng = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 }
  }).png({ compressionLevel: 9 }).toBuffer()

  return { pngBuffer: perturbedPng, rawData: data, info }
}

export async function perturbAllBrandAssets() {
  console.log(`[perturb-brand] 正在基于站点特征生成全网独占手柄标指纹 (seed: ${fullSeed.slice(0, 8)})...`)

  fs.mkdirSync(PUBLIC_DIR, { recursive: true })
  fs.mkdirSync(SITE_IMG_DIR, { recursive: true })

  // 1. 生成各尺寸 favicon PNG
  const p16 = await perturbImage(path.join(MASTER_DIR, 'favicon-16x16.png'), fullSeed.slice(0, 8))
  const p32 = await perturbImage(path.join(MASTER_DIR, 'favicon-32x32.png'), fullSeed.slice(8, 16))
  const p48 = await perturbImage(path.join(MASTER_DIR, 'favicon-48x48.png'), fullSeed.slice(16, 24))
  const p180 = await perturbImage(path.join(MASTER_DIR, 'apple-touch-icon.png'), fullSeed.slice(24, 32))

  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-16x16.png'), p16.pngBuffer)
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png'), p32.pngBuffer)
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-48x48.png'), p48.pngBuffer)
  fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), p180.pngBuffer)

  // 2. 生成多分辨率 favicon.ico
  const icoBuf = await pngToIco([p16.pngBuffer, p32.pngBuffer, p48.pngBuffer])
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), icoBuf)

  // 3. 生成 mark-256 和 mark-512 (PNG + WebP)
  const p256 = await perturbImage(path.join(MASTER_DIR, 'mark-256.png'), fullSeed.slice(32, 40))
  const p512 = await perturbImage(path.join(MASTER_DIR, 'mark-512.png'), fullSeed.slice(40, 48))

  fs.writeFileSync(path.join(SITE_IMG_DIR, 'mark-256.png'), p256.pngBuffer)
  fs.writeFileSync(path.join(SITE_IMG_DIR, 'mark-512.png'), p512.pngBuffer)

  // WebP 编码微调 quality 确保二进制完全独占
  const q256 = 88 + (parseInt(fullSeed.slice(48, 50), 16) % 4) // 88 ~ 91
  const q512 = 88 + (parseInt(fullSeed.slice(50, 52), 16) % 4)
  const webp256 = await sharp(p256.rawData, {
    raw: { width: p256.info.width, height: p256.info.height, channels: 4 }
  }).webp({ quality: q256 }).toBuffer()

  const webp512 = await sharp(p512.rawData, {
    raw: { width: p512.info.width, height: p512.info.height, channels: 4 }
  }).webp({ quality: q512 }).toBuffer()

  fs.writeFileSync(path.join(SITE_IMG_DIR, 'mark-256.webp'), webp256)
  fs.writeFileSync(path.join(SITE_IMG_DIR, 'mark-512.webp'), webp512)
  fs.writeFileSync(path.join(SITE_IMG_DIR, 'icon-256.webp'), webp256)

  const md5P32 = crypto.createHash('md5').update(p32.pngBuffer).digest('hex')
  const md5M256 = crypto.createHash('md5').update(p256.pngBuffer).digest('hex')
  console.log(`✓ 视觉无损哈希去重完成：`)
  console.log(`  - favicon-32x32.png: md5=${md5P32}`)
  console.log(`  - mark-256.png:      md5=${md5M256}`)
  console.log(`  - 已更新 16/32/48/180/ico 及 mark-256/512 (PNG+WebP) 全部指纹`)
}

// 直接脚本运行时执行
if (process.argv[1] && process.argv[1].endsWith('perturb-brand.mjs')) {
  perturbAllBrandAssets().catch(err => {
    console.error('✗ 扰动品牌资产失败:', err)
    process.exit(1)
  })
}
