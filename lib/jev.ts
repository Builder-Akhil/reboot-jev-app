export type ChoiceAnswer = {
  type: "choice";
  choice: string;
  probabilities?: Record<string, number>;
  confidence?: number;
};

export type ScoreAnswer = {
  type: "score";
  score: number;
  probabilities?: Record<string, number>;
  legend?: Record<string, string>;
  confidence?: number;
};

export type NoulAnswer = {
  type: "noul";
  noul: number;
  confidence?: number;
};

export type RefusalAnswer = {
  type: "refusal";
};

export type JevAnswers = {
  team: ChoiceAnswer | RefusalAnswer;
  urgency: ScoreAnswer | RefusalAnswer;
  escalate: NoulAnswer | RefusalAnswer;
};

export type JevUsage = {
  input_tokens: number;
  output_tokens: number;
  cost?: number;
};

const DECISIONS_URL = "https://openrouter.ai/api/alpha/decisions";
const TIMEOUT_MS = 10_000;

export async function decide({
  message,
  plan,
  channel,
}: {
  message: string;
  plan: string;
  channel: string;
}): Promise<{ answers: JevAnswers; usage: JevUsage }> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    throw new Error("OPENROUTER_API_KEY must be set.");
  }

  const response = await fetch(DECISIONS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "typesafe/jev-1.14",
      state: { message, plan, channel },
      questions: {
        team: {
          type: "choice",
          instructions: "Which team should handle this ticket?",
          criteria: {
            billing: "Payments, refunds, invoices, double charges",
            technical: "Bugs, errors, outages, login problems",
            orders: "Delivery, missing or wrong items, returns",
            account: "Profile, plan changes, cancellations",
            other: "None of the above, or unclear",
          },
        },
        urgency: {
          type: "score",
          instructions: "How urgent is this ticket?",
          criteria: [
            "Can wait a few days",
            "Needs a reply today",
            "Customer is blocked or losing money now",
          ],
        },
        escalate: {
          type: "noul",
          instructions:
            "Should a senior person handle this before any automated reply?",
          criteria: {
            true: "The customer threatens to cancel or take legal action, mentions a safety issue, or reports a repeated wrong charge.",
            false: "A routine request the support team can answer directly.",
          },
        },
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`OpenRouter decision failed (${response.status}): ${text}`);
  }

  let data: { answers?: JevAnswers; usage?: JevUsage };
  try {
    data = JSON.parse(text) as { answers?: JevAnswers; usage?: JevUsage };
  } catch {
    throw new Error(
      `OpenRouter decision returned invalid JSON (${response.status}): ${text}`,
    );
  }
  if (!data.answers || !data.usage) {
    throw new Error(
      `OpenRouter decision response was missing answers or usage: ${text}`,
    );
  }

  return { answers: data.answers, usage: data.usage };
}
