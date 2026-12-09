"use client";

import { useState } from "react";

type TicketResult = {
  ticket_id: string;
  status: string;
  reply: string | null;
};

export default function SupportPage() {
  const [email, setEmail] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TicketResult | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_email: email.trim(),
          customer_id: customerId.trim() || null,
          message: message.trim(),
          channel: "web",
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(
          data?.error ?? `Something went wrong (error ${res.status}). Please try again.`,
        );
        return;
      }

      setResult({
        ticket_id: data.ticket_id,
        status: data.status,
        reply: data.reply ?? null,
      });
      setMessage("");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:ring-zinc-800";

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        Contact support
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Tell us what you need help with and we&apos;ll get back to you.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="customer-id" className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Customer ID <span className="font-normal text-zinc-500">(optional)</span>
          </label>
          <input
            id="customer-id"
            type="text"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="message" className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Message
          </label>
          <textarea
            id="message"
            required
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-zinc-900 px-4 py-2.5 font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {submitting ? "Sending…" : "Send message"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {result && (
        <section
          aria-live="polite"
          className="mt-6 rounded-md border border-green-300 bg-green-50 px-4 py-4 text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-100"
        >
          <h2 className="font-semibold">Ticket received</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="font-medium">Ticket ID</dt>
            <dd className="font-mono">{result.ticket_id}</dd>
            <dt className="font-medium">Status</dt>
            <dd>{result.status}</dd>
            <dt className="font-medium">Reply</dt>
            <dd className="whitespace-pre-wrap">{result.reply ?? "No reply yet."}</dd>
          </dl>
        </section>
      )}
    </main>
  );
}
