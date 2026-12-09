# CLAUDE.md

## Structure
- One Next.js app (App Router, TypeScript, Tailwind). Pages in `app/`, API routes in `app/api/`, shared server code in `lib/`.

## Ticket fields (exact names)
`ticket_id`, `customer_id`, `customer_email`, `channel`, `message`, `team`, `urgency`, `escalate`, `jev`, `reply`, `status`, `created_at`, `replied_at`

### Allowed values
- `channel`: `'web'` or `'voice'`
- `status`: exactly one of `'open'`, `'auto-replied'`, `'needs review'`, `'escalated'`
- `team`: one of `billing`, `technical`, `orders`, `account`, `other`
- `urgency`: one of `'Can wait a few days'`, `'Needs a reply today'`, `'Customer is blocked or losing money now'`

## Environment variables
Server only. Never use a `NEXT_PUBLIC_` prefix. Never print their values.
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`, `AGENT_SECRET`, `RESEND_API_KEY`, `DEMO_EMAIL_TO`

## Rules
- Supabase, OpenRouter and Resend are only ever called from server code.
- No login, no extra UI libraries.
- Keep each change small and touch only what is asked.
- After every change, run `npm run build` and fix any errors before reporting done.
- End with one line saying what changed.
