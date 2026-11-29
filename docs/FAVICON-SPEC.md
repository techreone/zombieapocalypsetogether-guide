# Favicon 生产系统：通用标（默认）+ 双轨（opt-in）

> **⚠ fleet 强制规则（2026-10-25 定案，2026-11-19 哈希去指纹升级）**：游戏站 favicon/logo **只用底座出厂的暖白线框手柄标**，视觉效果锁定。
> 建站时**禁止**创建 `public/images/site/mark.svg`、**禁止**生成 `public/favicon.svg`、**禁止**跑本文 Track A/B、
> **禁止**用 `cutout-favicon.py` 重新调色/重绘。`scripts/favicon/gate.mjs` 会校验手柄标视觉一致性，并**强制要求通过 `npm run gen:brand` 领取全网独占哈希（禁止沿用出厂共有 md5）**。
> 只有站长在任务里明确点名「这站要自己的纹章/图符」才走双轨，并需 `npm run gen:brand -- --custom-mark`。
> 本条优先于本文其余所有内容。

> 目标：fleet 统一品牌 + 每站 favicon 免设计。**默认走通用标（Track U）**；
> 字母纹章（A）与主题图符（B）降级为旗舰站 opt-in。
> 参照标杆：roguewiki「RW」/ Mistfall「M」（质感）· game8 / IGN（网络通用标模式）。

## U. Track U：通用手柄标（2026-09-30 定案，fleet 默认）

一枚**暖白线框手柄标**全 fleet 共用，2026-10-25 冻结为唯一合法源（此前按站点 tint 会漂成粉色，已废弃）。

- **源件（出厂即成品，不要再加工）**：
  `public/images/site/mark-256.{png,webp}`、`mark-512.{png,webp}`、
  `public/favicon-{16x16,32x32,48x48}.png`、`public/favicon.ico`、`public/apple-touch-icon.png`。
  位图已按 180/48/16/32 分级叠好不透明底，直接随 fork 出厂。
- **禁止**：跑 `cutout-favicon.py --tint` 重新调色、AI 重画手柄、换主题色、生成 `mark.svg`/`favicon.svg`、字母徽章。
- **验收**：`node scripts/favicon/gate.mjs --no-svg --dir <public目录>`，md5 校验标准标 + 位图齐全 + 16px 剪影存活。
- **品牌行**（侧栏 + 页头，机制已存在于 `LeftSidebar.tsx` / `MainHeader.tsx`）：
  `mark-256.webp` 图标 + **Michroma 活文字站名**（`@font-face` 于 `styles/globals.css`；站名 uppercase 宽字距，
  字长分档缩字号防溢出）+ 展开/收起 chevron（`sidebar-expanded` class 挂 `<html>`）
- **⚠ 位图路线收尾清单**（试点踩过）：删除旧 `favicon.svg` 并从 `app/layout.tsx` icons 里摘掉
  svg 引用（否则浏览器优先用旧标）；`serve-static.mjs` 已补 ttf MIME
- **浅色主题注意**：标准标是暖白线框，浅色页头下对比可能不足——**改页头底色来适配，不许改标**。

## U2. 品牌排版：Michroma 的使用边界（2026-09-30 用户定案）

Michroma（OFL 单字重）承接全站「装饰性文字」，**阅读性内容一律不吃**——细线有设计感，但正文标题可读性优先：

| 吃 Michroma（装饰） | 不吃（阅读） |
|---|---|
| 品牌行站名（侧栏 + 页头） | 文章正文 h1/h2/h3（Oswald，`.guide-prose` 已回退） |
| 区块标签（`.title-text`，FEATURED GUIDES 等） | 卡片文章标题（Card h3 用 `.font-oswald`） |
| TOC / RELATED POSTS 等面板标签 | 正文全文、表格、面包屑当前页 |
| 页头导航（`.header-action`，10.5px uppercase） | 新闻摘要、代码块内容 |
| hero 欢迎横幅 h1（16px，视觉即横幅装饰） | |
| callout 标题、404 页、CodesBlock 标签 | |

工程要点：
- `.font-heading` 语义已收窄为「装饰性展示标签」= Michroma；阅读性标题挂 `.font-oswald`（Oswald 由 next/font 加载，变量 `--font-oswald`）
- **`font-synthesis-weight: none` 必须挂在所有 Michroma 文字上**：它没有 700 字重，`font-bold` 会触发浏览器假粗（描边发虚），禁用后粗体指令自动回落 400 细线——「细线替代粗线」由这一行强制执行
- Michroma 比正文 sans 宽约 50%，换算字号 ≈ 原 px × 0.6（17px semibold sans ≈ 11px Michroma）
- 长站名/长标签防溢出：字长分档缩字号（见 LeftSidebar brand-text 的实现）

## 1. Track A/B（opt-in，旗舰站特版）

仍按下述双轨文档执行；通用标铺开后，站级特版（如某站想要自己的纹章）走这里，
产出会覆盖该站的通用标，git 历史可回滚。

