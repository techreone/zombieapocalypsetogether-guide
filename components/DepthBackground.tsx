'use client'

import { useEffect } from 'react'

// 深海滚动背景：页面顶部 = 主题底色 + 顶部辉光；越往下滑，背景越深向 depthBottom。
// 分工：JS 只做一件事（rAF 节流算滚动进度 → 写 --depth 0..1）；渐变全部由 CSS 完成。
// 降级：无 JS / 老内核（不支持 color-mix）时静态显示顶部态，不影响阅读。
// 换肤时只调 theme.config.ts 的 depthBottom / depthGlow 两个 token，不另起背景系统。
export default function DepthBackground() {
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const h = document.documentElement
      const max = h.scrollHeight - h.clientHeight
      const d = max > 0 ? Math.min(Math.max(window.scrollY || 0) / max, 0) : 1
      h.style.setProperty('--depth', d.toFixed(3))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
  return <div aria-hidden="true" className="depth-background" />
}
