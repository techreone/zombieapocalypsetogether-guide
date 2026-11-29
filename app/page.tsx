import Link from 'next/link'
import RightSidebar from '../components/RightSidebar'
import { getCatalog } from '../lib/data'
import { getPost, listPosts } from '../lib/posts'
import { makeOpenGraph, makeTwitter, SITE_URL } from '../lib/seo'
import type { Metadata } from 'next'
import { DEFAULT_TITLE, GAME_SLUG, SITE_NAME, SITE_TAGLINE } from '../lib/site-config'

// 单游戏站：全站只有 GAME_SLUG 一个游戏，首页 = 该游戏 Hub
const TOPIC = GAME_SLUG

const PAGE_TITLE = DEFAULT_TITLE
const PAGE_DESCRIPTION = SITE_TAGLINE

export const metadata: Metadata = {
  alternates: { canonical: SITE_URL },
  openGraph: makeOpenGraph({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: SITE_URL,
  }),
  twitter: makeTwitter({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  }),
}

const ALL_GUIDES = listPosts(TOPIC).map((slug) => {
  const guide = getPost(TOPIC, slug)
  return {
    name: getCatalog(TOPIC).name,
    slug,
    title: guide?.frontmatter.title ?? slug.replace(/-/g, ' '),
    summary: guide?.frontmatter.description ?? '',
    img: String(guide?.frontmatter.img ?? ''),
    tags: guide?.frontmatter.mainKeyword ? [guide.frontmatter.mainKeyword] : [],
    date: guide?.frontmatter.date ?? '',
    href: `/guides/${slug}`,
  }
})

// Featured：真实攻略前 1 主 + 4 grid
const FEATURED_MAIN = ALL_GUIDES[0] ?? { title: 'Guides Coming Soon', name: '', date: '', href: '/guides', img: '', summary: '', tags: [] as string[] }
const FEATURED_GRID = ALL_GUIDES.slice(1, 5)

// Latest：按更新日期降序（全量展示，替代原 Popular 栏目）
const LATEST = [...ALL_GUIDES].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

export default function Home() {
  return (
    <>
      {/* Full-Width Welcome Hero Banner */}
        <header className="welcome-hero">
          <div className="welcome-hero-inner">
            <div>
              <h1 className="font-heading text-[16px] tracking-normal text-[#dadada]">
                Welcome to <strong className="font-semibold text-white">{SITE_NAME}</strong>
              </h1>
              <p className="mt-2 text-sm text-[#95989b] max-w-xl">
                {SITE_TAGLINE}
              </p>
            </div>

          </div>
        </header>

        {/* Main Page Container */}
        <main className="page-container">
          {/* FEATURED GUIDES SECTION */}
          <section className="mb-12">
            <div className="title-box">
              <div className="title-left">
                <div className="title-accent-square"></div>
                <div className="title-text font-sans font-semibold text-sm tracking-wider">Featured Guides</div>
              </div>
              <div className="pager-arrows">
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current text-gray-400 hover:text-white transition-colors"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
              </div>
            </div>

            <div className="gaming-section">
              {/* Left 56% Main Feature Card */}
              <Link href={FEATURED_MAIN.href} className="post-card gaming-feature-card group">
                {FEATURED_MAIN.img && (
                  <div className="img-container">
                    <div className="img-bg" style={{ backgroundImage: `url('${FEATURED_MAIN.img}')` }} />
                  </div>
                )}
                <div className="shadow-overlay"></div>
                <div className="content-overlay">
                  <div className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-1">
                    {FEATURED_MAIN.name}
                  </div>
                  <div className="card-title text-xl font-semibold group-hover:text-white transition-colors">
                    {FEATURED_MAIN.title}
                  </div>
                  <div className="card-meta">
                    {FEATURED_MAIN.date}
                  </div>
                </div>
              </Link>

              {/* Right 44% 2x2 Grid */}
              <div className="gaming-grid-right">
                {FEATURED_GRID.map((item) => (
                  <Link key={item.title} href={item.href} className="post-card group">
                    {item.img && (
                      <div className="img-container">
                        <div className="img-bg" style={{ backgroundImage: `url('${item.img}')` }} />
                      </div>
                    )}
                    <div className="shadow-overlay"></div>
                    <div className="content-overlay">
                      <div className="card-title text-sm font-medium group-hover:text-white transition-colors">
                        {item.title}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* LATEST GUIDES SECTION */}
          <section>
            <div className="title-box">
              <div className="title-left">
                <div className="title-accent-square"></div>
                <div className="title-text font-sans font-semibold text-sm tracking-wider">Latest Guides</div>
              </div>
            </div>

            <div className="news-layout">
              {/* News Feed List (Flex: 1) */}
              <div className="news-feed">
                {LATEST.slice(0, 24).map((item) => (
                  <Link key={item.title} href={item.href} className="news-post-item group">
                    {item.img && (
                      <div className="news-thumb" style={{ backgroundImage: `url('${item.img}')` }} />
                    )}
                    <div className="news-info">
                      <div>
                        <div className="news-header-row">
                          <span className="news-category text-xs font-medium uppercase text-zinc-400">
                            {item.name} <span className="text-zinc-500">↗</span>
                          </span>
                          <div className="news-tags items-center gap-2">
                            {item.tags.map((tag) => (
                              <span key={tag} className="badge-item">{tag}</span>
                            ))}
                            <span className="text-[11px] font-medium text-zinc-500 uppercase ml-1">PC</span>
                          </div>
                        </div>
                        <div className="news-heading text-base font-semibold group-hover:text-white transition-colors">
                          {item.title}
                        </div>
                        <div className="news-summary">{item.summary}</div>
                      </div>
                      <div className="card-meta text-xs mt-2">
                        {item.date}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Right 300px Sticky Sidebar */}
              <RightSidebar />
            </div>

            {/* Guides Index 入口（SEO 内链保底：首页直达全量分组索引） */}
            <div id="all-guides" className="mt-10 border-t border-zinc-800 pt-8">
              <h2 className="title-text font-sans text-sm font-semibold tracking-wider text-zinc-300">
                Browse All Guides
              </h2>
              <p className="mt-4">
                <Link href="/guides" className="text-sm text-zinc-500 hover:text-white transition-colors">
                  All guides index →
                </Link>
              </p>
            </div>
          </section>

          {/* Structured Data (JSON-LD WebSite + VideoGame) */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify([
                {
                  '@context': 'https://schema.org',
                  '@type': 'WebSite',
                  name: SITE_NAME,
                  url: SITE_URL,
                  description: SITE_TAGLINE,
                },
                {
                  '@context': 'https://schema.org',
                  '@type': 'VideoGame',
                  name: 'Zombie Apocalypse Together',
                  url: SITE_URL,
                  description:
                    'Co-op zombie survival game with scavenging, base building and wave defense for 1-4 players, developed and published by cnsgames.',
                  applicationCategory: 'GameApplication',
                  gamePlatform: 'PC',
                  operatingSystem: 'Windows',
                  inLanguage: 'en',
                  datePublished: '2026-11-26',
                  publisher: { '@type': 'Organization', name: 'cnsgames' },
                  offers: {
                    '@type': 'Offer',
                    price: '2.39',
                    priceCurrency: 'USD',
                    availability: 'https://schema.org/InStock',
                  },
                },
              ]),
            }}
          />
        </main>
    </>
  )
}
