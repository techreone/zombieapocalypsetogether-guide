// 单游戏攻略导航：左侧边栏 + /guides 索引页的分组数据源。
// 分组定义在 data/{GAME_SLUG}/nav.json（配置层，建站时按游戏攻略结构改）。
// 规则：分组内无存活文章（被删/改名）则整组不渲染；nav.json 缺失/损坏则返回空（侧边栏只剩品牌与搜索）。

import fs from 'node:fs'
import path from 'node:path'
import { GAME_SLUG } from './site-config'
import { getPost } from './posts'

export interface GuideNavItem {
  slug: string
  /** Full SEO title, kept for the tooltip and image alt text. */
  title: string
  /** Short sidebar label (5–6 words, no game-name prefix). */
  label: string
  img: string
  href: string
}

const GAME_NAME = GAME_SLUG.replace(/-/g, ' ')

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function toNavLabel(title: string, navTitle?: string): string {
  const explicit = typeof navTitle === 'string' ? navTitle.trim() : ''
  if (explicit) return explicit
  const withoutGame = title
    .replace(new RegExp(`\\b${escapeRegExp(GAME_NAME)}\\b`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:–—-]+/, '')
    .trim()
  const words = withoutGame.split(' ')
  if (words.length <= 6) return withoutGame || title
  const colon = withoutGame.indexOf(':')
  if (colon > 0) {
    const head = withoutGame.slice(0, colon).trim()
    if (head.split(' ').length <= 6) return head
  }
  return words.slice(0, 6).join(' ')
}

export interface GuideNavGroup {
  label: string
  items: GuideNavItem[]
}

interface NavJsonGroup {
  label: string
  slugs: string[]
}

export function getGuideNav(): GuideNavGroup[] {
  const navPath = path.join(process.cwd(), 'data', GAME_SLUG, 'nav.json')
  let groups: NavJsonGroup[] = []
  try {
    if (fs.existsSync(navPath)) {
      const raw = JSON.parse(fs.readFileSync(navPath, 'utf-8'))
      if (Array.isArray(raw)) groups = raw
    }
  } catch {
    groups = []
  }
  const out: GuideNavGroup[] = []
  for (const g of groups) {
    if (!g || typeof g.label !== 'string' || !Array.isArray(g.slugs)) continue
    const items: GuideNavItem[] = []
    for (const slug of g.slugs) {
      const p = getPost(GAME_SLUG, slug)
      if (!p || p.frontmatter.draft === true) continue
      const title = p.frontmatter.title ?? slug.replace(/-/g, ' ')
      items.push({
        slug,
        title,
        label: toNavLabel(title, p.frontmatter.navTitle),
        img: String(p.frontmatter.img ?? ''),
        href: `/guides/${slug}`,
      })
    }
    if (items.length > 0) out.push({ label: g.label, items })
  }
  return out
}
