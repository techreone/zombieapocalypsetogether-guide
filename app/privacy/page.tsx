
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../../lib/site-config'
export const metadata = {
  title: `Privacy Policy — ${SITE_NAME}`,
  description: `How ${SITE_NAME} handles data: static pages, no accounts, no comments, and no active advertising or analytics scripts.`,
  alternates: { canonical: `${SITE_URL}/privacy` },
}

export default function Page() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-bold text-white">{`Privacy Policy — ${SITE_NAME}`}</h1>
      <p>
        {SITE_NAME} is a static guide site. You do not create an account, log in, post comments or
        submit a profile to read it. The pages are served by Cloudflare Pages, which processes
        standard request data such as your IP address, browser type and the page requested in
        order to deliver the site and protect it from abuse. That processing is governed by
        Cloudflare&apos;s own privacy policy.
      </p>
      <p>
        At the time of publication this site does not run advertising scripts and does not load a
        third-party analytics service. The advertising slots referenced in the site code are inactive and load no scripts. If advertising or analytics is enabled later,
        this page will be updated before those scripts go live, and the relevant providers will be
        named here together with how to opt out.
      </p>
      <p>
        The site does not set its own marketing cookies and does not sell personal information.
        External links, including links to Steam, open another site with its own privacy policy.
        If you email the contact address, your message and address are used only to answer you.
      </p>
      <p>
        Questions or requests about data can be sent to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a>.
        This policy may be updated when the site&apos;s tooling changes; the current version is
        always on this page.
      </p>
    </main>
  )
}
