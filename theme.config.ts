// 主题 主题化配置（唯一入口）
// 占位值全部是 __PLACEHOLDER__ 标记；改完运行 npm run sync:theme。

export const THEME = {
  // ── 品牌信息 ──
  brandName: 'ZAT Guides',
  brandTagline: 'Survive. Build. Hold the line.',
  brandIcon: '/images/site/mark-256.webp',

  // ── 色板：接近林地与血月的暗色体系 ──
  colorBg: '#0a0d0a',
  colorSurface: '#11160f',
  colorSurfaceAlt: '#171d14',
  colorSurfaceHover: '#1e261a',
  colorLine: '#2a3324',
  colorLineActive: '#414f35',

  // ── 文字灰阶 ──
  textMuted: '#a9b49d',
  textSubtle: '#7f8a74',
  textDim: '#5d6753',

  // ── 双强调色（主色酸性苔绿，辅色锈橙）──
  accent: '#b7d96a',
  accentHover: '#c9ea7d',
  accentDeep: '#7ea63c',
  accent2: '#e0743c',
  accent2Soft: 'rgba(224, 116, 60, 0.12)',
  accent2Border: 'rgba(224, 116, 60, 0.38)',

  // ── 形状 ──
  radiusCard: '6px',
  radiusItem: '3px',

  // ── 海景背景参数 ──
  depthBottom: '#050705',
  depthGlow: '#b7d96a',

  heroImage: '/images/site/hero.webp',
}

export default THEME
