// 选字逻辑：从站名推导字母纹章的字母组合。
// 规则（确定性部分在这里，"选出的字母读起来是否成立"由建站 agent 判断，见 docs/FAVICON-SPEC.md）：
//   1. 剥掉通用品类后缀（Wiki/Guide/DB…）与停用词（to/the/of…）
//   2. 取前两个实义词首字母；末尾若是数字则追加（Minecraft Dungeons 2 → MD2）
//   3. 只剩一个实义词时：词长 ≥8 取前两个字母，否则取首字母
// 返回 { letters, significant, candidates }；candidates 给 agent 参考用。

const GENERIC_SUFFIX = /^(wiki|wikia|guides?|handbook|companion|compendium|database|archive|dex|home|site|fans?|hq|center|hub)$/i
const STOPWORDS = new Set(['to', 'the', 'of', 'a', 'an', 'and', 'for', 'in', 'on', 'at', 'by', 'with', 'or'])

export function pickLetters(name) {
  const words = String(name).trim().split(/\s+/).filter(Boolean)
  const kept = []
  for (const w of words) {
    if (kept.length && GENERIC_SUFFIX.test(w)) continue // 只剥尾部分缀
    if (kept.length && STOPWORDS.has(w.toLowerCase())) continue
    kept.push(w)
  }
  // 首词本身是分缀的极端情况（"Wiki of …"）不处理，站名不该这么起
  const significant = kept

  let letters = ''
  if (significant.length >= 2) {
    letters = significant[0][0] + significant[1][0]
  } else if (significant.length === 1) {
    const w = significant[0].replace(/[^A-Za-z0-9]/g, '')
    letters = w.length >= 8 ? w.slice(0, 2) : w[0]
  }

  // 末尾独立数字直接拼上（MD2 / AC7 这类惯例读法）
  const last = words[words.length - 1]
  if (last && /^\d+$/.test(last) && letters) letters += last

  // 候选：两词全拼、一字母、含数字版 —— 给 agent 挑选余地
  const candidates = new Set()
  if (significant.length >= 2) {
    candidates.add(significant[0][0] + significant[1][0])
    candidates.add(significant[0][0])
    if (last && /^\d+$/.test(last)) candidates.add(letters)
  }
  return { letters: letters.toUpperCase(), significant, candidates: [...candidates].filter(Boolean) }
}
