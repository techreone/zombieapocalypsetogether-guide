'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { SITE_NAME, SITE_LOGO_ICON as BRAND_ICON } from '../lib/site-config'
import type { GuideNavGroup } from '../lib/guides-nav'

// 单游戏攻略导航：折叠=分组图标，展开=缩略图+标题
export default function LeftSidebar({ groups = [] }: { groups?: GuideNavGroup[] }) {
  const [isExpanded, setIsExpanded] = useState(false)

  const toggleExpand = () => {
    const nextState = !isExpanded
    setIsExpanded(nextState)
    if (typeof document !== 'undefined') {
      if (nextState) {
        document.documentElement.classList.add('sidebar-expanded')
      } else {
        document.documentElement.classList.remove('sidebar-expanded')
      }
    }
  }

  useEffect(() => {
    if (!isExpanded) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsExpanded(false)
      document.documentElement.classList.remove('sidebar-expanded')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isExpanded])

  return (
    <>
      {isExpanded && (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={toggleExpand}
        />
      )}
      <aside className={`left-sidebar ${isExpanded ? 'is-expanded' : ''}`}>
      {/* Brand shield logo */}
      <div className="brand-logo-container">
        <Link href="/" className="flex items-center group min-w-0" title={SITE_NAME}>
          <span className="sr-only">{SITE_NAME} Home</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={BRAND_ICON}
            alt={SITE_NAME + " Logo"}
            className="w-9 h-9 object-contain flex-shrink-0 transition-transform group-hover:scale-105"
          />
          <span
            className="ml-2.5 brand-text sidebar-label opacity-90 group-hover:opacity-100 transition-opacity"
            style={{
              fontSize: SITE_NAME.length > 20 ? '8.5px' : SITE_NAME.length > 14 ? '9.5px' : SITE_NAME.length > 10 ? '11px' : '12px',
              letterSpacing: SITE_NAME.length > 14 ? '0.03em' : '0.06em'
            }}
          >
            {SITE_NAME}
          </span>
        </Link>
      </div>

      {/* Sidebar Collapse / Expand Toggle Button */}
      <button
        onClick={toggleExpand}
        className="collapse-btn"
        aria-label={isExpanded ? 'Collapse Navigation' : 'Expand Navigation'}
        aria-expanded={isExpanded}
        aria-controls="guide-sidebar-nav"
        title={isExpanded ? 'Collapse Sidebar' : 'Expand Sidebar'}
      >
        <svg
          viewBox="0 0 24 24"
          className={`w-4 h-4 fill-current text-[var(--grey-1)] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
        >
          <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
        </svg>
      </button>

      {/* 攻略分组导航 */}
      <nav id="guide-sidebar-nav" className="guide-nav flex-1 overflow-y-auto py-2 w-full" aria-label="Guides navigation">
        {groups.map((group) => (
          <div key={group.label} className="guide-nav-group mb-2">
            <ul>
              {group.items.map((item) => (
                <li key={item.slug} className="w-full">
                  <Link
                    href={item.href}
                    className="game-nav-row group"
                    title={item.title}
                    aria-label={item.title}
                  >
                    <div className="game-icon-item flex-shrink-0">
                      {item.img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.img}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover rounded-full"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center bg-[var(--dark-3)] text-[11px] font-bold text-[var(--grey-3)]">
                          {item.title.charAt(0)}
                        </span>
                      )}
                    </div>
                    <span className="font-sans text-[13px] font-medium text-[var(--grey-1)] group-hover:text-[var(--accent-main)] transition-colors sidebar-label leading-snug line-clamp-2 flex-1 min-w-0">
                      {item.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      </aside>
    </>
  )
}
