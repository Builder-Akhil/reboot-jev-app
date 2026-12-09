import { connection } from "next/server";
import { decide, type JevAnswers, type JevUsage } from "@/lib/jev";
import { answerCustomer } from "@/lib/reply";
import { getSupabase } from "@/lib/supabase";

const TEAMS = ["billing", "technical", "orders", "account", "other"] as const;
const URGENCY_LABELS = [
  "Can wait a few days",
  "Needs a reply today",
  "Customer is blocked or losing money now",
] as const;

type Team = (typeof TEAMS)[number];
type Status = "open" | "auto-replied" | "needs review" | "escalated";

type Customer = {
  customer_id: string;
  email: string | null;
  plan: string | null;
};

// Round the score onto the three rungs: 0, 1, or 2.
function urgencyLabel(score: number): (typeof URGENCY_LABELS)[number] {
  const index = Math.min(2, Math.max(0, Math.round(score)));
  return URGENCY_LABELS[index];
}

function isTeam(value: string): value is Team {
  return (TEAMS as readonly string[]).includes(value);
}

// Stamp team, urgency, escalate, and status from one Jev reading.
// A missing or refused answer is not a decision, so it cannot auto-reply.
function routeDecision(answers: JevAnswers): {
  team: Team | null;
  urgency: (typeof URGENCY_LABELS)[number] | null;
  escalate: number | null;
  status: Exclude<Status, "open">;
} {
  const teamAnswer = answers.team.type === "choice" ? answers.team : null;
  const scoreAnswer = answers.urgency.type === "score" ? answers.urgency : null;
  const noulAnswer = answers.escalate.type === "noul" ? answers.escalate : null;

  const team = teamAnswer && isTeam(teamAnswer.choice) ? teamAnswer.choice : null;
  const urgency =
    scoreAnswer && Number.isFinite(scoreAnswer.score) ? urgencyLabel(scoreAnswer.score) : null;
  const escalate = noulAnswer && Number.isFinite(noulAnswer.noul) ? noulAnswer.noul : null;

  const confidence = teamAnswer?.confidence;
  const routable =
    team === "billing" || team === "technical" || team === "orders" || team === "account";

  let status: Exclude<Status, "open"> = "needs review";
  if (escalate !== null && escalate >= 0.7) {
    status = "escalated";
  } else if (!routable || typeof confidence !== "number" || confidence < 0.6) {
    // 'other', a refusal, or a call below 0.6 stays with a person.
    status = "needs review";
  } else if (escalate !== null && escalate < 0.3) {
    // Under 0.3 is safe enough for a written answer. The reply is filled in
    // before this status is saved. Exactly 0.3 stays with a person.
    status = "auto-replied";
  }

  return { team, urgency, escalate, status };
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// Escape % and _ so an email is matched literally by ilike (case-insensitive).
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function GET() {
  await connection(); // always read live data, never prerender
  try {
    const { data, error } = await getSupabase()
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load tickets:", error.message);
      return Response.json({ error: "Could not load tickets." }, { status: 500 });
    }
    return Response.json(data);
  } catch (err) {
    console.error("Could not load tickets:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not load tickets." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  // 1. Parse the JSON body and check the required field.
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    body = parsed;
  } catch {
    return Response.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }

  const message = text(body.message);
  if (!message) {
    return Response.json({ error: "message is required." }, { status: 400 });
  }
  const customerId = text(body.customer_id);
  const email = text(body.customer_email);
  const channel = body.channel === "voice" ? "voice" : "web";

  try {
    const supabase = getSupabase();

    // 2. Look up the customer by ID, or by email when there is no ID.
    // No match (or a failed lookup) is fine: the ticket is still saved.
    let customer: Customer | null = null;
    const lookup = customerId
      ? supabase.from("customers").select("customer_id, email, plan").eq("customer_id", customerId)
      : email
        ? supabase
            .from("customers")
            .select("customer_id, email, plan")
            .ilike("email", escapeLike(email))
        : null;
    if (lookup) {
      const { data, error } = await lookup.limit(1).maybeSingle();
      if (error) console.error("Customer lookup failed:", error.message);
      else customer = data;
    }

    // 3. Ask Jev which crew, how urgent, and whether to escalate.
    // A thrown decision is logged and left for a person. Never auto-reply without one.
    let team: Team | null = null;
    let urgency: (typeof URGENCY_LABELS)[number] | null = null;
    let escalate: number | null = null;
    let jev: { answers: JevAnswers; usage: JevUsage } | null = null;
    let reply: string | null = null;
    let repliedAt: string | null = null;
    let status: Status = "needs review";
    const plan = text(customer?.plan) ?? "unknown";
    try {
      const decision = await decide({
        message,
        plan,
        channel,
      });
      jev = { answers: decision.answers, usage: decision.usage };
      const routed = routeDecision(decision.answers);
      team = routed.team;
      urgency = routed.urgency;
      escalate = routed.escalate;
      status = routed.status;
    } catch (err) {
      console.error("Jev decision failed:", err instanceof Error ? err.message : err);
      status = "needs review";
    }

    // Answer first. Only a real reply earns the auto-replied stamp.
    if (status === "auto-replied" && team) {
      try {
        reply = await answerCustomer({ message, team, plan });
        repliedAt = new Date().toISOString();
      } catch (err) {
        console.error("Auto-reply failed:", err instanceof Error ? err.message : err);
        status = "needs review";
        reply = null;
        repliedAt = null;
      }
    }

    // 4. Save the ticket. The status written here is the one in the database.
    const ticket_id = `TKT-${Date.now()}`;
    const { error } = await supabase.from("tickets").insert({
      ticket_id,
      customer_id: customer?.customer_id ?? customerId,
      customer_email: email ?? customer?.email ?? null,
      channel,
      message,
      team,
      urgency,
      escalate,
      jev,
      reply,
      status,
      created_at: new Date().toISOString(),
      replied_at: repliedAt,
    });
    if (error) {
      console.error("Could not save ticket:", error.message);
      return Response.json({ error: "Could not save your ticket. Please try again." }, { status: 500 });
    }

    // 5. Respond.
    return Response.json({ ticket_id, status, team, urgency, escalate, reply }, { status: 201 });
  } catch (err) {
    console.error("Could not save ticket:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not save your ticket. Please try again." }, { status: 500 });
  }
}
