---
title: "换成你的游戏:一条命令,一轮问答"
description: 填 theme.config.ts＋改 GAME_SLUG 与品牌配置,一条换肤流水线:主题 token、站名域名、内容目录、品牌图逐项替换。附完整对照表、品牌图两分钟支线和亲眼验收清单。
order: 11
---

> 移植自 AnvilWiki 手册（命令与路径已换成本模板口径）。

## 先看一个真实场景

店复制好了,但招牌还是样品站的样子。这一课一条换肤流水线完成换牌:填 `theme.config.ts`、改 `GAME_SLUG` 与品牌配置、跑两个命令——**全程只动配置与内容目录,不碰组件代码**。

## 本课做完你会拿到

- 一整个属于你的站:游戏名、主题色、品牌图、内容目录全是你的
- `node scripts/check-placeholders.mjs` 无残留的确认

### 第 1 步:填 theme.config.ts(品牌 4 项＋外观 16 token)

打开 `theme.config.ts`,把 `__XXX__` 占位值逐个换成你的真实值:品牌身份 4 项(`brandName` 站点名/`brandTagline` 一句话定位/`brandIcon` 图标路径/`heroImage` 首页大图)＋外观 16 token(底色/文字灰阶/双强调色/圆角)。

配色不知道怎么配?`PERSONALIZE.md` 里有 how-to-fish 站的完整参考案例(海洋板岩蓝＋天蓝/沙滩金),照着填一行即可。

**确认做对了**:文件里不再有 `__XXX__`。

### 第 2 步:改 GAME_SLUG 与品牌配置,同步目录改名

1. 打开 `lib/site-config.ts`:`GAME_SLUG` 改成你的游戏 slug(如 `elden-ring`);同步改 `SITE_NAME`/`SITE_URL`(`https://` 开头,结尾无斜杠)/`CONTACT_EMAIL`/`SITE_TAGLINE`;`package.json` 的 `name` 改成同一 slug。
2. 目录改名(与 GAME_SLUG 同名):`data/sample-game/` → `data/{GAME_SLUG}/`,`content/sample-game/` → `content/{GAME_SLUG}/`。
3. 跑主题同步,把 token 注入样式:

```bash
npm run sync:theme
```

**你会看到**:`styles/globals.css` 的主题标记块被更新(勿手改该块)。
**确认做对了**:`content/{GAME_SLUG}/posts/` 与 `data/{GAME_SLUG}/` 存在,旧 `sample-game` 目录已删。

### 第 3 步:生成品牌图(2 分钟,强烈建议)

文字全换了、图还是占位图,玩家一眼看出「套壳站」。终端跑:

```bash
npm run gen:brand
```

它按你的站名＋主题色生成 `public/images/site/` 四件套(icon-256/logo-full/logo-text/og-default)。**logo 与 favicon 是底座冻结件，不要用 favicon.io 或其他工具覆盖**；差异化只靠站名、色板、hero 和内容。

**你会看到**:刷新 localhost:3000,标签页图标与页头 logo 变成你的图。

### 第 3.5 步:重写法律三页（about/privacy/tos）

`app/about/page.tsx`、`app/privacy/page.tsx`、`app/tos/page.tsx` 出厂是带
`PLACEHOLDER_` 横幅的样例——**必须重写为你站点的真实文案**（E-E-A-T 信任页 + 广告 Cookie 披露），
否则 `check-placeholders` 硬门禁会拦住上线。这是故意的：法律页不许套壳。

**确认做对了**:三页无 `PLACEHOLDER_` 字样。

### 第 4 步:亲眼验收

`npm run dev` 启动,浏览器打开 [localhost:3000](http://localhost:3000),逐项检查:

- ☐ 首页标题是你的游戏(不再是 Sample Game)
- ☐ 主色是你配的颜色
- ☐ 标签页图标是你的
- ☐ 侧边导航只有你的游戏内容

再跑一次门禁,全部通过这一课才算完:

```bash
npm run build
node scripts/check-placeholders.mjs
```

## 三个经典错误(提前替你踩)

- **中途填错了**:配置文件直接改回来,重跑 `npm run sync:theme`——不会坏档。
- **目录改名只改了一处**:`GAME_SLUG`、`data/`、`content/` 三处同名,门禁报错会指出哪一处,照着改即可,不用猜。
- **跳过品牌图直接上线**:文字全换了、图标还是占位图,玩家一眼看出「套壳站」。两分钟的事,别省。

## 本课新词(就 3 个)

- **换皮(rebrand)**:把模板的示例身份换成你的游戏——这一课的全部内容。
- **GAME_SLUG**:`lib/site-config.ts` 里的一站之名,`data/` 与 `content/` 下的同名目录必须跟着它走。
- **验收**:对照清单亲眼确认,而不是「大概没问题」。

## ✅ 验收(全部成立才算完成)

- ☐ `npm run build` 无红色 error,`node scripts/check-placeholders.mjs` 无残留
- ☐ localhost:3000 上,游戏名、主题色、品牌图全是你的
- ☐ SITE_URL 填了什么你自己记得(没买域名先用 pages.dev 临时域,买好回来改)

## 下一课

店是你的了,但门面还想再顺一眼?下一课讲 theme.config.ts 的换色规矩和首页文案的正确改法——不想深究也可以直接跳去内容生产。[去第 12 课 · 主题与门面](theme-and-homepage.md)
