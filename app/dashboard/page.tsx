"use client";

import { useEffect, useMemo, useState } from "react";

type Team = "billing" | "technical" | "orders" | "account" | "other";
type Status = "open" | "auto-replied" | "needs review" | "escalated";

type Ticket = {
  ticket_id: string;
  customer_id: string | null;
  customer_email: string;
  channel: "web" | "voice";
  message: string;
  team: Team;
  urgency: string;
  escalate: number | null;
  jev: Record<string, unknown> | null;
  reply: string | null;
  status: Status;
  created_at: string;
  replied_at: string | null;
};

const TEAMS: Team[] = ["billing", "technical", "orders", "account", "other"];
const STATUSES: Status[] = ["open", "auto-replied", "needs review", "escalated"];
const REFRESH_MS = 5000;

function medianMinutesToFirstReply(tickets: Ticket[]): number | null {
  const minutes = tickets
    .filter((t) => t.replied_at)
    .map((t) => (Date.parse(t.replied_at!) - Date.parse(t.created_at)) / 60000)
    .filter((m) => Number.isFinite(m))
    .sort((a, b) => a - b);
  if (minutes.length === 0) return null;
  const mid = Math.floor(minutes.length / 2);
  return minutes.length % 2 ? minutes[mid] : (minutes[mid - 1] + minutes[mid]) / 2;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="text-sm text-zinc-500 dark:text-zinc-400">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        {value}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [teamFilter, setTeamFilter] = useState<Team | "">("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Load now, then refresh every 5 seconds.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/tickets", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data)) {
          throw new Error(data?.error ?? `Request failed (error ${res.status}).`);
        }
        if (cancelled) return;
        setTickets(data);
        setUpdatedAt(new Date());
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Could not reach the server.",
        );
      }
    }

    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Esc closes the drawer.
  useEffect(() => {
    if (!selectedId) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedId(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  const all = useMemo(() => tickets ?? [], [tickets]);

  const sorted = useMemo(
    () => [...all].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    [all],
  );

  const visible = sorted.filter(
    (t) => (!teamFilter || t.team === teamFilter) && (!statusFilter || t.status === statusFilter),
  );

  const selected = selectedId ? all.find((t) => t.ticket_id === selectedId) ?? null : null;

  const openCount = all.filter((t) => t.status === "open").length;
  const escalatedCount = all.filter((t) => t.status === "escalated").length;
  const median = medianMinutesToFirstReply(all);

  const selectClass =
    "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Dashboard
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {updatedAt
            ? `Updated ${updatedAt.toLocaleTimeString()} · refreshes every ${REFRESH_MS / 1000}s`
            : "Loading…"}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {error}
          {tickets ? " Showing the last data we received." : ""}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatTile label="Open tickets" value={String(openCount)} />
        <StatTile label="Escalated tickets" value={String(escalatedCount)} />
        <StatTile
          label="Median minutes to first reply"
          value={median === null ? "—" : String(Math.round(median * 10) / 10)}
        />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          Team
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value as Team | "")}
            className={selectClass}
          >
            <option value="">All</option>
            {TEAMS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          Status
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as Status | "")}
            className={selectClass}
          >
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">
          {visible.length} of {all.length} tickets
        </span>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Ticket</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Team</th>
              <th className="px-4 py-3 font-medium">Urgency</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => {
              const escalated = t.status === "escalated";
              return (
                <tr
                  key={t.ticket_id}
                  tabIndex={0}
                  onClick={() => setSelectedId(t.ticket_id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(t.ticket_id);
                    }
                  }}
                  className={`cursor-pointer border-t border-zinc-200 dark:border-zinc-800 ${
                    escalated
                      ? "bg-red-100 text-red-900 hover:bg-red-200 dark:bg-red-950 dark:text-red-100 dark:hover:bg-red-900"
                      : "bg-white text-zinc-800 hover:bg-zinc-50 dark:bg-black dark:text-zinc-200 dark:hover:bg-zinc-900"
                  }`}
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono">{t.ticket_id}</td>
                  <td className="px-4 py-3">{t.customer_email}</td>
                  <td className="px-4 py-3 capitalize">{t.team}</td>
                  <td className="px-4 py-3">{t.urgency}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium">{t.status}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(t.created_at)}</td>
                </tr>
              );
            })}
            {tickets && visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  No tickets match these filters.
                </td>
              </tr>
            )}
            {!tickets && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  {error ? "Could not load tickets." : "Loading…"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-10 flex justify-end">
          <button
            type="button"
            aria-label="Close details"
            onClick={() => setSelectedId(null)}
            className="absolute inset-0 bg-black/40"
          />
          <aside
            role="dialog"
            aria-label={`Ticket ${selected.ticket_id}`}
            className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white p-6 shadow-xl dark:bg-zinc-950"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-mono text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  {selected.ticket_id}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {selected.customer_email}
                  {selected.customer_id ? ` · ${selected.customer_id}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-md border border-zinc-300 px-3 py-1 text-sm text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                Close
              </button>
            </div>

            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm text-zinc-800 dark:text-zinc-200">
              <dt className="font-medium">Status</dt>
              <dd>{selected.status}</dd>
              <dt className="font-medium">Team</dt>
              <dd className="capitalize">{selected.team}</dd>
              <dt className="font-medium">Urgency</dt>
              <dd>{selected.urgency}</dd>
              <dt className="font-medium">Channel</dt>
              <dd>{selected.channel}</dd>
              <dt className="font-medium">Escalate</dt>
              <dd>{selected.escalate ? "yes" : "no"}</dd>
              <dt className="font-medium">Created</dt>
              <dd>{formatDate(selected.created_at)}</dd>
              <dt className="font-medium">Replied</dt>
              <dd>{selected.replied_at ? formatDate(selected.replied_at) : "—"}</dd>
            </dl>

            <h3 className="mt-6 text-sm font-semibold text-zinc-900 dark:text-zinc-50">Message</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">
              {selected.message}
            </p>

            <h3 className="mt-6 text-sm font-semibold text-zinc-900 dark:text-zinc-50">Reply</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">
              {selected.reply ?? "No reply yet."}
            </p>

            <h3 className="mt-6 text-sm font-semibold text-zinc-900 dark:text-zinc-50">jev (raw JSON)</h3>
            <pre className="mt-1 overflow-x-auto rounded-md bg-zinc-100 p-3 font-mono text-xs text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
              {selected.jev ? JSON.stringify(selected.jev, null, 2) : "null"}
            </pre>
          </aside>
        </div>
      )}
    </main>
  );
}
