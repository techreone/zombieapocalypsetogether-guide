'use client'

// 兑换码区块：frontmatter codes[] 的 Active/Expired 自动分区渲染。
// 约定：新码前置、过期翻转保留（不删除）；同步走 scripts/sync-codes.mjs（读 CSV 确定性合并）。

import { useState } from 'react'
import type { CodeEntry } from '../lib/posts'

function CodeRow({ entry, expired }: { entry: CodeEntry; expired: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(entry.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }
  return (
    <div className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 ${expired ? 'border-[var(--dark-5)] bg-[var(--dark-2)] opacity-60' : 'border-[var(--dark-5)] bg-[var(--dark-3)]'}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <code className="font-mono text-sm font-bold text-white">{entry.code}</code>
          {!expired && (
            <button
              onClick={copy}
              className="rounded border border-[var(--dark-5)] px-2 py-0.5 text-[11px] text-zinc-400 hover:text-white hover:border-zinc-500 transition-colors"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          )}
        </div>
        {entry.reward && <div className="mt-1 text-xs text-zinc-400">{entry.reward}</div>}
        {(entry.expiryDate || entry.source) && (
          <div className="mt-1 text-[11px] font-mono text-zinc-500">
            {entry.expiryDate ? `Expires: ${entry.expiryDate}` : ''}
            {entry.expiryDate && entry.source ? ' · ' : ''}
            {entry.source ? `Source: ${entry.source}` : ''}
          </div>
        )}
      </div>
      <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${expired ? 'bg-zinc-800 text-zinc-500' : 'bg-emerald-900/60 text-emerald-300'}`}>
        {expired ? 'Expired' : 'Active'}
      </span>
    </div>
  )
}

export default function CodesBlock({ codes, lastUpdated }: { codes: CodeEntry[]; lastUpdated?: string }) {
  if (!codes || codes.length === 0) return null
  const active = codes.filter((c) => c.status !== 'expired')
  const expired = codes.filter((c) => c.status === 'expired')
  return (
    <section aria-label="Redeemable codes" className="space-y-4">
      <div className="space-y-2">
        <h2 className="font-heading text-base font-semibold text-white">
          Active Codes ({active.length})
        </h2>
        {active.length === 0 && <p className="text-xs text-zinc-500">No active codes right now — check back after the next update.</p>}
        {active.map((c) => (
          <CodeRow key={c.code} entry={c} expired={false} />
        ))}
      </div>
      {expired.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-heading text-base font-semibold text-zinc-500">
            Expired Codes ({expired.length})
          </h2>
          {expired.map((c) => (
            <CodeRow key={c.code} entry={c} expired={true} />
          ))}
        </div>
      )}
      {lastUpdated && (
        <p className="text-[11px] font-mono text-zinc-500">Codes last verified: {lastUpdated}</p>
      )}
    </section>
  )
}
