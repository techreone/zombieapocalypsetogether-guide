'use client'

// 示例计算器：数量 × 单价 × 加成倍率 = 精确总额（含分步拆解）。
// 按你游戏的真实公式改写本文件：
//   1. 把 useState 的输入项换成游戏数值（如武器/等级/倍率），选项来自 lib/game-data.ts（见 docs/reference-data.md）；
//   2. 把 total 的计算式换成游戏内实际公式，并在注释里写明公式来源（解包数据/官方公告/社区实测）；
//   3. 目录改名（如 damage-calc），在 data/{game}/tools.json 登记 published:true。

import { useMemo, useState } from 'react'
import Link from 'next/link'

export default function Calculator() {
  const [qty, setQty] = useState(10)
  const [unit, setUnit] = useState(250)
  const [bonus, setBonus] = useState(1.5)

  const result = useMemo(() => {
    const base = qty * unit
    const total = Math.round(base * bonus)
    return { base, total }
  }, [qty, unit, bonus])

  const num = (v: number, set: (n: number) => void, label: string, step = 1) => (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-zinc-200">{label}</span>
      <input
        type="number"
        value={v}
        step={step}
        min={0}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
      />
    </label>
  )

  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-8 text-zinc-300">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">Sample Price Calculator</h1>
        <p className="text-sm text-zinc-400">
          Template example — replace with your game&apos;s real formula. Every step is shown, no estimates.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {num(qty, setQty, 'Quantity')}
        {num(unit, setUnit, 'Unit price', 5)}
        {num(bonus, setBonus, 'Bonus multiplier', 0.1)}
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="text-xs font-mono uppercase tracking-wider text-zinc-500">Result</div>
        <div className="mt-1 text-3xl font-bold text-white">${result.total.toLocaleString()}</div>
        <div className="mt-2 text-xs text-zinc-500">
          {qty} × ${unit} = ${result.base.toLocaleString()} base × {bonus} bonus
        </div>
      </div>

      <p className="text-xs text-zinc-500">
        Building a real tool? Read <code className="text-zinc-400">docs/calculators.md</code> first, and link
        it from <Link href="/guides" className="text-zinc-300 hover:text-white underline underline-offset-4">relevant guides</Link>.
      </p>
    </main>
  )
}
