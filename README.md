# reboot-jev-app

A small support desk. A customer sends a message at `/support`. The server looks them up in Supabase, asks Jev how to route the ticket, writes a reply when the case is low risk, and saves the ticket. The team reads the queue at `/dashboard`.

There is no login. `/dashboard` is open to anyone who can reach the app. Do the setup below before you start the server. The app cannot save or list tickets until Supabase and OpenRouter are configured.

## Prerequisites

- Node.js 20 or newer, and npm
- A [Supabase](https://supabase.com) project you can run SQL in
- An [OpenRouter](https://openrouter.ai) API key

The app reads three server-only variables:

| Name | Where to get it |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page → `service_role` key, not the `anon` key |
| `OPENROUTER_API_KEY` | OpenRouter → API keys |

Do not prefix these with `NEXT_PUBLIC_`. The service role key bypasses row level security. It must stay on the server.

## Secrets stay off git

`.env*` is listed in `.gitignore`. Create `.env.local` on your machine after you clone. Do not commit it, paste it into chat, or put it in Vercel through a screenshot.

This repository does not contain `.env`, `.env.local`, or any key values. If a secret was ever committed, rotate it in Supabase and OpenRouter and remove it from history before sharing the repo.

## Setup

1. Clone and install.

   ```bash
   git clone https://github.com/Builder-Akhil/reboot-jev-app.git
   cd reboot-jev-app
   npm install
   ```

2. In the Supabase SQL editor, create the two tables and lock them. The server uses the service role key, which bypasses these policies. With no policies, the public `anon` key cannot read customer emails.

   ```sql
   create table public.customers (
     customer_id text primary key,
     email       text,
     name        text,
     plan        text,
     city        text
   );

   create table public.tickets (
     ticket_id      text primary key,
     customer_id    text,
     customer_email text,
     channel        text,
     message        text,
     team           text,
     urgency        text,
     escalate       numeric,
     jev            jsonb,
     reply          text,
     status         text,
     created_at     timestamptz default now(),
     replied_at     timestamptz
   );

   alter table public.customers enable row level security;
   alter table public.tickets   enable row level security;
   ```

   `tickets.customer_id` is not a foreign key. A ticket is still saved when the customer is unknown.

3. Load customers if you have them. Columns are `customer_id`, `email`, `name`, `plan`, `city`. An empty `customers` table is allowed: lookup finds nothing and the ticket is still saved, with plan treated as `unknown`.

4. In the project folder, create `.env.local` with your own values. Leave this file untracked.

   ```bash
   SUPABASE_URL=
   SUPABASE_SERVICE_ROLE_KEY=
   OPENROUTER_API_KEY=
   ```

5. Start the app. Restart it after you change `.env.local`, or Next.js keeps the old environment.

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

   - `/` explains the two pages.
   - `/support` is the customer form. It sends `customer_email`, `customer_id`, `message`, and `channel: "web"`.
   - `/dashboard` lists tickets from `GET /api/tickets`, newest first, and refreshes every 5 seconds.

## What a new ticket does

`POST /api/tickets` requires `message`. A missing message returns 400.

The server looks up `customers` by `customer_id`, or by email when the id is empty. It then asks Jev (`typesafe/jev-1.14` on OpenRouter) for a team, an urgency, and an escalate score, and stores that reading in `jev`.

- Escalate at or above `0.7` → `escalated`
- Team `other`, a missing answer, or team confidence below `0.6` → `needs review`
- Escalate below `0.3` on a known team with confidence at least `0.6` → a reply is written first (`openai/gpt-oss-20b`), then the status is saved as `auto-replied`
- Anything else, or a failed reply → `needs review`

The response is `{ ticket_id, status, team, urgency, escalate, reply }` with status 201. Ticket ids look like `TKT-` plus a timestamp.

## Check it

```bash
npm run build
npm run lint
```

With the dev server running, `scripts/test-tickets.sh` posts five sample tickets for customer id `1042`. That id only matches a row if you loaded it.

```bash
bash scripts/test-tickets.sh
```

## Deploying

Set the same three variables in the host's environment. On Vercel, add them to Production and do not mark them as exposed to the browser. Run the SQL before the first deploy, or `/support` and `/dashboard` return 500.

`data/mock-tickets.json` is sample data from an earlier stub. The API does not read it.
