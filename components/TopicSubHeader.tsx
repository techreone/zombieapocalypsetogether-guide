import Link from 'next/link'

export interface TopicTab {
  slug: string
  label: string
  href: string
}

interface TopicSubHeaderProps {
  topicId: string
  topicName: string
  activeCategory?: string
  /** 有内容的分类 tab（数据驱动，空页面不显示入口）；不传则只有 Overview */
  tabs?: TopicTab[]
  /** 当前页所属分类段名（如 "Guides"）；有则渲染为面包屑第三级 */
  sectionLabel?: string
  /** sectionLabel 的链接地址；有则渲染为链接，否则为纯文本 */
  sectionHref?: string
  /** 当前页标题（纯文本，面包屑末级） */
  pageTitle?: string
}

export default function TopicSubHeader({ topicId, topicName, activeCategory = 'overview', tabs = [], sectionLabel, sectionHref, pageTitle }: TopicSubHeaderProps) {
  return (
    <div className="w-full border-b border-[var(--dark-5)] bg-[var(--dark-2)] text-[var(--grey-1)]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-8 py-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Breadcrumb：单游戏站无频道层 —— Home / Guides / 当前页 */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm font-medium">
          <Link href="/" className="text-[var(--grey-2)] hover:text-[var(--accent-main)] transition-colors">
            Home
          </Link>
          {sectionLabel && (
            <>
              <span className="text-[var(--grey-3)]">/</span>
              {sectionHref ? (
                <Link href={sectionHref} className="text-[var(--grey-2)] hover:text-[var(--accent-main)] transition-colors">
                  {sectionLabel}
                </Link>
              ) : (
                <span className="text-[var(--grey-2)]">{sectionLabel}</span>
              )}
            </>
          )}
          {pageTitle && (
            <>
              <span className="text-[var(--grey-3)]">/</span>
              <span className="text-[var(--white-2)] font-semibold">{pageTitle}</span>
            </>
          )}
        </nav>

        {/* Sub-Header Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto text-xs font-medium scrollbar-none">
          {/* Overview 固定入口（单游戏站 = 首页 Hub） */}
          <Link
            href={`/`}
            className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
              activeCategory === 'overview'
                ? 'bg-[var(--dark-4)] text-[var(--accent-main)] font-semibold border border-[var(--dark-6)]'
                : 'text-[var(--grey-1)] hover:text-[var(--accent-main)] hover:bg-[var(--dark-3)]'
            }`}
          >
            Overview
          </Link>
          {tabs.map((cat) => {
            const isActive = activeCategory === cat.slug
            return (
              <Link
                key={cat.slug}
                href={cat.href}
                className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--dark-4)] text-[var(--accent-main)] font-semibold border border-[var(--dark-6)]'
                    : 'text-[var(--grey-1)] hover:text-[var(--accent-main)] hover:bg-[var(--dark-3)]'
                }`}
              >
                {cat.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
