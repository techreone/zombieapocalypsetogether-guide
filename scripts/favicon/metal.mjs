// 金属色族：从主题 accent 色相自动映射到金属质感梯度（亮/中/暗/沉 四档 + 环用两档）。
// 设计依据 docs/FAVICON-SPEC.md：金属渐变是「材质」不是装饰；紫色相强制落 iron 防 AI 紫。

function hexToHsl(hex) {
  const m = hex.replace('#', '')
  const r = parseInt(m.slice(0, 2), 16) / 255, g = parseInt(m.slice(2, 4), 16) / 255, b = parseInt(m.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0))
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return { h: h * 60, s, l }
}

function darken(hex, f) {
  const m = hex.replace('#', '')
  const c = [0, 2, 4].map(i => Math.round(parseInt(m.slice(i, i + 2), 16) * (1 - f)))
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')
}

// 家族四档：[亮, 中, 暗, 沉(深度层/描边)]，ring 是装饰环双档
export const FAMILIES = {
  gold: { stops: ['#f9eecd', '#d3a959', '#7c5a22', '#4a3514'], ring: ['#d9b56a', '#7a5c24'] },
  steel: { stops: ['#f4fbfd', '#9fc5d3', '#48707f', '#26414c'], ring: ['#b7d4dc', '#4e6e7a'] },
  copper: { stops: ['#fadcc0', '#cd8b52', '#7c4a20', '#4e2e12'], ring: ['#d9a06a', '#7a4c24'] },
  jade: { stops: ['#eaf8ed', '#8cc79b', '#3f7350', '#234630'], ring: ['#a8d8b2', '#446e4e'] },
  iron: { stops: ['#eef2f6', '#93a0ac', '#4c555f', '#2a3037'], ring: ['#aab6c0', '#4c565e'] },
}

export function familyFromAccent(accent) {
  const { h } = hexToHsl(accent)
  if (h >= 15 && h < 70) return 'gold'
  if (h >= 70 && h < 160) return 'jade'
  if (h >= 160 && h < 215) return 'steel'
  if (h >= 215 && h < 285) return 'iron' // 紫色相落铁灰，防「AI 紫渐变」
  return 'copper'
}

export function bgColorFromTheme(colorBg) {
  return darken(colorBg || '#141a20', 0.25)
}

export function family(name) { return FAMILIES[name] || FAMILIES.gold }