## 2. 双轨与轨道决策（opt-in 时使用）

| 轨 | 形态 | 生产方式 | 适用 |
|---|---|---|---|
| **A 字母纹章** | 艺术字体字母 + 金属渐变 + 环饰 | 引擎全自动，一条命令 | 站名选字读起来成立（RW / AC / MD2） |
| **B 主题图符** | 游戏母题的手绘 SVG | 独立设计会话 + 审核循环 | 选字不成立（How to Fish），或游戏有强视觉母题想直接用 |

**轨道决策（建站 agent 在建站时做一次，写进 site-config 的 `favicon.mode`，缺省自动）**：

1. 先跑 `pick-letters` 推导字母组合（见 §2）。
2. 判断**选出的字母读起来是否成立**——这是模型判断不是公式：
   - 成立：Rogue Wiki→RW ✓ / Ace Combat→AC ✓ / Minecraft Dungeons 2→MD2 ✓
   - 不成立：How to Fish→HF ✗（读不出含义）· 单字母无识别度 ✗ · 缩写有歧义 ✗
3. 成立 → A；不成立 → B。游戏有强母题（鱼钩/像素门/骷髅/列车）且想用 → 也可主动选 B。

## 1. 产物标准（**仅 Track A/B opt-in 适用**；Track U 手柄标站禁止照此生成）

> Track U（fleet 默认）不看本节：手柄标已随 fork 出厂，`mark.svg` 与 `favicon.svg` 都不该存在。
> 本节只在站长点名走站级特版时使用，且必须 `gen:brand -- --custom-mark`。

`gen-sizes` 仅用于**站长点名的站级特版**；Track U（fleet 默认）不使用：默认站没有 `mark.svg`，真源是出厂位图（`mark-256/512` + 五个 favicon 位图）。

- `public/images/site/mark.svg` —— 真源（页内 logo 与 favicon 同源）
- `public/favicon.svg` + `favicon-16x16.png` + `favicon-32x32.png` + `favicon-48x48.png` + `apple-touch-icon.png`(180) + `favicon.ico`(16/32/48 多分辨率)
- `public/images/site/icon-256.webp` —— 仅示例 catalog 使用；品牌行 logo 固定用 `mark-256`，不随特版换

生成后跑 `npm run gen:brand` 刷新页内 logo 其余件套（og 图等）。

## 2. Track A：字母纹章（全自动）

```bash
B=<本底座仓库>/scripts/favicon
node $B/gen-monogram.mjs --name "Ace Combat 8 Wiki" \
  --theme ./theme.config.ts --out ./public/images/site/mark.svg
node $B/gen-sizes.mjs --mark ./public/images/site/mark.svg --out ./public
node $B/gate.mjs --dir ./public
```

- **选字**（`pick-letters.mjs`，确定性）：剥品类后缀与停用词 → 前两个实义词首字母；末尾数字追加（MD2）；单词 ≥8 字母取前两个。`--letters` 可覆盖。
- **字体库**（`fonts/fonts.json`，全 OFL，`--font <id>`）：建站 agent 按题材挑，不挑默认 cinzel。
  | id | 风格 | 适用题材 |
  |---|---|---|
  | cinzel | 罗马碑刻衬线 | 奇幻/RPG/史诗（默认最稳） |
  | playfair | 高对比迪多衬线 | 悬疑/叙事/经营模拟 |
  | pirata | blackletter | 暗黑/海盗/恐怖 |
  | medieval | 中世纪手写 | 中世纪/生存建造 |
  | orbitron | 几何科技 | 科幻/太空/军事科技 |
- **金属色族**（`metal.mjs`，自动）：按主题 accent 色相映射——暖金(15-70°)/玉(70-160°)/钢青(160-215°)/铁灰(215-285°，紫色相强制落此防 AI 紫)/铜(其余)。底色取主题 colorBg 压暗。
- **布局（RW 基准，2026-09-30 第二版定稿）**：默认 `--deco plain`——**字母撑满瓦片**：双字母总宽 ≈90%（58/64）、含错位总高 ≈60%，**咬合按字形包围盒算视觉实叠**（`--overlap 14` 默认，advance 算法会被 sidebearing 吃掉而空转），后字母下沉 `--stagger 5`。金属倒角三层：下沉暗边(+1.4)/上提受光边(−0.9)/渐变主体。**环饰是选项不是默认**——环会吃掉字号（第一版教训：环内字高只有 35%，被用户打回）。
- **撞标检查**：定字体+字母前，对照 `my-sites` 技能的站清单确认「同字母+同字体+近似色族」未被占用。

## 3. Track B：主题图符（独立设计会话 + 审核循环）

### 3.1 设计会话任务书模板（派发时填空）

> 把下面整段交给设计子代理（可访问目标站仓库与 gamewiki-base 引擎）：

````
任务：为 {GAME_NAME}（{SITE_URL}）设计一枚 favicon mark.svg。

