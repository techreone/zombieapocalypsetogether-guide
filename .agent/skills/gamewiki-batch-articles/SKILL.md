---
name: gamewiki-batch-articles
description: 批量建页——按页型/意图分组，先做 intent map 与 style card，再两遍写作逐篇填充
---

# gamewiki-batch-articles

把一批关键词变成一批过门禁的成品页（Anvil batch 管线移植，H1 按本站单 H1 契约）。

**批量不等于同模板复制。** 同一批里不同页型要有不同的开头、核心模块和声音；
相同页型才共享 style card，不共享正文。

## 流程

1. **按页型 + 意图分批**：清单先分页型（where-to-buy / beginner / boss / build / tier / review / patch），
   再按意图分组（机制/数值/boss/任务/报错）。同意图并页，不同意图分篇。
   先查站内：已有覆盖的意图不建新页（并到存量页做增强）。
2. **选本批 benchmark**：每个页型选 1 篇外部全文 + 1 篇站内最佳页；填
   `keywords/style-cards/{页型}.md`。找不到同页型，用跨游戏同页型，不能只看规则。
3. **写 CSV**（`new-posts.csv`，列：`slug,title,mainKeyword,description,pageType`，
   title ≤60、description ≤160，不确定的 description 先写直答句占位）。
4. **建骨架**：`node scripts/bulk-new-posts.mjs new-posts.csv --dry-run` 核对 →
   去掉 `--dry-run` 执行（全部 `draft:true`，撞名跳过不覆盖）。
5. **逐篇做 intent map + evidence pack**：每篇写
   `keywords/intents/{slug}.md`（primary job、3–6 next questions、facts/judgments/unknowns/sources），
   再按 `WRITING-SPEC` §1 的页型骨架写正文。
6. **两遍写作**：动笔前重读 `humanizer` 技能 A–F 组 26 条模式（不要全批只读一次），在 `keywords/intents/{slug}.md` 记下本页最容易踩的 3–5 条（常见 §1 对比、§2 一句话收尾、§6 三连排比、§8 破折号、§19 装饰性加粗）。先 reporter（事实/表格/来源），再 writer（判断/节奏/下一步），
   最后过 `WRITING-SPEC` §2.5 声音编辑。**不要一遍从开头写到结尾。**
7. **范文用量**：每批第一篇用 1 篇外部全文 + 1 篇站内最佳页；同批后续用 style card +
   2 段 300–500 词样段。全文只用于本次写作，不提交仓库。
8. **全批验收**：`python scripts/lint-guides.py --fast --game {GAME_SLUG}` 全绿 +
   `node scripts/check-frontmatter.mjs` + `node scripts/check-v2-links.mjs` + `npm run build` 通过；
   随机抽 3 篇读出声，过 `WRITING-SPEC` §7.1 的人的門禁。
   最后逐篇按 `humanizer` 技能重读并做**段落级重写**（不是逐句换同义词：重写开头、收尾、句序与段落切分；事实/数字/引号/表格/链接不动），在 frontmatter 打 `humanized: true` + `humanizedAt`，
   `node scripts/check-humanize.mjs --strict` 必须全批通过。既有页改写后词级改动 <10% 视为仅润色，需在任务报告里逐页说明原因。
   **不要 git commit。不要复用 boilerplate**（每篇独立写）。

## V2 内链组件（硬要求）

本站是 gamewiki-base v2.1.0+。正文必须使用组件化内链，不能只写裸链接或文末 Related 文本列表。**正文内链 ≥3：正文胶囊 ≥2 + `[!guide]` ≥1；文末 `[!next]` 和 frontmatter `related` 不计入。**

0. **先做内链计划**：每篇在 `keywords/intents/{slug}.md` 列 3~4 个目标 slug 和落点（开头 1、前 70% 再加 1~2、guide 卡 1、文末 next 2~4）。不要写完正文再补链接。
1. **决策卡**：`> [!guide] <slug>` ≥1 个，放在“读者正在做选择”的段落之后，**必须在前 70%**；slug 必须是同 topic 已发布页，不能放表格/列表中间。
2. **进阶 Bento**：`> [!next] <标题>` 2~4 条，放在正文末尾、FAQ/Sources 之前：
   `> - **[路线名](/guides/slug)**: 一句话说明为什么下一步看它`
   它只做读完后的路线分流，**不能替代正文 3 条内链**。没有手写时，frontmatter `related` ≥2 会自动补 Bento。
3. **正文胶囊**：`[锚文本 →](/guides/slug)` ≥2 处，底座自动加 `guide-action-capsule`；其中 1 条放在 Quick answer 末尾/导语（第一个 H2 前），另 1 条放在第一/第二个 H2 的决策段落里（前 70%）。链接必须出现在解释“为什么值得看”的句子里。
4. **双子直通**：`> [!twin] <标题>` 仅在 `TWIN_SITE_URL` 已配置时使用；块内必须含伴生站链接，否则 CTA 不渲染。每页最多 1 个。
5. **禁止 `## Related` 纯文本列表**：frontmatter `related` 写 3~5 个真实 slug，由 Bento 接管。
6. **不要堆链接**：每个内链都要有上下文理由；表格内链接不产生胶囊（渲染器跳过 td/th），不要拿表格链接充数；不要把链接留到文章最后 30%。
7. **位置硬指标**：开头（第一个 H2 前）≥1；前 70% ≥2；`[!guide]` 在前 70%。读者拿到答案就退出，文末链接带不来第二页阅读。

门禁：`node scripts/check-v2-links.mjs`（内容 + 位置）和 `npm run build`（postbuild 自动跑 `--out out` 检查渲染后的 card/bento/capsule）必须全绿；失败改内容，不许放宽脚本。

## 红线

- 不编造（码/数值/按键/URL），见 WRITING-SPEC §0。
- 没有官方数值就实测/解包/存档；做不到标 `draft: true`，不要用“官方没公布”填满页面。
- 一批一 commit 由调用方执行；本 skill 只产出文件。
