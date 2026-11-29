import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'
import { visit } from 'unist-util-visit'
import { SITE_URL, SITE_KIND, TWIN_SITE_URL, TWIN_SITE_NAME } from './site-config'

// Widen the literal from site-config so both guide/wiki branches type-check.
const SITE_KIND_VALUE: string = SITE_KIND

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ── MDX 攻略读取管线（服务端构建时解析，SSG 兼容，零运行时成本）──

export interface PostFrontmatter {
  title: string
  /** Short label for the left sidebar; falls back to a shortened title. */
  navTitle?: string
  mainKeyword?: string
  description?: string
  lastUpdated?: string
  date?: string
  /** 草稿：true 则不进构建（列表/sitemap/导航统一排除），上线前改 false 或删除本行 */
  draft?: boolean
  related?: string[]
  /** 兑换码（codes 特型页：CodesBlock 自动 Active/Expired 分区；用 node scripts/sync-codes.mjs 批量同步） */
  codes?: CodeEntry[]
  /** 游戏版本（这篇基于哪个版本写；版本一换就知道哪些页要重看，refresh-audit 可据此排序） */
  gameVersion?: string
  [key: string]: unknown
}

export interface TocItem {
  id: string
  label: string
  level: number
}

/** 兑换码条目（codes 特型字段；Active/Expired 自动分区渲染） */
export interface CodeEntry {
  code: string
  reward?: string
  status: 'active' | 'expired'
  expiryDate?: string
  source?: string
}

export interface FaqItem {
  question: string
  answer: string
}

export interface Post {
  slug: string
  topic: string
  frontmatter: PostFrontmatter
  html: string
  toc: TocItem[]
  faq: FaqItem[]
}

const CONTENT_DIR = path.join(process.cwd(), 'content')

/** 列出某游戏的全部攻略（slug 列表，按文件名排序；draft:true 草稿恒排除） */
export function listPosts(topic: string): string[] {
  const dir = path.join(CONTENT_DIR, topic, 'posts')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .map((f) => f.replace(/\.(mdx|md)$/, ''))
    .filter((slug) => {
      const p = getPost(topic, slug)
      return p !== null && p.frontmatter.draft !== true
    })
    .sort()
}

/** 把自动 Bento 插到尾段（FAQ/Sources/Companion/Related）之前，避免落到页面最底部。 */
function injectBeforeTailSections(content: string, block: string): string {
  const tail = /(^|\n)##\s+(FAQ|Frequently Asked Questions|Sources?|Companion|Related)\b/i
  const match = tail.exec(content)
  if (match) return `${content.slice(0, match.index)}\n${block}\n${content.slice(match.index)}`
  return `${content}\n\n${block}`
}

/** 正文首个 H1 由页面头部统一渲染，Markdown 里的 H1 只保留给写作规范校验。 */
function rehypeStripH1() {
  return (tree: any) => {
    if (Array.isArray(tree?.children)) {
      tree.children = tree.children.filter(
        (node: any) => !(node?.type === 'element' && node?.tagName === 'h1')
      )
    }
  }
}

