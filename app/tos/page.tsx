
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../../lib/site-config'
export const metadata = {
  title: `Terms of Service — ${SITE_NAME}`,
  description: `Terms for using ${SITE_NAME}: informational guides, no warranty, trademark ownership and acceptable use.`,
  alternates: { canonical: `${SITE_URL}/tos` },
}

export default function Page() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-bold text-white">{`Terms of Service — ${SITE_NAME}`}</h1>
      <p>
        The guides on {SITE_NAME} are provided for information and entertainment. They describe a
        game that is in Early Access and changes with patches, so an article can become outdated
        between updates. We check articles against official sources and date them, but we do not
        warrant that every detail matches your build, your platform or your saved world.
      </p>
      <p>
        Game names, logos and trademarks belong to their respective owners. Zombie Apocalypse
        Together is developed and published by cnsgames. This site is independent and is not
        endorsed by or affiliated with cnsgames or Valve. Screenshots are used to illustrate
        guides about the game.
      </p>
      <p>
        You may read, link to and quote short passages from these pages with attribution. You may
        not republish whole guides, scrape the site at volume, or present its content as your own.
        External links are provided for reference; we are not responsible for the content or
        availability of other sites.
      </p>
      <p>
        By using the site you accept that it is provided &quot;as is&quot;, without warranties, and
        that the site&apos;s operators are not liable for losses arising from reliance on a guide.
        These terms may be revised; the version on this page is current. Questions can be sent to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a>.
      </p>
    </main>
  )
}
