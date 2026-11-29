// 站点 站点配置（唯一事实来源）──────────────────────────────────────────────
// 上线前必须替换所有 PLACEHOLDER_ 值；改完运行：
//   node scripts/check-placeholders.mjs   构建产物扫描，必须 0 命中

/** 站点品牌（页头/页脚/TDK/JSON-LD publisher） */
export const SITE_NAME = 'Zombie Apocalypse Together Guides'

/** 正式域名（含协议，末尾无斜杠；本地开发时用 http://localhost:3000） */
export const SITE_URL = 'https://zombieapocalypsetogether-guide.wiki'

/** 双生站地址（本站在线伴侣站 ? 单站发布留空；仅当配置后 [!twin] 短代码才渲染） */
export const TWIN_SITE_URL = ''
export const TWIN_SITE_NAME = ''

/** 联系邮箱（about/privacy 页脚） */
export const CONTACT_EMAIL = 'hello@zombieapocalypsetogether-guide.wiki'

/** 品牌资源路径（public/ 下） */
export const SITE_LOGO_ICON = '/images/site/mark-256.webp'
export const SITE_LOGO_MARK = '/images/site/mark-256.webp'
export const SITE_LOGO_FULL = '/images/site/mark-512.webp'
export const SITE_LOGO_TEXT = '/images/site/logo-text.webp'
export const DEFAULT_OG_IMAGE = '/images/site/og-default.webp'

/** 站点一句话定位（llms.txt / TDK 默认值） */
export const SITE_TAGLINE = 'Practical co-op survival guides for Zombie Apocalypse Together: first-day routes, base builds, Blood Moon defense and loot runs.'

/** 站点类型：wiki | guide | news | tool —— 影响 TDK 后缀与 JSON-LD 类型 */
export const SITE_KIND = 'guide'

/** 游戏目录名（data/ 与 content/ 下的游戏目录；data/sample-game/ + content/sample-game/posts/） */
export const GAME_SLUG = 'zombie-apocalypse-together'

/** Google Search Console HTML 标签验证码（留空则不输出 meta；验证后填入 content） */
export const GSC_VERIFICATION = ''

/** 默认 TDK 标题（layout metadata default） */
export const DEFAULT_TITLE = `${SITE_NAME} — Zombie Apocalypse Together Wiki & Survival Guide`
