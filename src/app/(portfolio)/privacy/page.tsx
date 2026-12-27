import LegalPage, { Facts, type LegalSection } from "@/components/legal/LegalPage";
import WiringDiagram from "@/components/legal/WiringDiagram";
import { KEEP, legalMetadata } from "@/data/legal";

/**
 * PRIVACY (paolo.org.uk/privacy)
 *
 * Every statement here was checked against the code, live DNS and headers, or
 * the provider's own pages. If you add a form, a script, an embed or anything
 * that stores data, change this page and LAST_UPDATED in data/legal.ts.
 *
 * The section ids are linked from the wiring diagram, the forms, /partitura and
 * Google's OAuth settings, so keep them.
 */

export const metadata = legalMetadata("privacy");

const Mail = () => <a href="mailto:info@paolo.org.uk">info@paolo.org.uk</a>;

const sections: LegalSection[] = [
  {
    id: "who",
    title: "Who I am",
    body: (
      <>
        <p>
          I am Paolo Minhas. I run this site and decide how the personal data described here is used, which makes me the data controller. Write to me at <Mail />.
        </p>
        <p>This page covers paolo.org.uk and its physics, web, music, tutor and partitura subdomains.</p>
      </>
    ),
  },
  {
    id: "forms",
    title: "When you send a form",
    body: (
      <>
        <p>There are three forms: contact, website request and tutoring. Each one goes straight from your browser to Formspree, a form service in the United States, which passes it on to me.</p>
        <Facts
          rows={[
            ["Contact", "Your name, email address and message."],
            ["Website request", "Your name, email address, the kind of site you want and, if you give it, your company."],
            ["Tutoring", "Your name, email address, the pupil's level and anything you add in the message."],
            ["Also seen", "Because your browser contacts Formspree directly, Formspree can see your IP address."],
            ["Why", "To read your enquiry and reply to it."],
            ["Lawful basis", "Legitimate interests: answering people who write to me. If you are asking about paid work, it is also a step you have asked me to take before a possible contract."],
            ["Who receives it", "Formspree, my email provider and me."],
            ["Outside the UK", <>Yes. Formspree stores data in the United States and says it relies on Standard Contractual Clauses to protect it. See its <a href="https://formspree.io/legal/privacy-policy/">privacy policy</a> and <a href="https://formspree.io/security/">security page</a>.</>],
            ["Kept for", `Up to ${KEEP.enquiries} after our last message. I then delete it from Formspree and from my inbox. If it leads to paid work, I keep what I need for that work and for tax records.`],
          ]}
        />
        <p>You do not have to use a form. You can email me instead.</p>
      </>
    ),
  },
  {
    id: "tutoring",
    title: "Tutoring and children",
    body: (
      <>
        <p>If the pupil is under 18, a parent or guardian should send the enquiry, not the pupil.</p>
        <p>Please tell me only what I need to reply: the level, the subject and roughly what would help. Leave out the child's full name, school, date of birth and any health details. If something like that matters, we can talk about it later.</p>
        <p>If a child has written to me directly, or you have sent more than you meant to, email me and I will delete it.</p>
      </>
    ),
  },
  {
    id: "email",
    title: "When you email me",
    body: (
      <>
        <p>Email sent to info@paolo.org.uk passes through Cloudflare, which receives mail for this domain, and on to my inbox.</p>
        <Facts
          rows={[
            ["What", "Your email address, your message and anything attached to it."],
            ["Why", "To read it and reply."],
            ["Lawful basis", "Legitimate interests: answering people who write to me."],
            ["Who receives it", "Cloudflare, my email provider and me."],
            ["Outside the UK", <>It may be. Cloudflare is a US company working worldwide. It says it relies on the UK Extension to the EU-US Data Privacy Framework for transfers to the United States. See its <a href="https://www.cloudflare.com/privacypolicy/">privacy policy</a>.</>],
            ["Kept for", `Up to ${KEEP.enquiries} after our last message, with the same exception for paid work.`],
          ]}
        />
      </>
    ),
  },
  {
    id: "visits",
    title: "When you visit",
    body: (
      <>
        <p>The sites run on a server I rent from DigitalOcean in London. Like most web servers, it writes a log line for each request.</p>
        <h3 id="main-visits">paolo.org.uk</h3>
        <p>
          Visits to the main site pass through Cloudflare before they reach my server. Cloudflare protects the site from attacks, so it sees your IP address and the page you asked for. It also adds a small script that hides email addresses from spam robots. If a page fails to load, your browser may send Cloudflare an error report.
        </p>
        <h3 id="subdomain-visits">The subdomains</h3>
        <p>Visits to the physics, web, music, tutor and partitura subdomains go directly to my server, without passing through Cloudflare.</p>
        <Facts
          rows={[
            ["What", "IP address, date and time, the page requested, and the browser details sent with the request."],
            ["Why", "To keep the sites running, find faults and stop abuse."],
            ["Lawful basis", "Legitimate interests: running a secure, working website."],
            ["Who receives it", "DigitalOcean, as the host. Cloudflare as well, for the main site."],
            ["Outside the UK", "My server is in London. Cloudflare may handle main-site visits in other countries, protected as described under email."],
            ["Kept for", `${KEEP.logs} on my server.`],
          ]}
        />
      </>
    ),
  },
  {
    id: "detector-viewer",
    title: "The 3D detector viewer",
    body: (
      <>
        <p>
          One page, the <a href="https://physics.paolo.org.uk/research/mphys/interactive">interactive detector viewer</a> on the physics site, loads its drawing software from <a href="https://root.cern/">root.cern</a>, run by CERN in Switzerland. When you open that page, CERN's server sees your IP address and browser details, as any website would.
        </p>
        <p>If a picture on that page fails to load, your browser asks via.placeholder.com for a stand-in.</p>
        <p>The lawful basis is legitimate interests: showing the detector in 3D. The UK recognises Switzerland as protecting personal data adequately. To avoid the request, do not open that page.</p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and tracking",
    body: (
      <>
        <p>The public sites set no cookies and store nothing on your device. There is no analytics and no advertising. Fonts are served from my own server.</p>
        <p>
          Cloudflare may set a <a href="https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/">security cookie</a> on the main site if it needs to tell people from robots.
        </p>
        <p>Until December 2026 the footer showed a carbon score, which kept a small entry beginning "wcb_" in your browser's local storage. The site no longer uses it, and clearing your browser's site data removes it.</p>
      </>
    ),
  },
  {
    id: "partitura",
    title: "Partitura",
    body: (
      <>
        <p>
          Partitura is a private planning app used only by its owner, Paolo Minhas. With permission, it reads events from the Google calendars its owner selects, to plan around them, and it creates, changes and deletes events only in its own calendar, "Partitura". Calendar data and an encrypted sign-in token are stored on the owner's private server. Backups are also kept on the owner's computer. Data is not sold, shared or used for advertising. Access can be removed at any time at <a href="https://myaccount.google.com/connections">myaccount.google.com/connections</a>.
        </p>
        <p>
          Partitura's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.
        </p>
        <h3>What it stores</h3>
        <ul>
          <li>The names of the calendars in the Google account, so the owner can choose between them.</li>
          <li>For each event in a selected calendar: its title, place, times and type, whether it is a video call, whether anyone else is invited, and whether the owner declined it.</li>
          <li>The owner's answers about events, such as whether an all-day event leaves the day free.</li>
        </ul>
        <p>Event descriptions and guest lists are read to work these out, but are not stored. An event's title may still name another person.</p>
        <p>The private server is the London one described above, rented from DigitalOcean.</p>
        <h3>How long it is kept</h3>
        <ul>
          <li>Events are kept from 14 days in the past to 190 days ahead. The set is refreshed daily while Partitura is connected, and older events drop out.</li>
          <li>Deselecting a calendar deletes its stored events from the app at once.</li>
          <li>The owner's answers, and the plans made from them, stay until the owner deletes them.</li>
          <li>The server keeps the newest 14 backups and the owner's computer keeps eight weekly copies. Deleted data can stay in those for about eight weeks.</li>
        </ul>
        <h3>How it is deleted</h3>
        <p>Removing access at Google stops Partitura reading or changing anything, but does not erase what is already stored. The owner deletes the stored calendar data and sign-in token within {KEEP.calendarAfterRemoval} of removing access, and the backups then expire as above.</p>
        <p>
          If you think an event in Partitura mentions you, the rights below apply to you too. <a href="/partitura">More about Partitura</a>.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>Under UK data protection law you can ask me to:</p>
        <ul>
          <li>give you a copy of the personal data I hold about you;</li>
          <li>correct it if it is wrong;</li>
          <li>delete it;</li>
          <li>limit how I use it;</li>
          <li>pass it to you or someone else in a reusable form, in some cases.</li>
        </ul>
        <p>
          <strong>You can also object</strong> to anything I do on the basis of legitimate interests, which is most of what is on this page.
        </p>
        <p>
          Email <Mail /> and say what you would like. It is free, and I will answer within one month. I may need to check that you are who you say you are. Some of these rights have limits, and if one applies I will explain it.
        </p>
        <p>I make no automated decisions about you.</p>
      </>
    ),
  },
  {
    id: "complain",
    title: "If you are unhappy",
    body: (
      <>
        <p>
          Please tell me first, at <Mail />, so I can try to put it right. I will acknowledge a complaint within 30 days.
        </p>
        <p>
          You can also complain to the Information Commissioner's Office, the UK's data protection regulator, at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a>.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this page",
    body: <p>When something about the sites changes, I will update this page and the date at the top.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      intro={
        <>
          <p>If you write to me, I use what you send to reply. If you just look around, the server keeps a short-lived log of the visit.</p>
          <p>There is no advertising and no analytics, and I do not sell personal data.</p>
        </>
      }
      figure={<WiringDiagram />}
      sections={sections}
    />
  );
}
