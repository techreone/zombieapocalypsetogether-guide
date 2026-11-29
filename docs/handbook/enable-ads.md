---
title: "开广告:时机与接入"
description: "排名稳了再开广告:先过自查清单(自有域名/15-20 篇/内置法律页),按本课自查清单逐项体检,通过后再把编号填进 `lib/ads.ts`——未配置的位置不渲染,收入全归你。"
order: 22
---

> 移植自 AnvilWiki 手册（命令与路径已换成本模板口径）。

## 先看一个真实场景

数据面板开始有数了,一个诱惑随之而来:把广告位开起来,访客来了就能赚钱。先记住一句:**广告是变现手段,不是起量手段**。有站长排名没稳就开广告,主关键词从第一名一路下滑,撤掉广告才恢复——为几块钱赌排名,是最贵的省小钱。

## 先说时机:三个条件再拨开关

- **同类站原则**:Google 第一页的对手都没挂广告时,你也不挂。
- **核心词进过前两页**:排名的底子有了,广告的稀释才伤不到你。
- **首版 10-15 篇之后内容还在周更**:广告放大的是已有流量,不能替代它。

其中 Adsterra 是零流量门槛的回血位(AdSense 被拒或等待期先挂它):<a href="https://www.adsterra.com/" rel="sponsored nofollow">Adsterra 官网注册</a>。接入主路只有一条:**直接注入、永不用 iframe**——模板的 `components/Adsterra*.tsx` 组件已代劳(Native 是官方 `invoke.js + container` 直挂,多 Banner 用串行队列逐个加载破 `atOptions` 串号),你要守的合规三条件是广告**可见、按原始尺寸、一份代码一个位**(Adsterra 反欺诈政策打击的是 1×1 隐形 iframe、复制缩放广告码这类刷量);血的教训:iframe 套广告会吞点击压 CPM(实测 15,804 展示 0 点击),谁加 iframe 谁负责掉的收入。Social Bar 直接贴;**Popunder 全站禁用**——体验差且 Google 明令禁止,`ads:setup` 自 2026-11 起不再建 Popunder 位,存量站已全部下架。

## 第一步:申请 AdSense(先自查,别急着交)

**申请前对照清单**(缺一项都容易被拒):

- ☐ 自有域名(用 pages.dev 免费域名基本过不了审)
- ☐ 15 到 20 篇真实内容(不是空壳)
- ☐ 隐私政策页和服务条款页(**模板已自动内置**,不用你做)
- ☐ 网站打开无死链(`npm run lint` 通过)

**懒人通道:让 AI 做一次逐项体检**。按本课清单逐项自查(内容原创度、隐私页广告 cookie 披露、过期码、空分类……模板已解决的项自动给证据),输出 Pass/Fail/Unknown 表格。两条纪律:**口头「应该没问题」不算过**——每项要么有证据,要么写明缺什么;**有 Blocker 别交**,修完再交,被拒记录跟着账户走。

