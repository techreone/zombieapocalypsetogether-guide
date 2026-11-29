// 工具页注册表：app/calculators/* 的清单（驱动 /calculators 索引 + sitemap）。
// 加新工具：复制 app/calculators/sample-tool/ 改名 → 在此表加一行 published:true。
// published:false 的工具不进索引与 sitemap（草稿语义，与文章 draft:true 同族）。

import fs from 'node:fs'
import path from 'node:path'
import { GAME_SLUG } from './site-config'

export interface ToolEntry {
  slug: string
  title: string
  blurb: string
  kw: string
  published: boolean
}

export function getTools(): ToolEntry[] {
  const p = path.join(process.cwd(), 'data', GAME_SLUG, 'tools.json')
  try {
    if (!fs.existsSync(p)) return []
    const raw = JSON.parse(fs.readFileSync(p, 'utf-8'))
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

export function getPublishedTools(): ToolEntry[] {
  return getTools().filter((t) => t && t.published === true && typeof t.slug === 'string')
}

export function isToolPublished(slug: string): boolean {
  return getPublishedTools().some((t) => t.slug === slug)
}
