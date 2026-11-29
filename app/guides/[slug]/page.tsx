import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PostArticleView from '../../../components/PostArticleView'
import { getCatalog, getTopicTabs } from '../../../lib/data'
import { getPost, listPosts } from '../../../lib/posts'
import { SITE_FALLBACK_IMAGE, detectVideoEmbed } from '../../../lib/schema'
import { GAME_SLUG, SITE_NAME, SITE_URL } from '../../../lib/site-config'

// 单游戏站：topic 固定取自 GAME_SLUG，URL 语义 /guides/<slug>
const TOPIC = GAME_SLUG

export function generateStaticParams() {
  const slugs = listPosts(TOPIC)
  if (slugs.length > 0) return slugs.map((slug) => ({ slug }))
  // 零文章态（样例全删、首篇未写）：output:export 要求动态路由至少一个已知路径，
  // 用哨兵路径占位（getPost 取不到 → notFound 渲染 404 内容）；有第一篇真实文章后自动消失。
  return [{ slug: '__no-guides-yet__' }]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const catalog = getCatalog(TOPIC)
  const post = getPost(TOPIC, slug)
  // title 规则：frontmatter.title 直接作 title（h1 一致）；长度 ≤46 时追加品牌后缀
  const baseTitle = post?.frontmatter.title
    ? post.frontmatter.title
    : `${slug.replace(/-/g, ' ')} — ${catalog.name} Guide`
  const pageUrl = `${SITE_URL}/guides/${slug}`
  const featured = post?.frontmatter.img
  const ogImage = typeof featured === 'string' && featured
    ? `${SITE_URL}/${featured.replace(/^\//, '')}`
    : SITE_FALLBACK_IMAGE
  return {
    title: baseTitle.length <= 46 ? `${baseTitle} | ${SITE_NAME}` : baseTitle,
    description: post?.frontmatter.description ?? `Guide for ${slug.replace(/-/g, ' ')} in ${catalog.name}.`,
    alternates: post ? { canonical: pageUrl } : undefined,
    openGraph: post
      ? {
          title: baseTitle,
          description: post.frontmatter.description ?? `Guide for ${slug.replace(/-/g, ' ')} in ${catalog.name}.`,
          url: pageUrl,
          type: 'article',
          images: [{ url: ogImage }],
          ...(post.frontmatter.date ? { publishedTime: post.frontmatter.date } : {}),
          ...(post.frontmatter.lastUpdated
            ? (() => {
                const d = new Date(post.frontmatter.lastUpdated)
                return Number.isNaN(d.getTime()) ? {} : { modifiedTime: d.toISOString() }
              })()
            : {}),
        }
      : undefined,
    twitter: post
      ? {
          card: 'summary_large_image',
          title: baseTitle,
          description: post.frontmatter.description ?? `Guide for ${slug.replace(/-/g, ' ')} in ${catalog.name}.`,
          images: [ogImage],
        }
      : undefined,
  }
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const catalog = getCatalog(TOPIC)
  const post = getPost(TOPIC, slug)
  if (!post) notFound()

  const canonicalUrl = `${SITE_URL}/guides/${slug}`
  const featured = post.frontmatter.img
  const imageUrl = typeof featured === 'string' && featured
    ? `${SITE_URL}/${featured.replace(/^\//, '')}`
    : undefined

  return (
    <PostArticleView
      topicId={TOPIC}
      topicName={catalog.name}
      title={post.frontmatter.title}
      description={post.frontmatter.description}
      date={post.frontmatter.date}
      imageUrl={imageUrl}
      lastUpdated={post.frontmatter.lastUpdated}
      contentHtml={post.html}
      toc={post.toc}
      tabs={getTopicTabs(TOPIC)}
      mainKeyword={post.frontmatter.mainKeyword}
      faq={post.faq}
      canonicalUrl={canonicalUrl}
      video={detectVideoEmbed(post.html)}
      codes={post.frontmatter.codes ?? []}
    />
  )
}
