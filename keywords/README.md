# keywords/ 作战室

选题与趋势快响的工作目录（不进构建，只进 git，agent 与人共用）。

## 目录

| 路径 | 放什么 |
|---|---|
| `incoming/` | 趋势原始数据（Trends CSV 导出、SteamDB 截图记录等），按日期命名 |
| `gsc-raw/` | `bash scripts/gsc-pull.sh` 拉取的 GSC 28 天数据（by-date/by-query/by-page/query-page 四个维度） |
| `*-disposition.md` | 趋势处置清单：每条候选写"做/并页/不做 + 为什么 + 写什么页"，衰减期主攻 CTR 对齐 + 零竞争新页 |
| `research-*-serp.md` | SERP 调研记录（谁在占位、意图是什么、能不能打） |
| `COMPETITOR-GAP-*.md` | 竞品 sitemap 缺口分析（对面有、本站无的页） |
| `intents/` | 每页的 primary job、next questions、facts/judgments/unknowns/sources |
| `personas/` | 每站作者档案：谁在说话、玩了多少、专长/禁忌 |
| `style-cards/` | 页型风格卡：开头、节奏、人称、证据摆放、禁句 |
| `exemplars/` | 外部范文的 URL 与结构笔记（不存全文） |
| `QUALITY-CHECKLIST.md` | 发布前 12 条人的门禁（机器门禁之后用） |
| `WRITING-SPEC.md` | 写作规格书：本批次所有写作代理的唯一事实源（门禁编号与 lint-guides.py 对应） |

## 流程（一句话）

`incoming CSV` → `disposition` 按头部不做/腰部新建/尾部并页判定 → 定页型 + 写 `intents/{slug}.md`
（primary job / next questions / evidence pack）→ 读范文 + 填 `style-cards/{页型}.md` →
两遍写作 + 声音编辑 → `lint-guides.py` + `check-frontmatter` + `QUALITY-CHECKLIST.md` 全绿 → 构建验证。

完整说明见 `docs/WRITING-PIPELINE.md`。

## 方法论顶层

挖词渠道与判决框架见 `docs/sourcing.md`，选品漏斗见 `docs/game-selection.md`。
本目录只放**本游戏、本批次**的作战记录。
