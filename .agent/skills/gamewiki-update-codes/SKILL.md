---
name: gamewiki-update-codes
description: 兑换码同步——把新码/过期码合并进 codes 页 frontmatter，不编造、不删过期码
---

# gamewiki-update-codes

把用户给的新码（以官方来源为准）合并进 `content/{GAME_SLUG}/posts/` 下 codes 页的 `codes:` 数组。

## 流程

1. **要来源**：码只来自亲眼所见（游戏内截图/官方公告/官方 Discord-Twitter），每个码记 `source`。
   用户只说"网上有个码"而无来源 → 标 `draft` 或拒绝写入，**绝不编造**。
2. **写 CSV**（`codes-sync.csv`，列：`slug,code,reward,status,expiryDate,source`，
   `status` 只能是 `active`/`expired`）。
3. **干跑**：`node scripts/sync-codes.mjs codes-sync.csv --dry-run`，核对计划（新码前置/过期翻转）。
4. **执行**：去掉 `--dry-run` 重跑；把触碰页的 `lastUpdated` 改为当日。
5. **验门禁**：`python scripts/lint-guides.py --fast --game {GAME_SLUG}`（F14）+ 构建。

## 红线

- 过期码翻转 `status` 保留，**不删除**（过期区是内容，不是垃圾）。
- 目标页不存在时脚本会全量中止 —— 先建页（按 WRITING-SPEC §6），再同步。
- 不要 git commit（调用方统一提交）。