【游戏理解——先做】
读站内 content/ 与 site-config，提炼：游戏类型、核心玩法循环、视觉母题（≥3 个候选，
如：鱼钩/海浪/渔获；像素门/地牢/火把）、官方主视觉色彩。把提炼结果写进报告。

【硬约束——照抄，不许自创】
1. 几何一律在 64×64 网格构造，安全区 8..56，笔画不贴边。
2. 零 <text>、零 emoji、零渐变(除非作金属材质)、零发光、零投影、零外部引用。
3. 16px 必须仍是可辨认的单一剪影——唯一验收标准，风格让位于它。
4. 最多 2 个色相；底色可用主题深色，图形用主题 accent 或其同色相变体。
   主题色：colorBg={COLOR_BG} accent={ACCENT} accent2={ACCENT2}
5. 手写 path（矩形/圆/多边形组合可以），元素总数 ≤ 40。

【流程——设计→自审→打回循环】
1. 出 2-3 个 motif 草案，自己选定 1 个（说明为什么它在 16px 最立得住）。
2. 写 SVG 到 {OUT_PATH}（默认 public/images/site/mark-draft.svg）。
3. 自审（每轮都做，逐条回答）：
   - 16px 读作什么？（把渲染出的 16px 图放大目检，不许只看 128px）
   - 与游戏母题的关联依据？
   - 对照「AI 廉价感禁项」：紫蓝渐变/发光/粒子/大圆角胶囊/堆砌符号/装饰飘带/阴影——有没有？
4. 渲染与门禁（每轮必跑）：
   node {ENGINE}/gen-sizes.mjs --mark {OUT_PATH} --out {TMP_DIR}
   node {ENGINE}/gate.mjs --dir {TMP_DIR}     # 必须 GATE PASS
5. 门禁 PASS 且自审清单全过 → 把 mark-draft.svg 定稿为 mark.svg，报告结束。
   不过 → 按失败项修改重绘，最多 5 轮。
6. 5 轮仍不过 → 停止，写 BLOCKED-FAVICON.md（卡点+已试方案），请求人工裁决。
````

### 3.2 审核循环协议

- **确定性层**：`gate.mjs` 必须 PASS（见 §4），每轮都跑。
- **风格层**：设计者自审 + 主 agent 终审（看 128 与 16 放大图），清单见 §3.3。
- **轮次上限**：5 轮。仍不过 → BLOCKED-FAVICON.md + 用 Track A 产物保底（站不能没有 favicon）。
- **打回要具体**：每轮打回意见必须指出「哪个清单条目没过 + 图上哪里的问题」，禁止笼统「不好看」。

### 3.3 风格化审核清单（每轮必过，A/B 两轨通用）

- [ ] 16px 读作单一剪影，能一句话说出「读作什么」
- [ ] 字母线：字母占瓦片 ≥85% 宽 / ≥55% 高（RW 基准）——字号过小 = 打回项
- [ ] 与游戏主题强关联，能给出 motif 依据（字母线：字体/色族与题材匹配）
- [ ] ≤2 色相（金属材质的同色相明暗档不算新色相）
- [ ] 零 AI 廉价感：紫蓝渐变 / 发光霓虹 / 粒子光斑 / 大圆角胶囊 / 堆砌通用符号（盾+星+翅+闪电）/ 装饰飘带 / 阴影
- [ ] 64 网格安全区 8..56，光学居中于 (32,32)
- [ ] 环境无关：无 `<text>`、无外部引用、元素 ≤40（gate 会再查一遍）
- [ ] 金属线特有：渐变只作为材质（同色相亮-中-暗三档），禁止装饰性多色渐变

## 4. 确定性门禁（gate.mjs 检查项）

| 项 | 阈值 | 防的退化 |
|---|---|---|
| 五件产物齐全 | svg/16/32/180/ico | 缺 16px 或 ico 导致标签页糊 |
| SVG 无 `<text>`/外部引用/元素≤60 | — | 换机器渲染变样、过复杂 |
| 主体像素占比（180px，瓦片内） | 4%–85% | 空图 / 糊满 |
| 主体/底色对比度 | ≥2.0:1 | 16px 糊成一片 |
| 16px 剪影存活 IoU（直渲 vs 缩放） | ≥0.50 | 小尺寸形状散架 |
| 直渲/缩放一致性 | Δ≤45 | svg 与 png 不同源 |

## 5. Fleet 撞标登记（约定）

新 mark 定稿时在本文件末尾追加一行：`域名 | 字母/图符 | 字体或母题 | 色族`。
选字母/字体前先扫这张表，同字母+同字体组合需换字体或换色族。

| 站 | 标识 | 形态 | 色族 |
|---|---|---|---|
| rogue.wiki | RW | 衬线字母（AI 位图） | 金 |
| ace-combat.wiki | AC | Cinzel + ring | 钢青 |
| mistfall 站 | M | 圆形纹章（AI 位图） | 金 |
