---
name: gamewiki-new-article
description: 单篇写作——意图地图 + 范文精读 + 两遍写作 + 声音门禁，红线是不编造
---

# gamewiki-new-article

从任意素材生成一篇过门禁的 `content/{GAME_SLUG}/posts/{slug}.mdx`（单 H1 契约，见 WRITING-SPEC §1）。

**目标不是“写完一篇”，是“一个玩家搜这个查询时，这一页真的解决了他的问题，而且像玩过的人写的”。**

## 输入

- 游戏 slug、目标查询、素材（笔记/截图/视频字幕/官方公告/解包数据）。
- 必读：`docs/WRITING-PIPELINE.md`、`keywords/WRITING-SPEC.md` §0–§3。
- 作者身份：`keywords/personas/{SITE}.md`；没有就先建一个（模板 `keywords/personas/TEMPLATE.md`）。

## Step 0（素材是 YouTube 视频时）

抓字幕（三通道按依赖从少到多：用户粘贴 / `yt-dlp --write-subs` / transcript API）→
结构化提取：核心话题 → 意图判型 → kebab-case slug → title/description/直答段 →
5-8 组 faq → 问题式 H2 大纲 → tags 复用站内词汇。

**双红线**：
- 口播数值/兑换码一律视为**未验证素材**，成品必须 `draft: true`，人工核实才转正。
- 他人视频字幕只做事实参考，**正文必须完全重写**（DMCA/重复内容风险）；
  嵌入原视频是合规做法（正文 `<iframe>` 会自动产出 VideoObject JSON-LD）。

## Step 1：先把“这页要解决什么”写清楚

在 `keywords/intents/{slug}.md` 写：

```
主查询：
Primary job（一句话）：
读者现在卡在哪：
3–6 个 next questions：
  1.
  2.
  3.
成功标准（读者看完能做什么）：
不做什么（避免跑题）：
```

**一个页只服务一个 primary job。** 多个查询只有在“同一个 job 的不同问法”时才并页；
否则拆页或并到更强的页。

## Step 2：做 evidence pack，不要边写边编

在同一个 intents 文件里补：

```
Facts（数值/日期/码/机制）：
  - 值 | 版本 | 来源（官方/实测/解包/存档）
Judgments（可以主观，但要有标准）：
  - 结论 | 判断标准 | 反例/适用边界
Unknowns（最多 3 条，放页尾短注）：
Sources（官方/实测/社区/推断，分别标注）：
```

规则：
- 数值只来自 `WRITING-SPEC` §3、`reference/data/*.json`、`lib/game-data.ts`、官方来源，
  或你亲自完成的实测/解包/存档记录（写清版本/平台/次数/文件）。
- **没有官方数值 ≠ 不能写。** 去实测、解包、存档；做不到就写社区报价并标 `draft: true`。
- **未知只能做短注，不能把“官方没公布”做成页面主题。**

## Step 3：范文精读 + 风格卡

按顺序：

1. 读 **1 篇外部 benchmark 全文**（同页型、同游戏类型；Game8 / IGN / PC Gamer / 高质量个人站）。
   只学：开头动作、段落节奏、证据摆放、判断方式、结尾；**不抄事实、句子、标题、章节顺序**。
2. 读 **1 篇本站最佳页**，标出本站声音；没有就先用 2 篇现有页人工挑。
3. 读 persona，填 `keywords/style-cards/{页型}.md`（模板 `TEMPLATE.md`）。

> 新页型第一篇：1 篇全文 + 1 篇节选；后续：风格卡 + 2 段 300–500 词样段。
> 外部全文只用于本次写作，不提交仓库；`keywords/exemplars/` 只存 URL、来源和结构笔记。

## Step 4：问题阶梯大纲

把 H2 写成读者会问的问题，按决策顺序排，不按关键词排：

```
H1（含主词）
Quick answer（40–60 词，直接给答案/数值；末尾自然带 1 条正文胶囊）
（可选）3 条 bullet：先做什么/别做什么/去哪
H2：读者第一个下一步问题
  - 先给答案，再给证据（表/数值/截图）
  - 给一个反例或边界
  - 在决策段落里放第 2 条正文胶囊（前 70%）
> [!guide] <slug>（决策卡，紧跟“正在做选择”的段落，前 70%）
H2：第二个下一步问题
  ...
H2：常见错误 / 什么时候不适用
FAQ（≥3，玩家原话）
> [!next] <下一步标题>（文末 2~4 条路线，不计入正文 3 条内链）
（不要写 ## Related 文本列表；组件细则见 Step 4.5）
```

页型模板见 `WRITING-SPEC` §1 的表；不要一套模板套所有页。

## Step 4.5：内链计划 + V2 内链组件（硬要求）

本站是 gamewiki-base v2.1.0+。正文必须使用组件化内链，不能只写裸链接或文末 Related 文本列表。

**先做内链计划，再写正文。** 在 `keywords/intents/{slug}.md` 里列出 3~4 个目标页（同 topic 已发布 slug），并写清每个链接的落点与理由：

| 落点 | 数量 | 形式 |
|---|---|---|
| 开头（Quick answer / 导语，第一个 H2 之前） | ≥1 | 正文胶囊 `[锚文本 →](/guides/slug)` |
| 前 70% 正文（第一/第二个 H2 内） | ≥2（含开头） | 正文胶囊 |
| 决策段落之后（前 70%） | 1 | `> [!guide] <slug>` 决策卡 |
| 正文末尾、FAQ/Sources 之前 | 2~4 | `> [!next]` Bento（**不计入**正文 3 条内链） |

