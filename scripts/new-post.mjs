#!/usr/bin/env node
// 单篇脚手架：交互式问答 → 写出 draft 草稿（与 bulk-new-posts 同一骨架）。
// 用法：node scripts/new-post.mjs（TTY 逐项提问；管道/EOF 按行取答案，缺行即空）
// 管道示例：printf 'slug\nTitle\nkeyword\nDescription.\n' | node scripts/new-post.mjs
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = process.cwd()
const cfg = fs.readFileSync(path.join(ROOT, 'lib', 'site-config.ts'), 'utf-8')
const gameSlug = (cfg.match(/GAME_SLUG = '([^']+)'/) || [])[1] || ''
if (!gameSlug || gameSlug.includes('PLACEHOLDER')) {
  console.error('❌ GAME_SLUG 未配置'); process.exit(1)
}
const postsDir = path.join(ROOT, 'content', gameSlug, 'posts')
const today = new Date().toISOString().slice(0, 10)

// 答案源：TTY 用 readline 逐项问；管道则整读 stdin 按行消费（readline 管道丢行，此处绕开）
async function collectAnswers(prompts) {
  if (process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    const out = []
    for (const [q, def] of prompts) {
      const a = await new Promise((res) => rl.question(`${q}${def ? `（默认 ${def}）` : ''}: `, (x) => res(x.trim() || def)))
      out.push(a)
    }
    rl.close()
    return out
  }
  const raw = fs.readFileSync(0, 'utf-8').split(/\r?\n/)
  return prompts.map(([, def], i) => (raw[i] ?? '').trim() || def)
}

const main = async () => {
  const [slug, title, mainKeyword, description] = await collectAnswers([
    ['slug（小写短横线）', ''],
    ['title（≤60，主词前置）', ''],
    ['mainKeyword（出现在 H1 里）', ''],
    ['description（≤160，直答）', ''],
  ])
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) { console.error('❌ slug 非法'); process.exit(1) }
  if (!title || !mainKeyword || !description) { console.error('❌ title/mainKeyword/description 都不能为空'); process.exit(1) }
  if (title.length > 60 || description.length > 160) { console.error('❌ title/description 超长'); process.exit(1) }
  const fp = path.join(postsDir, `${slug}.mdx`)
  if (fs.existsSync(fp) || fs.existsSync(path.join(postsDir, `${slug}.md`))) {
    console.error(`❌ ${slug} 已存在，不覆盖`); process.exit(1)
  }
  if (!fs.existsSync(postsDir)) fs.mkdirSync(postsDir, { recursive: true })
  fs.writeFileSync(fp, `---
title: "${title.replace(/"/g, '')}"
mainKeyword: "${mainKeyword.replace(/"/g, '')}"
description: "${description.replace(/"/g, '')}"
lastUpdated: "${today}"
humanized: false
related: []
img: ""
draft: true
---

# ${title}

> [!note]
> DRAFT — 草稿骨架（new-post 生成）：按 WRITING-SPEC §1 填充正文后把 draft 改 false。

Quick answer paragraph: directly answer the player's question in 40-60 words.

## Section One

Write the first real intent section here.
`);
  console.log(`✅ 草稿已建：${fp}（draft:true，填充后改 false 再发布）`)
}
main()
