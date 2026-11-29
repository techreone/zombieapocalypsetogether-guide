import type { Metadata } from 'next'
import Link from 'next/link'
import { getCatalog } from '../../lib/data'
import { getPost } from '../../lib/posts'
import { makeOpenGraph, makeTwitter, SITE_URL } from '../../lib/seo'
import { GAME_SLUG, SITE_NAME } from '../../lib/site-config'
import { getGuideNav } from '../../lib/guides-nav'

const TOPIC = GAME_SLUG

const catalog = getCatalog(TOPIC)
const PAGE_TITLE = `All Guides — ${catalog.name}`
const PAGE_DESCRIPTION = catalog.description

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/guides` },
  openGraph: makeOpenGraph({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, url: `${SITE_URL}/guides` }),
  twitter: makeTwitter({ title: PAGE_TITLE, description: PAGE_DESCRIPTION }),
}

export default function GuidesIndex() {
  const groups = getGuideNav()

  return (
    <main className="page-container">
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 mb-2">{catalog.name}</p>
        <h1 className="text-2xl md:text-3xl font-bold text-white">All {catalog.name} Guides</h1>
        <p className="mt-3 max-w-2xl text-sm md:text-base text-zinc-400 leading-relaxed">{PAGE_DESCRIPTION}</p>
      </header>

      {groups.map((group) => (
        <section key={group.label} className="mb-10">
          <h2 className="title-text font-sans text-sm font-semibold uppercase tracking-wider text-zinc-300 mb-4">
            {group.label}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => {
              const p = getPost(TOPIC, item.slug)
              return (
                <Link
                  key={item.slug}
                  href={`/guides/${item.slug}`}
                  className="post-card group min-h-[230px] border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/50 hover:border-zinc-600 transition-colors"
                >
                  {/* 注意：.img-container 是 absolute 铺满整卡，文字必须走 .content-overlay
                      层（relative+z-index）才会浮在图上。用普通文档流 .p-4 会被图片盖住
                      导致卡片无标题——出厂样例无图时此 bug 不可见，配第一张首图即暴露。
                      实测来源：deep-dish-dungeon 站 2026-09-26。 */}
                  {item.img && (
                    <div className="img-container">
                      <div className="img-bg" style={{ backgroundImage: `url('${item.img}')` }} />
                    </div>
                  )}
                  <div className="shadow-overlay" />
                  <div className="content-overlay">
                    <div className="card-title text-sm font-semibold group-hover:text-white transition-colors leading-snug">
                      {p?.frontmatter.title ?? item.title}
                    </div>
                    <div className="card-meta mt-1 line-clamp-2">{p?.frontmatter.description ?? ''}</div>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      ))}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: PAGE_TITLE,
            url: `${SITE_URL}/guides`,
            description: PAGE_DESCRIPTION,
            isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
          }),
        }}
      />
    </main>
  )
}
