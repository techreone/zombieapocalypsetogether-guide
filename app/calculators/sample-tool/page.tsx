import Calculator from './Calculator'
import type { Metadata } from 'next'
import { SITE_URL } from '../../../lib/site-config'
import { isToolPublished } from '../../../lib/calculators'

// 示例工具：未发布态（tools.json published:false）→ noindex，不进索引与 sitemap。
// 发布时把 tools.json 里本条 published 改 true（本页自动恢复索引），并按 docs/calculators.md 改写公式与数据。
export async function generateMetadata(): Promise<Metadata> {
  const published = isToolPublished('sample-tool')
  return {
    title: 'Sample Price Calculator — Template Example',
    description: 'Template example calculator: quantity × unit price × bonus multiplier. Copy this directory to build your game\'s real tools.',
    alternates: { canonical: `${SITE_URL}/calculators/sample-tool` },
    ...(published ? {} : { robots: { index: false } }),
  }
}

export default function Page() {
  return <Calculator />
}
