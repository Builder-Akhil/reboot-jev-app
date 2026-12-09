import Link from "next/link";

function Card({
  href,
  title,
  children,
}: {
  href: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block rounded-lg border border-zinc-200 bg-white p-5 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600"
    >
      <div className="font-mono text-sm text-zinc-500 dark:text-zinc-400">{href}</div>
      <div className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">{title}</div>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{children}</p>
    </Link>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
      <div className="mt-3 text-sm leading-6 text-zinc-700 dark:text-zinc-300">{children}</div>
    </section>
  );
}

const code = "rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs dark:bg-zinc-800";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        Support desk guide
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Two pages to try, and how to check that each one works and read what it shows.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card href="/support" title="Customer form">
          Where a customer sends a message. Shows the ticket ID, status and reply.
        </Card>
        <Card href="/dashboard" title="Ticket dashboard">
          Where the team sees every ticket, filters them and opens the details.
        </Card>
      </div>

      <div className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
        The form saves a real ticket. The dashboard reads those tickets from the database. When
        the escalate number is under 0.3 and the team is clear, the customer gets a written reply
        and the status becomes auto-replied. A shaky call, or anything at 0.3 or higher, waits for
        a person.
      </div>

      <Section title="Check the customer form (/support)">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Open <Link href="/support" className="underline">/support</Link>, enter any email and a
            message. Customer ID can stay empty.
          </li>
          <li>
            Press <em>Send message</em>. A green panel should appear with a ticket ID starting{" "}
            <span className={code}>TKT-</span>. A routine question can come back as{" "}
            <span className={code}>auto-replied</span> with a written reply. A serious complaint
            comes back <span className={code}>escalated</span>, and the reply says{" "}
            <em>No reply yet.</em>
          </li>
          <li>
            To see the error message, stop the dev server (or go offline) and send again. A red box
            should say it could not reach the server.
          </li>
        </ol>
      </Section>

      <Section title="Check the dashboard (/dashboard)">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Open <Link href="/dashboard" className="underline">/dashboard</Link>. Tickets you sent
            from the form should be listed, newest first. Team, urgency, and status come from the
            decision. The tiles count whatever is actually stored.
          </li>
          <li>
            A row turns red only when its status is <span className={code}>escalated</span>.
          </li>
          <li>
            Pick a team or status in the filters. The table narrows, and the line beside them shows
            how many tickets match. The tiles do not change, because they count all tickets.
          </li>
          <li>Click any row. A drawer opens on the right. Press Esc or click outside to close it.</li>
          <li>
            Check the 5-second refresh: send another message from{" "}
            <Link href="/support" className="underline">/support</Link>. Within 5 seconds the new
            row appears here without reloading the page.
          </li>
        </ol>
      </Section>

      <Section title="How to read the dashboard">
        <dl className="space-y-3">
          <div>
            <dt className="font-medium text-zinc-900 dark:text-zinc-50">Tiles</dt>
            <dd>
              <strong>Open tickets</strong> counts tickets with status{" "}
              <span className={code}>open</span>. <strong>Escalated tickets</strong> counts status{" "}
              <span className={code}>escalated</span>. <strong>Median minutes to first reply</strong>{" "}
              is the middle value of (replied_at minus created_at) across tickets that have a reply.
              Tickets with no reply are ignored. It shows — if none have replied.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-900 dark:text-zinc-50">Status</dt>
            <dd>
              <span className={code}>open</span> not answered yet ·{" "}
              <span className={code}>auto-replied</span> answered automatically ·{" "}
              <span className={code}>needs review</span> a draft reply is waiting for a person ·{" "}
              <span className={code}>escalated</span> handed to a person as urgent (red row).
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-900 dark:text-zinc-50">Urgency</dt>
            <dd>
              From least to most pressing: <em>Can wait a few days</em>,{" "}
              <em>Needs a reply today</em>, <em>Customer is blocked or losing money now</em>.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-900 dark:text-zinc-50">Drawer</dt>
            <dd>
              Shows the ticket&apos;s fields, the customer&apos;s message and the reply. At the bottom
              is the raw <span className={code}>jev</span> JSON from the decision. An auto-replied
              ticket also shows the written answer and the time it was sent.
            </dd>
          </div>
        </dl>
      </Section>
    </main>
  );
}