硬指标（`check-v2-links` 逐条卡）：

1. **正文内链 ≥3**：正文胶囊 ≥2 + `[!guide]` ≥1。**文末 `[!next]` 和 frontmatter `related` 不算**，它们只能做路线分流，不能代替正文里的提前分流。
2. **开头必须有 1 条**：放在 Quick answer 之后、第一个 H2 之前。用一句自然的下一步句子带出，例如 “If you have not picked a platform yet, start with [our PS5 vs Xbox comparison →](/guides/gta-6-ps5) before you preorder.”
3. **前 70% 至少 2 条**：读者拿到答案就会退出，**不允许把内链集中到文章最后 30%**。第二条放在第一个或第二个 H2 的决策点里。
4. **`[!guide]` 必须在前 70%**：紧跟“读者正在做选择”的段落，不能拖到 FAQ 前或文末。
5. **每条链接都要有上下文理由**：为什么现在看、看完能解决什么。禁止“相关阅读/延伸阅读”式清单；表格里的链接不产生胶囊（渲染器跳过 td/th），不要拿表格链接充数。
6. **`[!next]` 仍在文末 2~4 条**：它负责读完之后的路线，但正文里必须先有 3 条内链把读者接住。

组件写法：

- **决策卡**：`> [!guide] <slug>`。slug 必须是同 topic 已发布页，不能放表格/列表中间。
- **正文胶囊**：`[锚文本 →](/guides/slug)`，底座自动加 `guide-action-capsule`；链接必须出现在解释“为什么值得看”的句子里。
- **进阶 Bento**：`> [!next] <标题>`，每条 `> - **[路线名](/guides/slug)**: 一句话说明为什么下一步看它`。没有手写时，frontmatter `related` ≥2 会自动补 Bento。
- **双子直通**：`> [!twin] <标题>` 仅在 `TWIN_SITE_URL` 已配置时使用；块内必须含伴生站链接，否则 CTA 不渲染。每页最多 1 个。
- **禁止 `## Related` 纯文本列表**：frontmatter `related` 写 3~5 个真实 slug，由 Bento 接管。

门禁：`node scripts/check-v2-links.mjs`（内容 + 位置）和 `npm run build`（postbuild 自动跑 `--out out` 检查渲染后的 card/bento/capsule）必须全绿；失败改内容，不许放宽脚本。

## Step 5：两遍写作，不要一遍“润色”

**写作前先完整读一遍 `humanizer` 技能**（把它的 26 条 AI 写作特征当写作约束，不是写完再补）。读完在 `keywords/intents/{slug}.md` 记下本页最容易踩的 3–5 条（常见 §1 对比、§2 一句话收尾、§6 三连排比、§8 破折号、§19 装饰性加粗），写作时逐条避开；不要只做同义词替换。

**第一遍：reporter（只对事实负责）**
- 把 facts、表格、数值、截图说明、来源块摆进对应 H2。
- 不追求好听；不写过渡句；不写“总之”。
- 缺证据的地方留 `[待核实]`，不要用形容词填。

**第二遍：writer（只对读者负责）**
- 给每个 H2 写“读者为什么要在意”和“下一步做什么”。
- 加判断、对比、失败经历、适用边界；判断必须带标准。
- 把“官方没公布”改写成“我们实际看到了什么/我建议你怎么做”。
- 保留第一遍的事实和来源，不许为了顺口改数值。

## Step 6：声音编辑

逐段过 `WRITING-SPEC` §2.5 的 8 条，重点：

- 删掉“本指南将/在这篇指南中”。
- 每段问：事实、判断，还是废话？
- 形容词换成数值/地点/时间/失败次数。
- “很强/很好用”改成“在什么场景、和谁比、强多少”。
- 读出声；连续三句同样长度就改节奏。
- 一个老玩家能不能在这页找到一条他不知道的实用信息？

## Step 6.5：Humanize 检查（2026-11-20 起强制）

成稿后再完整重读一遍 `humanizer` 技能，按 26 条特征逐段自查并改写：**按段落重写（开头、收尾、句序、段落切分），不要逐句换同义词**；只改散文，不动事实、数字、日期、引号、frontmatter、代码和链接；拿不准的数字回原文核对。

通过后给 frontmatter 打标，门禁才放行：

```yaml
humanized: true
humanizedAt: "2026-11-20"
```

未打标 = 未经过 humanize 检查、不符合规范、应检查；`node scripts/check-humanize.mjs` 会逐篇列出未通过页面。

## Step 7：门禁

```bash
python scripts/lint-guides.py --fast --game {GAME_SLUG}   # L02/L18 会卡内链数量与位置
node scripts/check-frontmatter.mjs
node scripts/check-v2-links.mjs                            # 会逐篇打印 LEAD/<70% 和位置
node scripts/check-humanize.mjs --strict                   # 每篇必须 ✓（humanized + humanizedAt）
```

`check-v2-links` 常见失败：`body internal links N < 3`、`no internal link before first H2`、`only N internal links before 70%`、`[!guide] sits after 70%`。按报错把链接往前提，不要放宽脚本。

然后过 `WRITING-SPEC` §7.1 的人的門禁（12 条）。机器全绿不等于页面值得发。

## Step 8：报告

格式（≤25 行，中文）：每个文件一行 `slug | 状态 | 词数 | 新增/改动点`，
最后一行 `BLOCKERS:` 列未解决项。

**不要 git commit。不要动别人的文件。不要动图片文件。**
