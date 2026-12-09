// OpenAI's open-weight model, called through OpenRouter. Server only.
const CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "openai/gpt-oss-20b";
const TIMEOUT_MS = 20_000;

type ChatMessage = {
  content?: unknown;
};

// The customer should see the answer, never the model's private scratch work.
function replyText(content: unknown): string | null {
  if (typeof content === "string") {
    const text = content.trim();
    return text || null;
  }
  if (!Array.isArray(content)) return null;
  const text = content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part && typeof part.text === "string") {
        return part.text;
      }
      return "";
    })
    .join("")
    .trim();
  return text || null;
}

// Write the customer's reply. Throws if there is no answer to save.
export async function answerCustomer({
  message,
  team,
  plan,
}: {
  message: string;
  team: string;
  plan: string;
}): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    throw new Error("OPENROUTER_API_KEY must be set.");
  }

  const response = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
      max_tokens: 400,
      reasoning: { effort: "low" },
      messages: [
        {
          role: "system",
          content:
            "You are a support agent writing the first reply to a customer. Answer their question in a short, polite note. Use only what they wrote and the plan name you are given. Do not invent refunds, charges, order changes, or account actions. If you need a fact you do not have, say what you need next. Plain sentences only.",
        },
        {
          role: "user",
          content: `Team: ${team}\nPlan: ${plan}\n\nCustomer message:\n${message}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`OpenRouter reply failed (${response.status}): ${text}`);
  }

  let data: { choices?: Array<{ message?: ChatMessage }> };
  try {
    data = JSON.parse(text) as { choices?: Array<{ message?: ChatMessage }> };
  } catch {
    throw new Error(`OpenRouter reply returned invalid JSON (${response.status}): ${text}`);
  }

  const reply = replyText(data.choices?.[0]?.message?.content);
  if (!reply) {
    throw new Error(`OpenRouter reply had no answer text: ${text}`);
  }
  return reply;
}
