import type { Metadata } from 'next'
import Link from 'next/link'
import { makeOpenGraph, makeTwitter, SITE_URL } from '../../lib/seo'
import { SITE_NAME } from '../../lib/site-config'
import { getPublishedTools } from '../../lib/calculators'

const PAGE_TITLE = `${SITE_NAME} Calculators — Game Tools`
const PAGE_DESCRIPTION = `Interactive tools for ${SITE_NAME}: exact in-game calculations with every step shown.`

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/calculators` },
  openGraph: makeOpenGraph({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, url: `${SITE_URL}/calculators` }),
  twitter: makeTwitter({ title: PAGE_TITLE, description: PAGE_DESCRIPTION }),
}

export default function CalculatorsIndex() {
  const tools = getPublishedTools()

  return (
    <main className="page-container">
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 mb-2">Tools</p>
        <h1 className="text-2xl md:text-3xl font-bold text-white">{SITE_NAME} Calculators</h1>
        <p className="mt-3 max-w-2xl text-sm md:text-base text-zinc-400 leading-relaxed">{PAGE_DESCRIPTION}</p>
      </header>

      {tools.length === 0 ? (
        <p className="text-sm text-zinc-500 leading-relaxed">
          No tools published yet. Copy <code className="text-zinc-300">app/calculators/sample-tool/</code> to
          start a new one — see <code className="text-zinc-300">docs/calculators.md</code>.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          {tools.map((t) => (
            <Link
              key={t.slug}
              href={`/calculators/${t.slug}`}
              className="post-card group border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/50 hover:border-zinc-600 transition-colors p-5"
            >
              <div className="card-title text-base font-semibold text-zinc-200 group-hover:text-white transition-colors leading-snug">
                {t.title}
              </div>
              <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{t.blurb}</p>
              <div className="mt-3 text-xs font-medium text-[#38bdf8] group-hover:underline">
                Open {t.kw} →
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}
