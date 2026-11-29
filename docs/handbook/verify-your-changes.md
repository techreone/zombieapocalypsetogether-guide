---
title: "改完怎么自证:验证清单与门禁"
description: 每次改动后、提交前的自证清单:本地五项门禁各守什么、build + wrangler 直传上线门禁怎么核验、产物断言查什么,以及安全与性能底线——定制时别拆模板内置的防线。
order: 4
---

> 移植自 AnvilWiki 手册（命令与路径已换成本模板口径）。

## 你现在在哪,这章解决什么

改代码容易,自证「我没改坏」难——这一课是每次改动后、提交前的固定动作。**查询手册:改完什么翻什么节。**

## 本地验证清单(每次改动后,提交前)

```bash
npm run lint                 # frontmatter＋内链＋占位符三合一门禁(改了 posts/ 时必跑)
npm run check:seo            # SEO 修复项回归(改了模板/配置时)
npm run check:audit          # SEO 全量审计(发版前)
node scripts/check-placeholders.mjs  # 占位符残留扫描(换肤/新站时必跑)
npm run build                # 全站构建(prebuild 自动生成 sitemap/llms.txt/RSS＋校验 frontmatter)
```

两条特例:**改了路由或 `lib/` 下的解析逻辑 → 必跑 build**(构建期错误只在构建时暴露)。

## 上线门禁(本地 build + wrangler 直传)

2026-11-20 起默认不走 GitHub Actions。发布步骤是：`npm run build`（`SKIP_INDEXNOW=1`，构建期不对外提交）→ `npx wrangler@4 pages deploy out --project-name=<项目> --branch=main --commit-dirty=true`（Workers 站用 `npx wrangler@4 deploy`）→ 回读最新 deployment `status=success` → `curl` 线上确认新构建。**build 红了就不要直传**。完整说明见 `cf-deploy/LOCAL-DEPLOY.md`。

**部署失败怎么定位**:看本地 `npm run build` 的最后一行和 `wrangler` 输出——修完重新 build + 直传；**不要去查 GitHub Actions**。

## 产物断言(build 之后,5 分钟)

```bash
ls out/*.html | wc -l        # 页面数＝预期内容页数＋系统页数(防缺页)
node scripts/check-internal-links.mjs --out out  # 产物内链无死链
node scripts/check-placeholders.mjs  # out/ 中无 PLACEHOLDER/example.com 残留
```

sitemap.xml/llms.txt/feed.xml 已生成(prebuild 产物,缺一个就是构建被动过)。

## 安全底线(已内置,定制时别拆)

- **结构化数据集中组装**:给 Google 看的数据卡片统一走 `lib/schema.ts`——新增数据字段时沿用它,**别自己手拼**。
- **赞助链接**:对外合作链接统一加 `sponsored nofollow`;外链统一 `noopener`。
- **隐私政策与代码一致**:about/privacy 页写的数据收集与广告 Cookie 说明,必须和 `lib/ads.ts` 的实际配置一致;写着不存在的功能就是虚假披露。
- **密钥不进库**:敏感值不进仓库,示例 key 不提交。

## 性能底线(动代码层时守住)

- **静态导出**:不引入服务端运行时;交互用浏览器原生能力＋极少量脚本。
- 图片走模板管线(sharp 压缩 WebP,`npm run gen:brand`/`npm run og` 生成)。
- 改完验跑分:`npm run build && npm run preview`,浏览器 Lighthouse 面板打分——别在你手里破功。

## 卡住了怎么办

- **「本地绿了线上没变」**:确认 build 后真的跑了 `wrangler` 直传，并回读最新 deployment `status=success`；**push 不会自动上线**。
- **「页面数对不上」**:先查 draft 与日期过滤,再查 `content/{GAME_SLUG}/posts/` 是否缺文件。

## ✅ 验收(全部成立才算完成)

- ☐ 本地 build 成功 + wrangler 直传成功 + 最新 deployment `success` + 线上内容是新构建
- ☐ 本地五项门禁你跑过一遍且知道各守什么
- ☐ 新增数据字段时记得沿用 lib/schema.ts,不手拼
