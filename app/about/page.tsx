
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../../lib/site-config'
export const metadata = {
  title: `About — ${SITE_NAME}`,
  description: `Who runs ${SITE_NAME}, what the site covers, and how the guides are sourced and checked.`,
  alternates: { canonical: `${SITE_URL}/about` },
}

export default function Page() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-bold text-white">{`About — ${SITE_NAME}`}</h1>
      <p>
        {SITE_NAME} is an independent guide site for <strong>Zombie Apocalypse Together</strong>, the
        co-op zombie survival game developed and published by cnsgames. The site is written for
        players who have just bought the game and need a clear first day, and for groups who want
        their base, loot runs and Blood Moon nights to stop falling apart.
      </p>
      <p>
        Every guide is built around the systems the game actually documents: scavenging,
        claiming a base, building walls and traps, dismembering zombies, keeping a survivor fed,
        watered, warm and uninfected, and holding a position on the seventh night. We do not
        publish invented damage numbers, drop rates, coordinates or wave tables. When the game
        does not state a number, the guide says so and explains the decision you can still make.
      </p>
      <p>
        Facts are checked against the official Steam store page, the developer&apos;s Steam news
        posts and the published patch notes. Each article shows the date it was last checked, and
        patch changes are called out where they alter older advice. The site is not affiliated
        with cnsgames or Valve; game names and trademarks belong to their respective owners.
      </p>
      <p>
        Corrections and questions are welcome at{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a>.
        If you spot a claim that the store page or a patch note contradicts, send the link and it
        will be fixed.
      </p>
    </main>
  )
}
