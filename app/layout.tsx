import type { Metadata } from 'next'
import localFont from 'next/font/local'
import '../styles/globals.css'
import Link from 'next/link'
import AdsterraBanner from '../components/AdsterraBanner'
import DepthBackground from '../components/DepthBackground'
import LeftSidebar from '../components/LeftSidebar'
import MainHeader from '../components/MainHeader'
import { getGuideNav } from '../lib/guides-nav'
import { getPublishedTools } from '../lib/calculators'
import { DEFAULT_OG_IMAGE, SITE_URL } from '../lib/seo'
import {
  ADS,
  ADSENSE_CLIENT,
  ADSTERRA_SOCIALBAR_SRC,
  ADSTERRA_STICKY_KEY,
  GA4_ID,
} from '../lib/ads'
import { CONTACT_EMAIL, DEFAULT_TITLE, GSC_VERIFICATION, SITE_LOGO_ICON, SITE_NAME, SITE_TAGLINE } from '../lib/site-config'

// 单游戏站：侧边栏 = 攻略分组导航（带缩略图，data/{GAME_SLUG}/nav.json 定义）
const GUIDE_NAV = getGuideNav()
// 计算器导航：data/_site/tools.json 有已发布工具才在顶栏显示（无工具不出口子）
const HAS_CALCULATORS = getPublishedTools().length > 0

const sourceSans3 = localFont({
  src: [
    { path: '../public/fonts/SourceSans3-400.woff2', weight: '400', style: 'normal' },
    { path: '../public/fonts/SourceSans3-600.woff2', weight: '600', style: 'normal' },
    { path: '../public/fonts/SourceSans3-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-sans',
  display: 'swap',
})

const oswald = localFont({
  src: [
    { path: '../public/fonts/Oswald-400.woff2', weight: '400', style: 'normal' },
    { path: '../public/fonts/Oswald-500.woff2', weight: '500', style: 'normal' },
    { path: '../public/fonts/Oswald-600.woff2', weight: '600', style: 'normal' },
    { path: '../public/fonts/Oswald-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-oswald',
  display: 'swap',
})

const gscVerification: string = GSC_VERIFICATION

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: '%s',
  },
  description:
    SITE_TAGLINE,
  // GSC 站点验证（site-config 配了才输出；Cloudflare 侧无需任何配置）
  ...(gscVerification && !gscVerification.includes('PLACEHOLDER') ? { verification: { google: gscVerification } } : {}),
  icons: {
    // 位图路线（fleet 默认手柄标）：favicon 只认 PNG 位图，不设 favicon.svg
    // （浏览器优先吃 svg，svg 残留会让位图白铺——assets-pipeline §1.1 实测坑）。
    icon: [{ url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' }],
    shortcut: '/favicon-32x32.png',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    url: SITE_URL,
    images: [{ url: DEFAULT_OG_IMAGE }],
  },
  twitter: {
    card: 'summary_large_image',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`dark ${sourceSans3.variable} ${oswald.variable}`}>
      <head>
        {/* Google Analytics 4（衡量 ID 在 lib/ads.ts 配置；未配置则不加载） */}
        {ADS.ga4 && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4_ID}');`,
              }}
            />
          </>
        )}
        {/* Google AdSense（发布商 ID 在 lib/ads.ts 配置；未配置则不加载） */}
        {ADS.adsense && (
          <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`} crossOrigin="anonymous" />
        )}
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--dark-1)] text-foreground font-sans antialiased pb-14 md:pb-0">
        {/* 深海滚动背景（fixed 层，z-index -1，不拦截交互） */}
        <DepthBackground />
        {/* Permanent Expandable Left Navigation Sidebar */}
        <LeftSidebar groups={GUIDE_NAV} />

        {/* Main Content Wrapper (Adjacent to Left Sidebar) */}
        <div className="main-content-wrapper">
          {/* Permanent Top Main Header Navigation */}
          <MainHeader topics={[]} hasCalculators={HAS_CALCULATORS} />

          {/* Page Body Content */}
          {children}

          {/* Global Footer — EAT 信任链接（TOS/Privacy/About）全站可见 */}
          <footer className="border-t border-zinc-800/60 py-8">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 text-xs text-zinc-500 sm:flex-row">
              <div>
                {`${new Date().getFullYear()} © ${SITE_NAME}`}
              </div>
              <nav aria-label="Footer" className="flex items-center gap-4">
                <Link href="/about" className="transition-colors hover:text-zinc-300">About</Link>
                <Link href="/privacy" className="transition-colors hover:text-zinc-300">Privacy Policy</Link>
                <Link href="/tos" className="transition-colors hover:text-zinc-300">Terms of Service</Link>
              </nav>
            </div>
          </footer>

          {/* Structured Data (JSON-LD Organization) */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'Organization',
                name: SITE_NAME,
                url: SITE_URL,
                logo: {
                  '@type': 'ImageObject',
                  url: SITE_LOGO_ICON.startsWith('http') ? SITE_LOGO_ICON : SITE_URL + SITE_LOGO_ICON,
                },
                email: CONTACT_EMAIL,
              }),
            }}
          />
        </div>

        {/* Adsterra Mobile Sticky Bottom Banner 320x50（key 在 lib/ads.ts 配置） */}
        {ADS.sticky && (
          <div className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-center bg-[#0a0a0a]/95 border-t border-zinc-800/80 py-1 shadow-2xl backdrop-blur-md md:hidden">
            <AdsterraBanner
              idKey={ADSTERRA_STICKY_KEY}
              width={320}
              height={50}
              label=""
              className="!my-0 !p-0 !border-0 !bg-transparent !shadow-none"
            />
          </div>
        )}

        {/* Adsterra Social Bar（URL 在 lib/ads.ts 配置） */}
        {ADS.socialbar && (
          <script src={ADSTERRA_SOCIALBAR_SRC} />
        )}
      </body>
    </html>
  )
}
