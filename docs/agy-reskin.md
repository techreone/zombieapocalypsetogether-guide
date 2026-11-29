# AGY 换肤任务书（每站复用）

新游戏站的视觉个性化走这份任务书：审美决策交给 agy（Antigravity），方向拍板在用户，
工程落地在本模板 agent。流程本身见 `agy-frontend-design` skill（默认快档：一面一稿、零自检）。

## 输入（调用方准备）

1. 游戏官方美术 3-5 张（Steam 头图/关键场景/主色板来源）+ 站点名 + GAME_SLUG。
2. 本模板仓库（换肤只动 §输出清单 的文件）。

## 输出（agy 交付物）

1. `theme.config.ts` 18 token 的值（16 外观 + `depthBottom`/`depthGlow`）——对照 `PERSONALIZE.md` 参考案例格式。
2. 首页 hero 图（`public/images/site/`，1920w webp）+ 品牌四件套重生成（`npm run gen:brand`）。
3. `components/icons/ThemeIcons.tsx`（本游戏的主题图标库，导出名由 agy 定；先例：how-to-fish 的 `FishingIcons`）。
4. 首页 hero/卡片区微调（如需）：只动 `app/page.tsx` 的 hero 区块结构，不动路由与数据流。

## 硬约束（≤5 条，其余交给 agy 审美）

1. **只动四处**：`theme.config.ts` + `public/images/` + `components/icons/ThemeIcons.tsx` + `app/page.tsx` 的 hero 区块。
   路由、内容契约（单 H1/frontmatter）、门禁脚本、广告接线一行不许动。
2. **对比度实算**：正文/背景 ≥4.5，列出实测值（不是"看着还行"）。
3. **禁用形态只按字面**：检测规则看 class 名/文案字面，不看颜色（模板 P5 补丁，见 silverpines TEMPLATES-PATCHES 类经验）。
4. **背景沿用机制**：深海滚动渐变只调 `depthBottom`/`depthGlow` 两个 token，
   不许另起背景系统、不许加 scroll 监听（`DepthBackground` 已是唯一滚动监听）。
5. **先出风格卡**：≤150 行单文件风格卡（色板 + 圆角 + 组件三态 + 动效），用户拍板后再落代码。

## icons 约定

`components/icons/` 目录留给各站自建（模板不回写游戏图标）：
`ThemeIcons.tsx` 默认导出游戏主题图标（lucide 风格，currentColor），`app/page.tsx` 与卡片引用它。
换肤时没有图标需求可留空目录（勿删 `.gitkeep`）。
