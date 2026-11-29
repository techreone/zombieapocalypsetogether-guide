---
name: gamewiki-find-keywords
description: 挖词选品——多渠道挖候选、SERP 快验、判决打分，落盘决策表
---

# gamewiki-find-keywords

按 `docs/sourcing.md`（9 渠道 + 意图满足度 + 判决框架）与 `docs/game-selection.md`（四层漏斗）执行的选品 skill。

## 流程

1. **输入收集**：目标市场/预算/已有机型偏好（问用户，不假设）。
2. **多渠道挖候选**（agent 自助 + 用户回填并行）：
   自助：SteamDB Trending（反爬则换 steamcharts/二手汇总）、Trends RSS、old.reddit、
   CrazyGames sitemap；用户通道：TikTok 登录墙贴链接、付费工具（Ahrefs/SimilarWeb）回填。
3. **逐候选 SERP 快验**：点开结果页看意图（泛词噪音核查：搜索量≠需求匹配；
   意图错位整页 = 强可做信号），记"谁在占位、答什么题、能不能打"。
4. **判决打分**：需求轨打分 + 早期爆发轨（独立发布者 ≥3 非官方非搬运/横跨 ≥2 类平台/
   非官方互动 ≥20 次或播放 ≥500 且复查时仍在涨）+ KD 分档，未测项点名标注。
5. **落盘**：`keywords/game-pipeline.md` 决策表（做/不做/考虑 + 3/7/14/28 天复查日），
   **不覆盖用户已写结论**；定级后交接 `docs/game-selection.md` 四层漏斗。

## 红线

- 禁编造数据；未测 ≠ 零；平台内流量 ≠ 独立需求；拍板在用户。
- 需求信号至少两个独立来源交叉确认（双源规则），单来源先观察一周。
