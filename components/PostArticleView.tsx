'use client'

import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, Link2, List } from 'lucide-react'
import TopicSubHeader, { type TopicTab } from './TopicSubHeader'
import type { TocItem } from '../lib/posts'
import {
  SITE_URL,
  makeArticleJsonLd,
  makeBreadcrumbJsonLd,
  makeFaqJsonLd,
  makeVideoJsonLd,
  makeHowToJsonLd,
  type HowToJsonLdInput,
  type HowToStep,
} from '../lib/schema'
import { GAME_SLUG, SITE_NAME } from '../lib/site-config'
import AdsterraBanner from './AdsterraBanner'
import AdsterraHeaderAd from './AdsterraHeaderAd'
import AdsterraNative from './AdsterraNative'
import AdsterraSideAd from './AdsterraSideAd'
import CodesBlock from './CodesBlock'
import { ADS, ADSTERRA_INARTICLE_KEY } from '../lib/ads'
import type { CodeEntry } from '../lib/posts'


// ── PostArticleView：真实攻略渲染（视觉照搬雏形，内容动态化）──
// 保留：三栏布局 / sticky 居中侧栏 / 锐角卡片 / 色调字体 / Get Link / Follow Us
// 动态化：正文 contentHtml / TOC / Last Updated

interface PostArticleViewProps {
  topicId?: string
  topicName?: string
  title?: string
  description?: string
  /** 发布日期（frontmatter.date 原样，如 2026-08-12） */
  date?: string
  /** 展示图绝对 URL（frontmatter.img 已绝对化；无则省略 Article.image） */
  imageUrl?: string
  lastUpdated?: string
  contentHtml?: string
  toc?: TocItem[]
  tabs?: TopicTab[]
  mainKeyword?: string
  /** FAQ 问答对（服务端从 markdown 提取，生成正确 FAQPage；无则为空数组） */
  faq?: { question: string; answer: string }[]
  /** 当前页完整 URL（用于 canonical / OG / Breadcrumb 末项） */
  canonicalUrl?: string
  /** 正文真实视频嵌入检测结果（{ id } | null，父组件传入） */
  video?: { id: string } | null
  /** HowTo 教程步骤（转为 HowTo Schema） */
  howTo?: HowToJsonLdInput | HowToStep[]
  /** 兑换码（frontmatter codes，有则渲染 CodesBlock 分区） */
  codes?: CodeEntry[]
}

