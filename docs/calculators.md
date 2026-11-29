# 工具页（计算器）

游戏数值类的"精确计算"需求（伤害/价值/掉率/回本）值得做成交互工具页：
可被"xxx calculator"类查询直接命中，且公式透明 = 差异化。

## 加一个新工具（三步）

1. **复制目录**：`cp -r app/calculators/sample-tool app/calculators/{tool-slug}`，
   改写 `Calculator.tsx`（输入项 + 游戏内实际公式，注释写清公式来源）。
2. **登记**：在 `data/{GAME_SLUG}/tools.json` 加一行
   `{"slug": "{tool-slug}", "title": "…", "blurb": "…", "kw": "… calculator", "published": true}`。
3. **验证**：`npm run build` + `node scripts/check-internal-links.mjs --out out`。

## 约定

- 注册表是唯一来源：`/calculators` 索引、sitemap、noindex 判定全读它。
  `published: false` = 草稿（不进索引与 sitemap，页面自动 noindex）。
- 公式必须可溯源：解包数据（`lib/game-data.ts`）/ 官方公告 / 社区实测三选一，
  写进代码注释。**不许为计算器编造公式。**
- 从正文引用工具：相关攻略页正文内链到 `/calculators/{slug}`（L02 内链计数认可）。
- 门禁 `lint-guides.py` L04 会校验 `/calculators/*` 链接指向的工具目录真实存在。