/** 读取并解析一篇攻略（frontmatter + HTML + TOC） */
export function getPost(topic: string, slug: string): Post | null {
  const file = path.join(CONTENT_DIR, topic, 'posts', `${slug}.mdx`)
  const fileMd = path.join(CONTENT_DIR, topic, 'posts', `${slug}.md`)
  const target = fs.existsSync(file) ? file : fs.existsSync(fileMd) ? fileMd : null
  if (!target) return null

  const raw = fs.readFileSync(target, 'utf-8')
  const { data, content } = matter(raw)

  // V2.1：文末 Bento 兜底。老文章没有手写 [!next] 时，用 frontmatter related
  // 自动补 2~4 条；手写 [!next] 仍然优先。这样作者只要维护 related，就不会漏掉文末进阶路线。
  const related = Array.isArray(data.related)
    ? (data.related as unknown[]).filter((s): s is string => typeof s === 'string' && s !== slug)
    : []
  const hasNextBlock = /(^|\n)\s*>\s*\[!next\]/i.test(content)
  const relatedWithMeta = related
    .map((s) => {
      const meta = getPostMeta(topic, s)
      return meta ? { slug: s, meta } : null
    })
    .filter((x): x is { slug: string; meta: { title: string; description: string; img?: string } } => x !== null)
    .slice(0, 4)
  const autoNextBlock =
    !hasNextBlock && relatedWithMeta.length >= 2
      ? `> [!next] ${SITE_KIND_VALUE === 'wiki' ? 'Explore Related Database Pages' : 'Continue Your Run'}\n${relatedWithMeta
          .map(({ slug: s, meta }) => {
            const title = meta.title.replace(/\|/g, '/').replace(/\n/g, ' ').trim()
            const desc = meta.description.replace(/\|/g, '/').replace(/\n/g, ' ').trim().slice(0, 160)
            return `> - ${s} | ${title} | ${desc}`
          })
          .join('\n')}`
      : ''
  const renderContent = autoNextBlock ? injectBeforeTailSections(content, autoNextBlock) : content

  // 提取 H2/H3 生成 TOC，并给标题加锚点 id
  const toc: TocItem[] = []
  const processor: any = unified()
  processor.use(remarkParse)
  processor.use(remarkGfm)
  processor.use(() => (tree: unknown) => {
      const seen = new Map<string, number>()
      visit(tree as never, 'heading', (node: any) => {
        if (node.depth < 2 || node.depth > 3) return
        const label = node.children.map((c: any) => c.value ?? '').join('').trim()
        if (!label) return
        // id 生成：保留 Unicode 字母/数字（含中文标题），清理非法字符，
        // 去首尾横杠；空 id（纯符号标题等）用 index 兜底，避免 href="#" 无法定位
        const baseId = label
          .toLowerCase()
          .trim()
          .replace(/[^\p{L}\p{N}\s-]/gu, '')
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-+|-+$/g, '')
        let id = baseId || `section-${toc.length + 1}`
        const dup = seen.get(id) ?? 0
        if (dup > 0) {
          id = `${id}-${dup + 1}`
        }
        seen.set(id, dup + 1)
        toc.push({ id, label, level: node.depth })
        // 关键：给标题加 id 锚点（否则 TOC 跳转找不到目标）
        node.data = { ...(node.data ?? {}), hProperties: { ...((node.data as any)?.hProperties ?? {}), id } }
      })
    })
    .use(remarkRehype)
    .use(rehypeStripH1)
    .use(() => rehypeCallout(topic))
    .use(rehypeLinkEnhancer)
    .use(rehypeImageFigure)
    .use(rehypeTableWrap)
    .use(rehypeStringify)

  const result = processor.processSync(renderContent)
  const html = String(result)

  return {
    slug,
    topic,
    frontmatter: data as PostFrontmatter,
    html,
    toc,
    faq: extractFaq(content),
  }
}

// ── FAQ 问答提取（markdown 原文阶段，产出结构化问答对）──
// FAQ 区 = 标题匹配词 "faq" 或 "frequently asked"（如 "## FAQ"、"## Frequently Asked Questions"）。
// 区边界 = 下一个 depth <= 区标题 depth 的标题（同级或更高级）或 EOF；区内的 H3/H2 子标题视为问题。
// 区内问题两种句式：
//   1) 加粗句式：段落以 "**" 开头且含闭合 "**"（如 "**Is ReStory on Switch?** No — ..."）；
//      question = 首对 ** 之间的文本，answer = ** 之后剩余文本 + 后续非问题段。
//   2) 子标题句式：区内的 H3/H2 子标题本身即问题，其下段落为答案。
// 仅保留 answer 非空的问答对（answer trim 后为空则丢弃）。
const faqSectionRe = /^#{2,3}\s+(.*\bfaq\b.*|.*frequently asked.*)$/i
const faqHeadingRe = /^(#{1,3})\s+(.+)$/

// 清理 markdown 行内语法（加粗/斜体/链接/行内代码），返回纯文本
function cleanInline(text: string): string {
  const BK = String.fromCharCode(96) // 反引号
  return text
    .replace(/\*\*([^*]+?)\*\*/g, '$1') // **bold**
    .replace(/\*([^*]+?)\*/g, '$1') // *italic*
    .replace(/\[([^\[\]]+)\]\([^)]*\)/g, '$1') // [link](url) -> link
    .replace(new RegExp(BK + '([^' + BK + ']+?)' + BK, 'g'), '$1') // `code`
    .trim()
}

