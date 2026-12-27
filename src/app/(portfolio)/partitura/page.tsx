import LegalPage, { Facts, type LegalSection } from "@/components/legal/LegalPage";
import Vine from "@/components/legal/Vine";
import { legalMetadata } from "@/data/legal";

/**
 * PARTITURA (paolo.org.uk/partitura)
 *
 * The public description of a private app, also used as its home page in
 * Google's OAuth settings. This repo is public: every example here is invented.
 * Never add real goals, events, schedules or anything else from the app.
 */

export const metadata = legalMetadata("partitura");

const sections: LegalSection[] = [
  {
    id: "what",
    title: "What it does",
    body: (
      <>
        <p>Partitura's purpose is to help its owner follow through on personal goals, by giving each one a realistic place in the week.</p>
        <p>It looks at the week ahead, finds the time that is free, and suggests where planned work could go. Once the plan is approved, it writes the sessions into a Google calendar of its own.</p>
        <p>If an event moves later, Partitura rearranges its own sessions around it. It leaves the event alone.</p>
        <h3>An invented example</h3>
        <Facts
          rows={[
            ["Already there", "Library talk, Tuesday 14:00 to 15:00"],
            ["Partitura adds", "Reading, Tuesday 15:30 to 16:30, in its own calendar"],
            ["The talk moves", "To 15:00, so the reading session moves out of its way"],
          ]}
        />
      </>
    ),
  },
  {
    id: "permissions",
    title: "Why it asks for Google Calendar",
    body: (
      <>
        <p>It asks for two permissions and needs both. Reading and writing are separate, so it cannot change the calendars it only reads.</p>
        <h3>Read calendars and events</h3>
        <p>
          <code>calendar.readonly</code>
        </p>
        <p>This lets Partitura list the calendars, so the owner can choose which ones count, and read the events in them. It needs titles and places as well as times, because a train journey needs more room around it than a phone call.</p>
        <p>Google's permission covers every calendar in the account. Partitura reads events only from the ones the owner selects, and from its own.</p>
        <h3>Manage the calendar it created</h3>
        <p>
          <code>calendar.app.created</code>
        </p>
        <p>This lets Partitura make one calendar, called "Partitura", and add, change and delete events there. The permission does not reach calendars made by anyone or anything else.</p>
      </>
    ),
  },
  {
    id: "data",
    title: "What happens to the data",
    body: (
      <>
        <p>It is stored on the owner's private server, with backups there and on the owner's computer. It is not sold, shared or used for advertising.</p>
        <p>
          Partitura contains no AI. It does not create, edit or collect images of anyone, and Google data is never used to train a model.
        </p>
        <p>
          The <a href="/privacy#partitura">privacy page</a> says what is stored, for how long and how it is deleted. The <a href="/terms#partitura">terms</a> are short.
        </p>
        <p>
          Access can be removed at any time at <a href="https://myaccount.google.com/connections">myaccount.google.com/connections</a>.
        </p>
      </>
    ),
  },
  {
    id: "research",
    title: "The research behind it",
    body: (
      <>
        <p>Three findings shaped the design. They describe averages across many people, and none of these studies tested Partitura.</p>
        <ul>
          <li>
            <strong>Planning time.</strong> Time management is moderately related to performance and wellbeing (<a href="https://doi.org/10.1371/journal.pone.0245066">Aeon, Faber and Panaccio, 2021</a>). So sessions get a real place in the calendar.
          </li>
          <li>
            <strong>Deciding when to start.</strong> Plans that tie an action to a cue help people carry it out, across 642 tests (<a href="https://doi.org/10.1080/10463283.2024.2334563">Sheeran, Listrom and Gollwitzer, 2024</a>). So each session comes with a cue.
          </li>
          <li>
            <strong>Checking progress.</strong> Prompting people to monitor their progress makes them more likely to reach a goal (<a href="https://doi.org/10.1037/bul0000025">Harkin and others, 2016</a>). So finished sessions are marked and shown week by week.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "access",
    title: "Who can use it",
    body: (
      <>
        <p>Only its owner. Partitura is not open to the public, and there is no sign-up, waiting list or trial.</p>
        <p>
          Questions can go to <a href="mailto:info@paolo.org.uk">info@paolo.org.uk</a>.
        </p>
        <p className="lg-quiet">
          <a href="https://partitura.paolo.org.uk">Owner sign in</a>
        </p>
      </>
    ),
  },
];

export default function PartituraPage() {
  return (
    <LegalPage
      title="Partitura"
      intro={
        <>
          <p>Partitura is a calendar planning app. It reads the Google calendars its owner selects, finds the free time, and plans work on personal goals around what is already there.</p>
          <p>It is private, with one user: Paolo Minhas, who made it.</p>
        </>
      }
      sections={sections}
      edge={<Vine />}
    />
  );
}