**怎么做**:打开 [adsense.google.com](https://adsense.google.com) → 添加你的网站 → 等审核(几天到两周)。
**被拒了怎么办**:九成是「内容价值不足」——按产页流水线再写 5 到 10 篇,过两周再申请,不影响后续。

## 第二步:把广告编号填进网站

> **Adsterra 不用手工填**(2026-10-24 定案):在站点仓库根目录跑
> ```bash
> npm run ads:setup          # 建站(若缺) → 后台建 9 个库存位 → 取码 → 写 lib/ads.ts（展示仍由 AD_UNITS_ENABLED 控制）
> npm run ads:setup -- --dry-run   # 只看会做什么,不动任何东西
> ```
> 它会自动在 Adsterra 后台建好本站(9 个库存位、分类 3、不接成人流量;Popunder 已永久移除),再把 Social Bar / Native / 300×250 / 320×50 / 728×90 / 160×600 的代码写进 `lib/ads.ts`,全程约 70 秒。**建位是库存,不等于展示**——当前舰队实验只开 SocialBar + NativeBanner,其余位由 `AD_UNITS_ENABLED` 关闭。跑完 `npm run build` 后，用 `npx wrangler@4 pages deploy out --project-name=<项目> --branch=main --commit-dirty=true` 直传（Workers 站用 `npx wrangler@4 deploy`）。**AI 建站时这一步是上线链的固定环节,不会来问你。** 策略唯一真源:`D:\Project\fleet-dash\AD-POLICY.md`;细节与四个坑见 `~/.config/agents/skills/gamewiki-launch/ADSTERRA.md`。

审核通过后,AdSense 给你 1 个发布商编号和若干广告位编号。网站广告位集中在 `lib/ads.ts`,填上就亮:

1. AdSense 后台 → **广告** → 按广告位,拿到发布商 ID(`ca-pub-` 开头)和各广告位 key
2. 打开 `lib/ads.ts`,把出厂的 `PLACEHOLDER_` 占位值换成你的编号:

| 常量(照抄,区分大小写) | 填什么 |
|---|---|
| `ADSENSE_CLIENT` | 发布商 ID(ca-pub- 开头) |
| `ADSTERRA_*` 各 key | Adsterra 各广告位 key/脚本 URL(**交给 `npm run ads:setup` 自动填,一般不用手抄;不用就留空**) |

3. 保存后本地 `npm run build`，再用 `npx wrangler@4 pages deploy out --project-name=<项目> --branch=main --commit-dirty=true` 直传（Workers 站用 `npx wrangler@4 deploy`）；`git push` 只同步源码，不会更新线上。详见 `cf-deploy/LOCAL-DEPLOY.md`。

**当前舰队实验期你会看到**:SocialBar(全站,行为触发)+ 正文第 2 段后的 **1 个 NativeBanner**,桌面/移动同一套。页头 728×90、侧栏 160×600、正文 300×250、移动底部 320×50 的代码都已埋好,但被 `AD_UNITS_ENABLED` 关闭,所以不展示——这是当前策略,不是没配好(新站广告填充要几小时到几天,先空白正常)。
**确认做对了**:展示开关集中在 `lib/ads.ts` 的 `AD_UNITS_ENABLED`;当前只有 `socialbar` / `native` 为 true。不要按旧文档恢复“9 位全开”;要改先读 `D:\Project\fleet-dash\AD-POLICY.md`。广告位懒加载,Lighthouse 照样满分。

## 第三步:审核通过当天,去办收款三件事

广告上线,钱开始积累——但从「后台有余额」到「钱进银行卡」隔着几道有周期的验证。**审核通过当天就把收款三件事办掉**(W-8BEN 税表/PIN 明信片/电汇绑卡),别等攒到 $100 才发现钱取不出——下一课整套流程。

## 对收入的合理预期

- 黄金窗口是游戏爆发后的 **2 到 8 周**。头 1 到 2 周收入为零是正常的,不是失败。
- 收入公式 ≈ 页面数 × 排名 × 每千次浏览收入(RPM)。前 30 天拼页面数量,之后拼排名(保鲜+内链)。

## 三个经典错误(提前替你踩)

- **排名没稳就开广告**:为了日均几块钱赌主关键词的位置,赔率极差。
- **常量名抄错大小写**:广告位永远空白,还以为被拒了——常量名区分大小写,照表抄。
- **只顾开广告忘了收款验证**:PIN 4 个月不验证会暂停广告展示,钱不丢但收入断档——下一课现在就办。

## 本课新词(就 3 个)

- **AdSense**:Google 的广告中介,广告被看到/被点,按月结算给你,收入全归你。
- **RPM**:每千次浏览的收入,排行榜页和兑换码页通常最高。
- **发布商 ID**:AdSense 分给你的 `ca-pub-` 身份号,全站广告的总开关。

## ✅ 验收(全部成立才算完成)

- ☐ 广告常量都填了(或明确只开部分位置),广告在线上真实展示
- ☐ 收款三件事已启动(下一课)
- ☐ 心里有预期:头两周收入为零是正常的

## 下一课

广告位亮了,钱怎么真正到你卡里?下一课:收款三件事——W-8BEN、PIN、电汇,审核通过当天就办。[去第 23 课 · 收款三件事](get-paid.md)