function extractFaq(content: string): FaqItem[] {
  const lines = content.split(String.fromCharCode(10))
  const results: FaqItem[] = []
  let i = 0
  while (i < lines.length) {
    const secHead = lines[i].match(faqSectionRe)
    if (!secHead) {
      i++
      continue
    }
    // 区标题深度：H2 或 H3
    const secDepth = (secHead[0].match(/^#{1,3}/) || ['##'])[0].length
    // 区边界：下一个 depth <= secDepth 的标题（不含本行），或 EOF
    let j = i + 1
    while (j < lines.length) {
      const hm = lines[j].match(/^(#{1,3})\s+\S/)
      if (hm && hm[1].length <= secDepth) break
      j++
    }
    // 收集区内容行（不含 FAQ 区标题本身）
    const seg = lines.slice(i + 1, j).filter((l) => l.trim() !== '')

    let curQ: { question: string; answerBuf: string[] } | null = null
    const pushCur = () => {
      if (!curQ) return
      const answer = curQ.answerBuf.join(' ').trim()
      if (answer) {
        results.push({ question: cleanInline(curQ.question), answer })
      }
      curQ = null
    }
    for (const raw of seg) {
      const line = raw.trim()
      // 子标题（H3/H2）→ 新问题
      const head = line.match(faqHeadingRe)
      if (head) {
        pushCur()
        curQ = { question: head[2], answerBuf: [] }
        continue
      }
      // 加粗句式（以 ** 开头且含闭合 **）
      const bold = line.match(/^\*\*(.+?)\*\*?([\s\S]*)$/)
      if (bold && bold[1].trim()) {
        pushCur()
        curQ = { question: bold[1], answerBuf: bold[2] && bold[2].trim() ? [bold[2]] : [] }
        continue
      }
      // 其余为当前问题的答案续行
      if (curQ) curQ.answerBuf.push(line)
    }
    pushCur()
    i = j
  }
  return results
}
/** 是否某游戏存在任何攻略 */
export function hasPosts(topic: string): boolean {
  return listPosts(topic).length > 0
}

function getPostMeta(topic: string, slug: string): { title: string; description: string; img?: string; readingTime?: number } | null {
  const file = path.join(CONTENT_DIR, topic, 'posts', `${slug}.mdx`)
  const fileMd = path.join(CONTENT_DIR, topic, 'posts', `${slug}.md`)
  const target = fs.existsSync(file) ? file : fs.existsSync(fileMd) ? fileMd : null
  if (!target) return null
  try {
    const raw = fs.readFileSync(target, 'utf-8')
    const { data, content } = matter(raw)
    const wordCount = (content || '').trim().split(/\s+/).filter(Boolean).length
    const readingTime = Math.max(2, Math.round(wordCount / 200))
    return {
      title: (data.title as string) || slug.replace(/-/g, ' '),
      description: (data.description as string) || '',
      img: (data.img as string) || undefined,
      readingTime,
    }
  } catch {
    return null
  }
}

function extractNodeText(nodes: any[]): string {
  if (!nodes || !nodes.length) return ''
  let text = ''
  for (const n of nodes) {
    if (n.type === 'text') text += n.value
    else if (n.children) text += extractNodeText(n.children)
  }
  return text.trim()
}

/** 找到子树里的第一个链接节点（用于 [!next] / [!twin] 读取作者写的 Markdown 链接）。 */
function findFirstLink(node: any): any | null {
  if (!node) return null
  if (node.type === 'element' && node.tagName === 'a') return node
  for (const child of node.children ?? []) {
    const found = findFirstLink(child)
    if (found) return found
  }
  return null
}

// ── MDX 视觉组件插件 ──
// callout 语法（Obsidian 风格）：> [!tip] 标题 \n > 内容（内容支持 markdown）
// 攻略站专属特型：
//   > [!guide] <slug>  → 独立精美攻略大卡片（含封面图、徽章、导读、行动按钮）
//   > [!next] <title>  → 阶段通关双列 Bento 卡片网格
//   > [!twin] <title>  → 双子数据站联动面板
function rehypeCallout(topic: string) {
  return (tree: any) => {
    function walk(node: any, parent: any) {
      if (node.type === 'element' && node.tagName === 'blockquote') {
        const firstP = node.children?.find((c: any) => c.tagName === 'p')
        const textNode = firstP?.children?.find((c: any) => c.type === 'text')
        const m = textNode ? String(textNode.value).match(/^\[!(tip|warning|critical|note|guide|next|twin)\](?:[ \t]*([^\n]*))?/i) : null
        if (m) {
          const type = m[1].toLowerCase()
          const titleRaw = (m[2] ?? '').trim()
          const raw = String(textNode.value)
          const nl = raw.indexOf('\n')
          const consume = nl >= 0 ? nl + 1 : raw.length
          textNode.value = raw.slice(consume).replace(/^\n/, '')
          const body = node.children.filter((c: any) => !(c.type === 'text' && /^\s*$/.test(c.value)))
          const customDesc = extractNodeText(body)

          // 1. 独立精美攻略推荐大卡片：> [!guide] <slug>
          if (type === 'guide') {
            const targetSlug = titleRaw.split('|')[0].trim()
            const meta = getPostMeta(topic, targetSlug)
            const cardTitle = meta?.title || targetSlug.replace(/-/g, ' ')
            const cardDesc = customDesc || meta?.description || ''
            const cardImg = meta?.img || '/images/site/og-default.webp'
            const cardReadingTime = meta?.readingTime || 4

            node.tagName = 'div'
            node.properties = {
              className: ['guide-card-wrapper'],
            }
            node.children = [
              {
                type: 'element',
                tagName: 'a',
                properties: {
                  href: `/guides/${targetSlug}`,
                  className: ['guide-card-embed'],
                  'data-link-type': 'internal-card',
                },
                children: [
                  // Top Hero Media Thumbnail
                  {
                    type: 'element',
                    tagName: 'div',
                    properties: { className: ['guide-card-media'] },
                    children: [
                      {
                        type: 'element',
                        tagName: 'img',
                        properties: {
                          src: cardImg,
                          alt: cardTitle,
                          loading: 'lazy',
                          className: ['guide-card-img']
                        },
                        children: []
                      },
                      {
                        type: 'element',
                        tagName: 'div',
                        properties: { className: ['guide-card-scrim'] },
                        children: []
                      },
                      {
                        type: 'element',
                        tagName: 'div',
                        properties: { className: ['guide-card-pill'] },
                        children: [
                          {
                            type: 'element',
                            tagName: 'svg',
                            properties: {
                              width: '12',
                              height: '12',
                              viewBox: '0 0 24 24',
                              fill: 'none',
                              stroke: 'currentColor',
                              strokeWidth: '2.2',
                              strokeLinecap: 'round',
                              strokeLinejoin: 'round',
                              className: ['guide-card-pill-icon']
                            },
                            children: [
                              {
                                type: 'element',
                                tagName: 'circle',
                                properties: { cx: '12', cy: '12', r: '10' },
                                children: []
                              },
                              {
                                type: 'element',
                                tagName: 'polyline',
                                properties: { points: '12 6 12 12 16 14' },
                                children: []
                              }
                            ]
                          },
                          {
                            type: 'element',
                            tagName: 'span',
                            properties: { className: ['guide-card-pill-read'] },
                            children: [{ type: 'text', value: `${cardReadingTime} min read` }]
                          }
                        ]
                      }
                    ]
                  },
                  // Content Body
                  {
                    type: 'element',
                    tagName: 'div',
                    properties: { className: ['guide-card-body'] },
                    children: [
                      {
                        type: 'element',
                        tagName: 'div',
                        properties: { className: ['guide-card-info'] },
                        children: [
                          {
                            type: 'element',
                            tagName: 'div',
                            properties: { className: ['guide-card-title'] },
                            children: [{ type: 'text', value: cardTitle }]
                          },
                          {
                            type: 'element',
                            tagName: 'p',
                            properties: { className: ['guide-card-desc'] },
                            children: [{ type: 'text', value: cardDesc }]
                          }
                        ]
                      },
                      {
                        type: 'element',
                        tagName: 'div',
                        properties: { className: ['guide-card-cta'] },
                        children: [
                          {
                            type: 'element',
                            tagName: 'span',
                            properties: { className: ['guide-card-cta-text'] },
                            children: [{ type: 'text', value: 'Read Full Guide' }]
                          },
                          {
                            type: 'element',
                            tagName: 'div',
                            properties: { className: ['guide-card-cta-circle'] },
                            children: [{ type: 'text', value: '↗' }]
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
            return
          }

          // 2. 阶段通关 Bento：> [!next] <Section Title>
          if (type === 'next') {
            const liNodes: any[] = []
            function findLi(n: any) {
              if (n.type === 'element' && n.tagName === 'li') liNodes.push(n)
              else if (n.children) n.children.forEach(findLi)
            }
            body.forEach(findLi)

            const seen = new Set<string>()
            const cards = liNodes
              .map((li: any) => {
                const text = extractNodeText([li])
                const firstLink = findFirstLink(li)
                const href = String(firstLink?.properties?.href ?? '')
                const hrefMatch = href.match(/\/guides\/([^/?#]+)/)
                let targetSlug = ''
                let customTitle = ''
                let customDescItem = ''

                if (hrefMatch) {
                  // 文档写法：> - **[Title](/guides/slug)**: description
                  targetSlug = decodeURIComponent(hrefMatch[1])
                  customTitle = extractNodeText(firstLink.children)
                  customDescItem = text
                    .replace(customTitle, '')
                    .replace(/^[\s:–—-]+/, '')
                    .trim()
                } else {
                  // 兼容旧写法：> - slug | Title | Description
                  const parts = text.split('|').map((s: string) => s.trim())
                  targetSlug = parts[0].replace(/^[-*]\s*/, '').trim()
                  customTitle = parts[1] ?? ''
                  customDescItem = parts[2] ?? ''
                }

                const meta = targetSlug ? getPostMeta(topic, targetSlug) : null
                if (!meta || seen.has(targetSlug)) return null
                seen.add(targetSlug)

                const cardTitle = customTitle || meta.title || targetSlug.replace(/-/g, ' ')
                const cardDesc = customDescItem || meta.description || ''

                return {
                  type: 'element',
                  tagName: 'a',
                  properties: {
                    href: `/guides/${targetSlug}`,
                    className: ['guide-bento-card'],
                    'data-link-type': 'internal-card',
                  },
                  children: [
                    {
                      type: 'element',
                      tagName: 'span',
                      properties: { className: ['guide-bento-tag'] },
                      children: [{ type: 'text', value: 'NEXT OBJECTIVE' }]
                    },
                    {
                      type: 'element',
                      tagName: 'div',
                      properties: { className: ['guide-bento-title'] },
                      children: [{ type: 'text', value: cardTitle }]
                    },
                    {
                      type: 'element',
                      tagName: 'p',
                      properties: { className: ['guide-bento-desc'] },
                      children: [{ type: 'text', value: cardDesc }]
                    },
                    {
                      type: 'element',
                      tagName: 'div',
                      properties: { className: ['guide-bento-cta'] },
                      children: [
                        { type: 'element', tagName: 'span', properties: {}, children: [{ type: 'text', value: 'Read Progression Route' }] },
                        { type: 'element', tagName: 'span', properties: {}, children: [{ type: 'text', value: ' →' }] }
                      ]
                    }
                  ]
                }
              })
              .filter(Boolean)

            // 所有条目都无效时，退回普通 callout，至少不把 [!next] 源码漏到页面上。
            if (cards.length === 0) {
              node.tagName = 'div'
              node.properties = { className: ['callout', 'callout-note'] }
              node.children = [
                ...(titleRaw ? [{ type: 'element', tagName: 'div', properties: { className: ['callout-title'] }, children: [{ type: 'text', value: titleRaw }] }] : []),
                { type: 'element', tagName: 'div', properties: { className: ['callout-body'] }, children: body },
              ]
              return
            }

            node.tagName = 'div'
            node.properties = { className: ['guide-next-bento-container'] }
            node.children = [
              ...(titleRaw ? [
                {
                  type: 'element',
                  tagName: 'div',
                  properties: { className: ['guide-bento-header'] },
                  children: [
                    { type: 'element', tagName: 'span', properties: { className: ['guide-bento-header-tag'] }, children: [{ type: 'text', value: 'PROGRESSION PATHWAYS' }] },
                    { type: 'element', tagName: 'h3', properties: { className: ['guide-bento-header-title'] }, children: [{ type: 'text', value: titleRaw }] }
                  ]
                }
              ] : []),
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['guide-bento-grid'] },
                children: cards
              }
            ]
            return
          }

          // 3. 双子站直通舱：> [!twin] <Title>
          // 优先读正文里的 Markdown 链接，其次读 site-config 的 TWIN_SITE_URL；
          // 不再把 href 硬编码成 '#'，否则面板永远跳不出去。
          if (type === 'twin') {
            const twinLink = findFirstLink(node)
            const twinHref = String(twinLink?.properties?.href ?? '')
            const twinUrl = twinHref && twinHref !== '#' ? twinHref : TWIN_SITE_URL
            const hasTwin = /^https?:\/\//i.test(twinUrl)
            const twinName = TWIN_SITE_NAME || 'Companion Site'
            const twinLinkText = twinLink ? extractNodeText(twinLink.children) : ''
            const twinDesc = customDesc
              .replace(twinLinkText, '')
              .replace(/^[\s:–—-]+/, '')
              .trim() || `Open ${twinName} for the other half of this game's coverage.`

            node.tagName = 'div'
            node.properties = { className: ['twin-wiki-portal'] }
            node.children = [
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['twin-wiki-badge-row'] },
                children: [
                  {
                    type: 'element',
                    tagName: 'span',
                    properties: { className: ['twin-wiki-badge'] },
                    children: [{ type: 'text', value: SITE_KIND_VALUE === 'wiki' ? 'COMPANION STRATEGY GUIDE' : 'COMPANION ENCYCLOPEDIA' }]
                  }
                ]
              },
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['twin-wiki-title'] },
                children: [{ type: 'text', value: titleRaw || `Open ${twinName}` }]
              },
              {
                type: 'element',
                tagName: 'p',
                properties: { className: ['twin-wiki-desc'] },
                children: [{ type: 'text', value: twinDesc }]
              },
              ...(hasTwin ? [{
                type: 'element',
                tagName: 'a',
                properties: {
                  href: twinUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: ['twin-wiki-cta-btn'],
                  'data-link-type': 'twin-wiki'
                },
                children: [
                  { type: 'element', tagName: 'span', properties: {}, children: [{ type: 'text', value: `Open ${twinName}` }] },
                  { type: 'element', tagName: 'span', properties: { className: ['ext-arrow'] }, children: [{ type: 'text', value: ' ↗' }] }
                ]
              }] : [])
            ]
            return
          }

          // 默认 callout
          node.tagName = 'div'
          node.properties = { className: ['callout', `callout-${type}`] }
          node.children = [
            ...(titleRaw ? [{ type: 'element', tagName: 'div', properties: { className: ['callout-title'] }, children: [{ type: 'text', value: titleRaw }] }] : []),
            { type: 'element', tagName: 'div', properties: { className: ['callout-body'] }, children: body },
          ]
        }
        return
      }
      if (node.children) for (const c of node.children) walk(c, node)
    }
    walk(tree, null)
    return tree
  }
}

// ── 超链接强化与分流插件 ──
// 站内 /guides/ 链接 → 行内行动胶囊；外部链接 → 灰色权威引文标。
// 标题和表格里的链接保持原样，避免破坏排版。
function rehypeLinkEnhancer() {
  return (tree: any) => {
    function walk(node: any, parent: any) {
      if (node.type === 'element' && node.tagName === 'a') {
        const href = String(node.properties?.href ?? '')
        if (node.properties?.['data-link-type']) return

        const parentTag = String(parent?.tagName ?? '')
        const inProse = !['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th'].includes(parentTag)
        const isGuideLink =
          href.startsWith('/guides/') ||
          (SITE_URL && !SITE_URL.includes('PLACEHOLDER') && href.startsWith(`${SITE_URL}/guides/`))

        if (isGuideLink && inProse) {
          const existingClass = Array.isArray(node.properties?.className)
            ? node.properties.className
            : node.properties?.className ? [node.properties.className] : []
          node.properties.className = [...existingClass.filter((c: string) => c !== 'guide-action-capsule'), 'guide-action-capsule']
          node.properties['data-link-type'] = 'internal-capsule'
          const label = extractNodeText(node.children)
          if (!/[→↗]\s*$/.test(label)) {
            node.children.push({
              type: 'element',
              tagName: 'span',
              properties: { className: ['capsule-arrow'] },
              children: [{ type: 'text', value: '→' }]
            })
          }
          return
        }

        if (href.startsWith('http://') || href.startsWith('https://')) {
          const isInternal = href.includes('localhost') || (SITE_URL && !SITE_URL.includes('PLACEHOLDER') && href.startsWith(SITE_URL))
          if (!isInternal) {
            const existingClass = Array.isArray(node.properties?.className)
              ? node.properties.className
              : node.properties?.className ? [node.properties.className] : []
            node.properties.className = [...existingClass, 'external-citation-chip']
            node.properties['data-link-type'] = 'external-citation'
            node.properties.target = '_blank'
            node.properties.rel = 'noopener noreferrer nofollow'
            node.children.push({
              type: 'element',
              tagName: 'span',
              properties: { className: ['ext-arrow'] },
              children: [{ type: 'text', value: ' ↗' }]
            })
          }
        }
      }
      if (node.children) for (const c of node.children) walk(c, node)
    }
    walk(tree, null)
    return tree
  }
}

// 图片：hast 阶段包 figure（单行大图）；alt 含 #wrap → 文本环绕小图；组件内卡片图片（guide-card-img）直显不包 figure
function rehypeImageFigure() {
  return (tree: any) => {
    function walk(node: any, parent: any) {
      if (node.type === 'element' && node.tagName === 'img') {
        const className = Array.isArray(node.properties?.className)
          ? node.properties.className.join(' ')
          : String(node.properties?.className ?? '')
        if (className.includes('guide-card-img')) {
          return
        }
        const altRaw = String(node.properties?.alt ?? '')
        const wrap = altRaw.includes('#wrap')
        const alt = altRaw.replace('#wrap', '').trim()
        node.properties = { ...(node.properties ?? {}), alt }
        const fig = {
          type: 'element',
          tagName: 'figure',
          properties: { className: [wrap ? 'figure-wrap' : 'figure-block'] },
          children: [
            node,
            ...(alt ? [{ type: 'element', tagName: 'figcaption', properties: {}, children: [{ type: 'text', value: alt }] }] : []),
          ],
        }
        if (parent) {
          const i = parent.children.indexOf(node)
          parent.children[i] = fig
        }
        return
      }
      if (node.children) for (const c of node.children) walk(c, node)
    }
    walk(tree, null)
    return tree
  }
}

// 表格：hast 阶段包 div.table-wrapper（移动端横向滚动，防破版）
function rehypeTableWrap() {
  return (tree: any) => {
    function walk(node: any, parent: any) {
      if (node.type === 'element' && node.tagName === 'table') {
        const wrap = {
          type: 'element',
          tagName: 'div',
          properties: { className: ['table-wrapper'] },
          children: [node],
        }
        if (parent) {
          const i = parent.children.indexOf(node)
          parent.children[i] = wrap
        }
        return
      }
      if (node.children) for (const c of node.children) walk(c, node)
    }
    walk(tree, null)
    return tree
  }
}