// ── GuideContent：正文容器独立 memo 化（浏览器翻译保护）──
// 实证：dangerouslySetInnerHTML 容器在父组件每次重渲染时都会被 React 重建全部子节点
// （滚动越界/Get Link/移动端 TOC 折叠等任意 setState 触发重渲染 → 正文 69 个节点全量销毁重建）。
// Chrome 翻译的实现正是把翻译文本包成替换文本节点（<font> 等）——正文节点被重建即翻译打回原文。
// memo 化后：contentHtml 不变则正文 fiber 不重渲染、DOM 零触碰，翻译在任意交互下存活。
// ── InArticleAds：正文穿插广告（按段落切分，服务端渲染防 CLS）──
// 当前实验策略：正文第 2 段后插 1 个 NativeBanner，每页只 1 个；详见 D:\Project\fleet-dash\AD-POLICY.md
// 保持 memo：contentHtml 不变则 DOM 零触碰（浏览器翻译保护，与原 GuideContent 一致）
const InArticleAds = memo(function InArticleAds({ contentHtml }: { contentHtml: string }) {
  const { parts, hasAds } = useMemo(() => {
    const BLOCK_START = /(?=<h[1-4]|<p|<ul|<ol|<table|<pre|<blockquote|<img|<div|<hr)/
    const blocks = contentHtml.split(BLOCK_START).filter((b) => b.trim().length > 0)
    const MAX_ADS = 1
    // 容器标签配对：blockquote/ul/ol/table/pre/figure/div/a 开闭标签
    // 切分后把「未闭合容器内的碎块」合并回上一块，保证 blockquote/callout/table/card 结构完整
    // （曾把 blockquote/callout 切碎成空壳 + 游离内容 → 渲染出怪异长条 + 广告插进容器，2026-08-13 实测）
    const NESTED_OPEN = /<(?:blockquote|ul|ol|table|pre|figure|div|a)\b/gi
    const NESTED_CLOSE = /<\/(?:blockquote|ul|ol|table|pre|figure|div|a)>/gi
    const count = (s: string, re: RegExp) => (s.match(re) ?? []).length

    // 1. 合并成完整顶层块：累积直到容器深度回到 0
    const merged: string[] = []
    let depth = 0
    let current = ''
    for (const b of blocks) {
      current += b
      depth += count(b, NESTED_OPEN) - count(b, NESTED_CLOSE)
      if (depth <= 0) {
        merged.push(current)
        current = ''
        depth = 0
      }
    }
    if (current.trim()) merged.push(current)

    // 2. 当前实验：第 2 段后插唯一 1 个 Native（标题 h1-h4 与纯图片/分隔线不计段）；FAQ 之后不再插
    let pCount = 0
    let lastAdP = 0
    let adsInserted = 0
    let inFaq = false
    // 第 1 个穿插点（第 6 段后，文章前 1/5）插 Native Banner，其余为 300x250。
    // Native CPM 远高于普通 banner（direct 实测 10+ 级），放最前 = 没读完的读者也能看到
    // （2026-09-27 提前；原为第 3 个 slot 偏中后）。回滚：把 index 改回 3。
    const NATIVE_SLOT_INDEX = 1
    const out: { html: string; adAfter: boolean; isNative: boolean }[] = []
    for (const b of merged) {
      if (!inFaq && /<h[1-4][^>]*id=["']faq/i.test(b)) inFaq = true
      const isHeading = /^<h[1-4]/.test(b)
      const isFigure = /^<(img|hr)/.test(b)
      if (!inFaq && !isHeading && !isFigure) pCount++
      const targetP = pCount >= 2 ? 1 : 0
      const adAfter = !inFaq && targetP > lastAdP && adsInserted < MAX_ADS
      if (adAfter) {
        lastAdP = targetP
        adsInserted++
      }
      out.push({ html: b, adAfter, isNative: adAfter && adsInserted === NATIVE_SLOT_INDEX })
    }
    return { parts: out, hasAds: adsInserted > 0 }
  }, [contentHtml])

  // 广告位未配置时直接渲染纯正文（不插空广告盒）
  const adsLive = ADS.inarticle || ADS.native
  if (!hasAds || !adsLive) {
    return (
      <div
        id="guide-content"
        className="guide-prose space-y-5 text-base text-[var(--grey-1)]"
        dangerouslySetInnerHTML={{ __html: contentHtml }}
      />
    )
  }

  return (
    <div id="guide-content" className="guide-prose space-y-5 text-base text-[var(--grey-1)]">
      {parts.map((part, i) => (
        <Fragment key={i}>
          <div dangerouslySetInnerHTML={{ __html: part.html }} />
          {part.adAfter &&
            (part.isNative && ADS.native ? (
              <AdsterraNative />
            ) : ADS.inarticle ? (
              <AdsterraBanner idKey={ADSTERRA_INARTICLE_KEY} width={300} height={250} />
            ) : null)}
        </Fragment>
      ))}
    </div>
  )
})

export default function PostArticleView({
  topicId = GAME_SLUG,
  topicName = SITE_NAME,
  title = '',
  description = '',
  date,
  imageUrl,
  lastUpdated,
  contentHtml = '',
  toc = [],
  tabs = [],
  mainKeyword,
  faq = [],
  canonicalUrl,
  video = null,
  howTo,
  codes = [],
}: PostArticleViewProps) {
  const [isCopied, setIsCopied] = useState(false)
  const [tocOpen, setTocOpen] = useState(false)

  const isClickScrollingRef = useRef(false)
  const clickLockTimerRef = useRef<NodeJS.Timeout | null>(null)
  const navContainerRef = useRef<HTMLElement | null>(null)
  // TOC 高亮不经过 React 状态：滚动时 setState → 整组件重渲染 →
  // dangerouslySetInnerHTML 正文被重建全部子节点 → 浏览器翻译打回原文。
  // 改用 ref + classList 命令式切换高亮，滚动路径零 React 重渲染。
  const activeTocRef = useRef('')

  // TOC 高亮唯一入口：ref + classList 命令式更新（零 setState），
  // 并保持原 useEffect#2 的"高亮项自动滚入侧栏视野"逻辑（合并于此）
  const applyActiveToc = (id: string) => {
    activeTocRef.current = id
    const nav = navContainerRef.current
    if (!nav) return
    nav.querySelectorAll<HTMLElement>('a[data-toc-id]').forEach((a) => {
      a.classList.toggle('toc-active', a.dataset.tocId === id)
    })
    // 高亮项滚入侧栏视野：仅当 nav 容器自身可滚动时，用容器 scrollTo 操作（绝不滚动页面）。
    // 原实现 activeAnchor.scrollIntoView() 在移动端（nav 无高度约束、容器不可滚动时）会向上
    // 找到页面作为滚动容器 → scrollspy 每次滚动都 smooth 滚动画页面，把用户从广告/正文中段
    // 拉回 TOC 区块（第一个标题附近）——滚动监听回调里执行页面滚动 = 反馈环，已移除。
    if (nav.scrollHeight > nav.clientHeight) {
      try {
        const activeAnchor = nav.querySelector<HTMLElement>(`a[data-toc-id="${CSS.escape(id)}"]`)
        if (activeAnchor) {
          nav.scrollTo({ top: Math.max(activeAnchor.offsetTop - nav.clientHeight / 2, 0), behavior: 'smooth' })
        }
      } catch {
        // 容错处理（非法 id）
      }
    }
  }

  // 1. ScrollSpy 滚动高亮监听
  useEffect(() => {
    if (!toc.length) return
    const headings = Array.from(
      document.querySelectorAll<HTMLElement>('#guide-content h2, #guide-content h3')
    )
    if (!headings.length) return

    const OFFSET = 120 // 锚区 offset：视口顶部下方 120px

    let rafId = 0
    const computeActive = () => {
      rafId = 0
      // 若处于点击平滑滚动锁定中，跳过 scrollspy 计算
      if (isClickScrollingRef.current) return

      // 仅选取具有有效 id 的 h2/h3 标题节点
      const headings = Array.from(
        document.querySelectorAll<HTMLElement>('#guide-content h2[id], #guide-content h3[id]')
      ).filter((h) => h.id.trim() !== '')

      if (!headings.length) return

      const scrollY = window.scrollY
      const windowHeight = window.innerHeight
      const documentHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      )

      const OFFSET = 120 // 锚区 offset：视口顶部下方 120px

      // 1. 从上到下寻找 top <= OFFSET 的最后一个 heading
      let current = headings[0].id
      for (let i = 0; i < headings.length; i++) {
        const top = headings[i].getBoundingClientRect().top
        if (top <= OFFSET) {
          current = headings[i].id
        } else {
          // 遇到第一个 top > OFFSET 的标题，终止循环
          break
        }
      }

      // 2. 只有在页面存在足够的可滚动高度 (> 100px)，且用户真正滑到了物理底端（距底 < 5px）时，才触发终点高亮
      const canScroll = documentHeight > windowHeight + 100
      const isAtBottom = canScroll && windowHeight + scrollY >= documentHeight - 5
      if (isAtBottom) {
        current = headings[headings.length - 1].id
      }

      if (current !== activeTocRef.current) applyActiveToc(current)
    }

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(computeActive)
    }

    // 手动滚动事件：如果用户在点击锁定期内主动拖拽/滚动，立即取消锁定
    const onUserInteract = () => {
      if (isClickScrollingRef.current) {
        isClickScrollingRef.current = false
        if (clickLockTimerRef.current) clearTimeout(clickLockTimerRef.current)
      }
    }

    // 挂载时初始计算（或 URL 含 #hash 时初始化）
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashId = decodeURIComponent(window.location.hash.substring(1))
      if (headings.some((h) => h.id === hashId)) {
        applyActiveToc(hashId)
      } else {
        computeActive()
      }
    } else {
      computeActive()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('wheel', onUserInteract, { passive: true })
    window.addEventListener('touchmove', onUserInteract, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('wheel', onUserInteract)
      window.removeEventListener('touchmove', onUserInteract)
      if (rafId) cancelAnimationFrame(rafId)
      if (clickLockTimerRef.current) clearTimeout(clickLockTimerRef.current)
    }
  }, [contentHtml, toc.length])

  // 2. GA4 攻略导流与跳转量化事件捕获（事件代理，零水合开销与翻译保护）
  useEffect(() => {
    const contentEl = document.getElementById('guide-content')
    if (!contentEl) return

    const handleLinkClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement)?.closest('a')
      if (!anchor) return
      const href = anchor.getAttribute('href') || ''
      const linkType = anchor.getAttribute('data-link-type') ||
        (href.startsWith('http') ? 'external-link' : 'internal-link')
      const linkText = anchor.textContent?.trim().replace(/\s+/g, ' ') || ''

      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', 'guide_hub_click', {
          event_category: 'Internal Navigation',
          event_label: linkText.slice(0, 80),
          destination_url: href,
          link_type: linkType,
          source_article: title,
        })
      }
    }

    contentEl.addEventListener('click', handleLinkClick)
    return () => {
      contentEl.removeEventListener('click', handleLinkClick)
    }
  }, [title])

  const handleCopy = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href)
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 2000)
    }
  }

  // 3. 点击 TOC 项跳转处理
  const handleTocClick = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    setTocOpen(false)
    applyActiveToc(id)

    // 锁定 ScrollSpy，防止平滑滚动过程中的 scroll 事件抢走高亮
    isClickScrollingRef.current = true
    if (clickLockTimerRef.current) clearTimeout(clickLockTimerRef.current)

    // 更新 URL Hash 方便分享/前进后退
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${id}`)
    }

    const el = document.getElementById(id)
    if (el) {
      const targetTop = el.getBoundingClientRect().top + window.scrollY - 96
      window.scrollTo({ top: Math.max(targetTop, 0), behavior: 'smooth' })

      // 清理之前的闪烁节点
      document.querySelectorAll('#guide-content .toc-flash').forEach((node) => {
        node.classList.remove('toc-flash')
      })

      // 延迟 120ms 待平滑滚动启动并进入视野后添加/播放闪烁高亮类
      setTimeout(() => {
        const target = document.getElementById(id)
        if (target) {
          target.classList.remove('toc-flash')
          void target.offsetWidth // 强制重排
          target.classList.add('toc-flash')
          setTimeout(() => target.classList.remove('toc-flash'), 2400)
        }
      }, 120)
    }

    // 900ms 后平滑滚动完成，解除 ScrollSpy 锁定
    clickLockTimerRef.current = setTimeout(() => {
      isClickScrollingRef.current = false
    }, 900)
  }


  // SEO 结构化数据：Article + Breadcrumb + FAQPage + VideoObject + HowTo（lib/schema 纯函数组装）
  // dateModified：lastUpdated（如 "August 12, 2026"）解析为 ISO；解析失败则 undefined
  let dateModifiedIso: string | undefined
  if (lastUpdated) {
    const parsed = new Date(lastUpdated)
    if (!Number.isNaN(parsed.getTime())) dateModifiedIso = parsed.toISOString()
  }
  const articleUrl = canonicalUrl || (topicId ? SITE_URL + '/' + topicId : SITE_URL)
  const articleJsonLd = makeArticleJsonLd({
    title: title || mainKeyword || topicName,
    description,
    datePublished: date || dateModifiedIso,
    dateModified: dateModifiedIso,
    imageUrl,
    url: articleUrl,
  })
  const breadcrumbJsonLd = makeBreadcrumbJsonLd([
    { name: 'Home', url: SITE_URL },
    { name: 'Guides', url: SITE_URL + '/guides' },
    { name: title || topicName, url: articleUrl },
  ])
  const faqJsonLd = makeFaqJsonLd(faq)
  const videoJsonLd =
    video && video.id
      ? makeVideoJsonLd({
          title: title || mainKeyword || topicName,
          description: description ?? '',
          videoId: video.id,
          date: dateModifiedIso ?? date ?? '',
        })
      : null
  const howToJsonLd = howTo ? makeHowToJsonLd(howTo, title || mainKeyword || topicName) : null

  return (
    <div className="min-h-screen bg-[var(--dark-1)] text-[var(--white-2)] selection:bg-[var(--dark-4)] selection:text-[var(--white-2)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      )}
      {videoJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoJsonLd) }} />
      )}
      {howToJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToJsonLd) }} />
      )}
      {/* Universal Sub Header Navigation */}
      <TopicSubHeader
        topicId={topicId}
        topicName={topicName}
        activeCategory="posts"
        tabs={tabs}
        sectionLabel="Guides"
        sectionHref={`/guides`}
        pageTitle={title || topicName}
      />

      {/* Main 3-Column Container */}
      <main className="mx-auto max-w-[1480px] px-4 py-8 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* =========================================================================
             LEFT COLUMN (250px / 3 Cols): Table of Contents
             ========================================================================= */}
          <aside className="lg:col-span-3 lg:self-start lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:flex lg:flex-col">
            {/* 移动端：TOC 折叠按钮 */}
            <button
              onClick={() => setTocOpen(!tocOpen)}
              className="mb-4 flex w-full items-center justify-between rounded-[var(--radius-item)] border border-[var(--dark-5)] bg-[var(--dark-2)] px-4 py-3 text-xs font-mono uppercase tracking-wider text-[var(--grey-1)] lg:hidden"
            >
              <span className="flex items-center gap-2">
                <List className="w-4 h-4" /> Table of Contents
              </span>
              <span>{tocOpen ? '−' : '+'}</span>
            </button>

            {/* TOC CARD（锐角方形，占据整栏高度，展开自由无需紧缩） */}
            <div className={`flex flex-col rounded-[var(--radius-item)] border border-[var(--dark-5)] bg-[var(--dark-2)] p-5 shadow-lg lg:flex-1 lg:max-h-[calc(100vh-7rem)] lg:overflow-hidden ${tocOpen ? 'flex' : 'hidden lg:flex'}`}>
              <div className="shrink-0 text-[11px] font-mono uppercase tracking-wider text-[var(--grey-1)] font-bold border-b border-[var(--dark-5)] pb-2 font-heading">
                TABLE OF CONTENTS
              </div>

              {toc.length > 0 ? (
                <nav ref={navContainerRef} className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto text-xs pr-1">
                  {toc.map((item) => {
                    // 按 level 明确区分缩进与字重；高亮类 .toc-active 由 applyActiveToc
                    // 命令式 classList 切换（不进 React 渲染，避免重渲染重建正文 DOM）
                    const levelClass =
                      item.level === 3
                        ? 'pl-6 text-[11.5px]'
                        : item.level >= 4
                        ? 'pl-9 text-[11px]'
                        : 'pl-3 text-xs font-medium'

                    return (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        data-toc-id={item.id}
                        onClick={(e) => handleTocClick(e, item.id)}
                        className={`block relative rounded-[var(--radius-item)] py-1.5 pr-2 transition-all leading-snug text-[var(--grey-2)] hover:text-[var(--accent-main)] hover:bg-[var(--dark-3)] ${levelClass}`}
                      >
                        <span className="flex items-center gap-1.5">
                          {item.level === 3 && (
                            <span className="shrink-0 text-[var(--grey-3)] text-[10px] font-mono select-none">├</span>
                          )}
                          {item.level >= 4 && (
                            <span className="shrink-0 text-[var(--grey-3)] text-[10px] font-mono select-none">└</span>
                          )}
                          <span className="line-clamp-2">{item.label}</span>
                        </span>
                      </a>
                    )
                  })}
                </nav>
              ) : (
                <p className="text-xs text-[var(--grey-2)]">No sections in this guide yet.</p>
              )}
            </div>
          </aside>

          {/* =========================================================================
             CENTER COLUMN (630px / 6 Cols): Main Guide Article Content
             ========================================================================= */}
          <article className="lg:col-span-6 space-y-6">
            {/* Article Main Title
                H1 唯一性：正文含一级标题（攻略页）时模板出 div（H1 由正文 # 承担）；
                正文无一级标题（数据页）时模板出 h1。 */}
            {contentHtml?.match(/<h1[\s>]/) ? (
              <div className="text-3xl font-bold tracking-tight text-white sm:text-4xl leading-tight">
                {title}
              </div>
            ) : (
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl leading-tight">
                {title}
              </h1>
            )}

            {/* Description + Last Updated */}
            <div className="space-y-0.5 text-[var(--grey-2)]">
              {description && <p className="text-sm leading-relaxed">{description}</p>}
              {lastUpdated && (
                <div className="text-[11px] text-[var(--grey-2)] font-mono">
                  Last Updated: {lastUpdated}
                </div>
              )}
            </div>

            {/* Get Link Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--dark-5)] pb-4 text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded-[var(--radius-item)] border border-[var(--dark-5)] bg-[var(--dark-3)] px-3 py-1.5 text-xs text-[var(--grey-1)] hover:border-[var(--dark-6)] hover:text-[var(--accent-main)] transition-colors"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied!' : 'Get Link'}</span>
                </button>
              </div>
            </div>

            {/* 头部 728×90 leaderboard — 标题下方、正文之前（Mistfall 8/18 位；未配置不渲染） */}
            <AdsterraHeaderAd />

            {/* Guide Content (MDX → HTML) —— memo 化：父级重渲染不重建正文 DOM（保护浏览器翻译） */}
            {codes.length > 0 && <CodesBlock codes={codes} lastUpdated={lastUpdated} />}
            <InArticleAds contentHtml={contentHtml} />

            {/* 文末 300×250（未配置不渲染）。
                Native 不放文末：单实例只在正文第 1 个穿插点（第 6 段后）渲染——
                双实例会因幂等逻辑把容器从先挂载处移动到后挂载处（位置反向），故只留一处。 */}
            {ADS.inarticle && (
              <AdsterraBanner idKey={ADSTERRA_INARTICLE_KEY} width={300} height={250} />
            )}

          </article>

          {/* =========================================================================
             RIGHT COLUMN (300px / 3 Cols): Sticky Monetization (160×600 Skyscraper Ad)
             ========================================================================= */}
          <aside className="hidden lg:block lg:col-span-3 lg:self-start lg:sticky lg:top-24">
            {/* 160×600 摩天楼跟随广告（外框 100% 满幅与左侧 TOC 保持严格等宽视觉对称） */}
            <div className="w-full">
              <AdsterraSideAd />
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
