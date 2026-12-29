import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ChevronDown, RefreshCw, Sparkles } from "lucide-react";
import { format, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { cn } from "@/lib/utils";
import { readAllRows } from "@/lib/readAllRows";
import { readRowsByIds } from "@/lib/readRowsByIds";
import { isActiveOrder } from "@/lib/orderLifecycle";
import { supplierToday } from "@/lib/supplierReliability";
import { buildStatsOverview, LONG_WAIT_DAYS, type StatsItem, type StatsOrder, type StatsOverview } from "@/lib/statsOverview";
import ReportGenerator from "./ReportGenerator";

const PRESETS = [
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
  { key: "90d", label: "90 days", days: 90 },
] as const;
type PresetKey = (typeof PRESETS)[number]["key"];

const money = (value: number) => `R${Math.round(value).toLocaleString("en-ZA")}`;
const db = supabase as any;

async function loadOrderStats(days: number) {
  const to = new Date();
  const from = subDays(to, days);
  // Open orders of any age, plus everything received or completed far enough back for the weekly chart.
  const since = subDays(to, Math.max(days, 28) + 7).toISOString();
  const orders = await readAllRows<StatsOrder>((start, end) => supabase.from("orders")
    .select("id,order_number,status,urgency,created_at,completed_date,total_amount,company_id,assigned_to")
    .or(`completed_date.is.null,completed_date.gte.${since},created_at.gte.${since}`).order("id").range(start, end));
  const open = orders.filter(isActiveOrder);
  const [items, companies, people] = await Promise.all([
    readRowsByIds<StatsItem>(open.map((order) => order.id), (batch, start, end) => supabase.from("order_items")
      .select("order_id,quantity,qty_on_po,qty_received,qty_invoiced,qty_completed,progress_stage").in("order_id", batch).order("id").range(start, end)),
    readRowsByIds<{ id: string; name: string }>([...new Set(orders.flatMap((order) => (order.company_id ? [order.company_id] : [])))],
      (batch, start, end) => supabase.from("companies").select("id,name").in("id", batch).order("id").range(start, end)),
    readRowsByIds<{ id: string; full_name: string | null; email: string | null }>([...new Set(open.flatMap((order) => (order.assigned_to ? [order.assigned_to] : [])))],
      (batch, start, end) => supabase.from("profiles").select("id,full_name,email").in("id", batch).order("id").range(start, end)),
  ]);
  return {
    overview: buildStatsOverview(orders, items, { from, to }, to),
    companies: new Map(companies.map((company) => [company.id, company.name])),
    people: new Map(people.map((person) => [person.id, person.full_name || person.email || "Team member"])),
    from, to,
  };
}

/** Counts only: no rows are downloaded for the workshop, dispatch and purchasing figures. */
async function loadOperationsCounts() {
  const today = supplierToday();
  const count = async (query: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    const { count: total, error } = await query;
    if (error) throw new Error(error.message);
    return total ?? 0;
  };
  const head = (table: string) => db.from(table).select("id", { count: "exact", head: true });
  const dispatch = (kind: string) => head("dispatch_documents").eq("kind", kind).not("status", "in", "(completed,dismissed,cancelled)");
  const [sharpening, sharpeningLate, repairs, repairsLate, fabrication, fabricationLate, collections, deliveries, routes, sync] = await Promise.all([
    count(head("sharpening_jobs").is("completed_at", null)),
    count(head("sharpening_jobs").is("completed_at", null).lt("deadline_date", today)),
    count(head("repair_tickets").is("completed_at", null).is("scrapped_at", null)),
    count(head("repair_tickets").is("completed_at", null).is("scrapped_at", null).lt("deadline_date", today)),
    count(head("fabrication_projects").neq("stage", "completed")),
    count(head("fabrication_projects").neq("stage", "completed").lt("due_date", today)),
    count(dispatch("collection")),
    count(dispatch("delivery")),
    count(head("dispatch_routes").not("status", "in", "(completed,cancelled)")),
    db.from("buying_sync_state").select("last_success_at").eq("id", true).maybeSingle(),
  ]);
  if (sync.error) throw new Error(sync.error.message);
  return { sharpening, sharpeningLate, repairs, repairsLate, fabrication, fabricationLate, collections, deliveries, routes, zohoCheckedAt: (sync.data?.last_success_at as string | null) ?? null };
}
type OperationsCounts = Awaited<ReturnType<typeof loadOperationsCounts>>;

export default function StatsPage() {
  const [preset, setPreset] = useState<PresetKey>("30d");
  const days = PRESETS.find((option) => option.key === preset)!.days;
  const orders = useQuery({ queryKey: ["stats-orders", days], queryFn: () => loadOrderStats(days), staleTime: 60_000 });
  const operations = useQuery({ queryKey: ["stats-operations"], queryFn: loadOperationsCounts, staleTime: 60_000 });

  if (orders.isLoading) return <PageSkeleton variant="stats" />;
  if (orders.isError || !orders.data) return (
    <div role="alert" className="mx-auto max-w-md rounded-xl border border-destructive/40 bg-destructive/10 p-5 text-center text-sm text-destructive">
      Stats could not be loaded{orders.error instanceof Error ? `: ${orders.error.message}` : "."}
      <div className="mt-3"><Button size="sm" variant="outline" onClick={() => void orders.refetch()}>Try again</Button></div>
    </div>
  );

  const { overview, companies, people, from, to } = orders.data;
  const ops = operations.data;
  const company = (id: string | null) => (id ? companies.get(id) ?? "Unknown client" : "No client");
  const pipelineTotal = overview.pipeline.awaitingStock + overview.pipeline.onOrder + overview.pipeline.toInvoice + overview.pipeline.readyToDeliver;
  const stages = [
    { label: "Still to buy", value: overview.pipeline.awaitingStock, tone: "bg-destructive" },
    { label: "On order with suppliers", value: overview.pipeline.onOrder, tone: "bg-warning" },
    { label: "In stock, to invoice", value: overview.pipeline.toInvoice, tone: "bg-primary" },
    { label: "Invoiced, to deliver", value: overview.pipeline.readyToDeliver, tone: "bg-success" },
  ];
  const chart = overview.weekly.map((week) => ({ week: format(new Date(week.start), "d MMM"), Received: week.received, Completed: week.completed }));
  const maxClientValue = Math.max(1, ...overview.clients.map((client) => client.value));
  const maxWorkload = Math.max(1, ...overview.workload.map((entry) => entry.open));

  return (
    <div className="aleph-page-workspace space-y-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Stats</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{format(from, "d MMM yyyy")} – {format(to, "d MMM yyyy")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Period" className="flex rounded-lg border border-border bg-muted/40 p-1">
            {PRESETS.map((option) => (
              <button key={option.key} type="button" role="tab" aria-selected={preset === option.key} onClick={() => setPreset(option.key)}
                className={cn("rounded-md px-3 py-1.5 text-xs font-semibold transition", preset === option.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {option.label}
              </button>
            ))}
          </div>
          <ReportGenerator />
        </div>
      </header>

      <AISummary overview={overview} operations={ops} periodLabel={PRESETS.find((option) => option.key === preset)!.label} company={company} />

      <section aria-label="Right now">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Right now</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Open orders" value={overview.open.count} hint={`${money(overview.open.value)} in value`} />
          <Tile label={`Waiting over ${LONG_WAIT_DAYS} days`} value={overview.open.waitingLong} alert={overview.open.waitingLong > 0} hint="open orders" />
          <Tile label="Urgent orders" value={overview.open.urgent} alert={overview.open.urgent > 0} hint="still open" />
          <Tile label="Units still to buy" value={overview.pipeline.awaitingStock} alert={overview.pipeline.awaitingStock > 0} hint="not on any PO yet" />
          <Tile label="Units to invoice" value={overview.pipeline.toInvoice} hint="in stock, not invoiced" />
          <Tile label="Stops to do" value={ops ? ops.collections + ops.deliveries : "–"} hint={ops ? `${ops.collections} collections · ${ops.deliveries} deliveries` : operations.isError ? "could not load" : "loading…"} />
        </div>
      </section>

      <section aria-label="This period">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Last {PRESETS.find((option) => option.key === preset)!.label}</h2>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          <Tile label="Orders received" value={overview.period.received} hint={`${money(overview.period.receivedValue)} in value`} />
          <Tile label="Orders completed" value={overview.period.completed} hint={overview.period.received ? `${Math.round((overview.period.completed / overview.period.received) * 100)}% of orders received` : "no orders received"} />
          <Tile label="Average turnaround" value={overview.period.avgTurnaroundDays === null ? "–" : `${overview.period.avgTurnaroundDays} days`} hint="order received to completed" />
          <Tile label="Backlog change" value={`${overview.period.received - overview.period.completed > 0 ? "+" : ""}${overview.period.received - overview.period.completed}`} alert={overview.period.received - overview.period.completed > 0} hint="received minus completed" />
        </div>
      </section>

      <section aria-label="Management priorities">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Management priorities</h2>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          <Tile label="Orders without an owner" value={overview.open.unassigned} alert={overview.open.unassigned > 0} hint={`${money(overview.open.unassignedValue)} in open order value`} />
          <Tile label="Value waiting over 7 days" value={money(overview.open.waitingValue)} alert={overview.open.waitingValue > 0} hint="saved value of long-waiting orders" />
          <Tile label="Completed order value" value={money(overview.period.completedValue)} hint="completed in the selected period · not profit" />
          <Tile label="Overdue workshop work" value={ops ? ops.sharpeningLate + ops.repairsLate + ops.fabricationLate : "–"} alert={!!ops && ops.sharpeningLate + ops.repairsLate + ops.fabricationLate > 0} hint={ops ? "past their saved due date" : operations.isError ? "could not load" : "loading…"} />
        </div>
      </section>

      <Panel title="Open order age & value">
        <p className="-mt-1 mb-3 text-xs text-muted-foreground">Age since the order was created, not a promised delivery date. Values use saved order totals, not revenue or profit.</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {overview.aging.map((band) => (
            <div key={band.label} className={cn("rounded-lg border p-3", band.min >= 15 && band.count > 0 ? "border-destructive/30 bg-destructive/5" : "border-border bg-muted/20")}>
              <p className="text-xs text-muted-foreground">{band.label}</p>
              <p className="mt-1 text-lg font-bold tabular-nums">{band.count.toLocaleString()} <span className="text-xs font-normal text-muted-foreground">orders</span></p>
              <p className="text-xs font-medium tabular-nums">{money(band.value)}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Orders received and completed each week">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} barGap={2}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={28} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip cursor={{ fill: "hsl(var(--muted) / 0.5)" }} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="Received" fill="hsl(var(--muted-foreground) / 0.45)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Completed" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-muted-foreground/45" />Received</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-primary" />Completed</span>
          </div>
        </Panel>

        <Panel title="Where open order units are">
          {pipelineTotal === 0 ? <Empty>No open order units.</Empty> : (
            <ul className="space-y-3">
              {stages.map((stage) => (
                <li key={stage.label}>
                  <div className="flex items-baseline justify-between gap-2 text-xs"><span>{stage.label}</span><span className="font-semibold tabular-nums">{stage.value.toLocaleString()}</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", stage.tone)} style={{ width: `${(stage.value / pipelineTotal) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Longest-waiting open orders">
          {overview.open.oldest.length === 0 ? <Empty>No open orders.</Empty> : (
            <ul className="divide-y divide-border">
              {overview.open.oldest.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0"><span className="block truncate font-semibold">{order.orderNumber}</span><span className="block truncate text-xs text-muted-foreground">{company(order.companyId)}</span></span>
                  <span className={cn("shrink-0 rounded px-2 py-0.5 text-xs font-semibold tabular-nums", order.daysOpen > LONG_WAIT_DAYS ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>{order.daysOpen} day{order.daysOpen === 1 ? "" : "s"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Top clients by order value">
          {overview.clients.length === 0 ? <Empty>No orders received in this period.</Empty> : (
            <ul className="space-y-3">
              {overview.clients.map((client) => (
                <li key={client.companyId ?? "none"}>
                  <div className="flex items-baseline justify-between gap-2 text-xs"><span className="truncate font-medium">{company(client.companyId)}</span><span className="shrink-0 tabular-nums text-muted-foreground">{client.orders} order{client.orders === 1 ? "" : "s"} · <span className="font-semibold text-foreground">{money(client.value)}</span></span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${(client.value / maxClientValue) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Workshop">
          {!ops ? <Empty>{operations.isError ? "Could not load workshop figures." : "Loading…"}</Empty> : (
            <ul className="divide-y divide-border text-sm">
              <CountRow label="Sharpening jobs open" value={ops.sharpening} late={ops.sharpeningLate} />
              <CountRow label="Repairs open" value={ops.repairs} late={ops.repairsLate} />
              <CountRow label="Fabrication projects open" value={ops.fabrication} late={ops.fabricationLate} />
            </ul>
          )}
        </Panel>
        <Panel title="Collections & deliveries">
          {!ops ? <Empty>{operations.isError ? "Could not load dispatch figures." : "Loading…"}</Empty> : (
            <ul className="divide-y divide-border text-sm">
              <CountRow label="Supplier collections to do" value={ops.collections} />
              <CountRow label="Client deliveries to do" value={ops.deliveries} />
              <CountRow label="Routes in progress" value={ops.routes} />
              <li className="py-2 text-xs text-muted-foreground">Zoho last fully checked {ops.zohoCheckedAt ? format(new Date(ops.zohoCheckedAt), "d MMM yyyy HH:mm") : "never"}</li>
            </ul>
          )}
        </Panel>
        <Panel title="Open orders per person">
          {overview.workload.length === 0 ? <Empty>No open orders.</Empty> : (
            <ul className="space-y-3">
              {overview.workload.map((entry) => (
                <li key={entry.userId ?? "none"}>
                  <div className="flex items-baseline justify-between gap-2 text-xs"><span className="truncate font-medium">{entry.userId ? people.get(entry.userId) ?? "Team member" : "Not assigned"}</span><span className="font-semibold tabular-nums">{entry.open}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", entry.userId ? "bg-primary/70" : "bg-warning")} style={{ width: `${(entry.open / maxWorkload) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Tile({ label, value, hint, alert }: { label: string; value: string | number; hint?: string; alert?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-card p-3", alert ? "border-destructive/40" : "border-border")}>
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 font-display text-2xl font-bold leading-none tabular-nums", alert && "text-destructive")}>{typeof value === "number" ? value.toLocaleString() : value}</p>
      {hint && <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-xl border border-border bg-card p-4"><h2 className="mb-3 text-sm font-semibold">{title}</h2>{children}</section>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function CountRow({ label, value, late }: { label: string; value: number; late?: number }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        {late ? <span className="flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] font-semibold text-destructive"><AlertTriangle className="h-3 w-3" />{late} overdue</span> : null}
        <span className="font-display text-base font-bold tabular-nums">{value}</span>
      </span>
    </li>
  );
}

// ─── AI summary ────────────────────────────────────────────────────────────────

const SUMMARY_KEY = "aleph:stats-ai-summary";

function AISummary({ overview, operations, periodLabel, company }: { overview: StatsOverview; operations?: OperationsCounts; periodLabel: string; company: (id: string | null) => string }) {
  const figures = useMemo(() => !operations ? null : [
    `Period: last ${periodLabel}.`,
    `Open orders: ${overview.open.count} worth R${Math.round(overview.open.value)}; ${overview.open.waitingLong} open for more than ${LONG_WAIT_DAYS} days; ${overview.open.urgent} urgent.`,
    `Open order units: ${overview.pipeline.awaitingStock} still to buy, ${overview.pipeline.onOrder} on order with suppliers, ${overview.pipeline.toInvoice} in stock to invoice, ${overview.pipeline.readyToDeliver} invoiced to deliver.`,
    `In the period: ${overview.period.received} orders received worth R${Math.round(overview.period.receivedValue)}, ${overview.period.completed} completed, average turnaround ${overview.period.avgTurnaroundDays ?? "unknown"} days.`,
    `Longest-waiting open orders: ${overview.open.oldest.slice(0, 5).map((order) => `${order.orderNumber} (${company(order.companyId)}, ${order.daysOpen} days)`).join("; ") || "none"}.`,
    `Top clients by value: ${overview.clients.slice(0, 4).map((client) => `${company(client.companyId)} R${Math.round(client.value)} from ${client.orders} orders`).join("; ") || "none"}.`,
    `Workshop: ${operations.sharpening} sharpening jobs open (${operations.sharpeningLate} overdue), ${operations.repairs} repairs open (${operations.repairsLate} overdue), ${operations.fabrication} fabrication projects open (${operations.fabricationLate} overdue).`,
    `Dispatch: ${operations.collections} supplier collections and ${operations.deliveries} client deliveries still to do, ${operations.routes} routes in progress.`,
  ].join("\n"), [overview, operations, periodLabel, company]);

  const [text, setText] = useState("");
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const started = useRef(false);

  const generate = useCallback(async (input: string) => {
    setBusy(true); setError(null); setText("");
    let answer = "";
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Please sign in again to get the summary.");
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/order-insights`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({ question: `Write today's management overview for the Stats page. Use these current figures and prefer them over anything older. Say what is going well, what needs attention first, and what to do next.\n\n${input}` }),
      });
      if (!response.ok || !response.body) {
        const failure = await response.json().catch(() => null);
        throw new Error(failure?.error || failure?.message || `The summary service answered with error ${response.status}.`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline: number;
        while ((newline = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, newline).replace(/\r$/, "");
          buffer = buffer.slice(newline + 1);
          if (!line.startsWith("data: ") || line.slice(6).trim() === "[DONE]") continue;
          try {
            const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content;
            if (delta) { answer += delta; setText(answer); }
          } catch { /* incomplete frame; the rest arrives in the next chunk */ }
        }
      }
      if (!answer.trim()) throw new Error("The summary came back empty.");
      const at = new Date().toISOString();
      setGeneratedAt(at);
      localStorage.setItem(SUMMARY_KEY, JSON.stringify({ day: supplierToday(), text: answer, at }));
    } catch (failure) {
      setText("");
      setError(failure instanceof Error ? failure.message : "The summary could not be written.");
    } finally { setBusy(false); }
  }, []);

  // One summary a day is written automatically; Refresh writes a new one on request.
  useEffect(() => {
    if (!figures || started.current) return;
    started.current = true;
    try {
      const saved = JSON.parse(localStorage.getItem(SUMMARY_KEY) || "null");
      if (saved?.day === supplierToday() && saved.text) { setText(saved.text); setGeneratedAt(saved.at); return; }
    } catch { /* unreadable saved summary: write a new one */ }
    void generate(figures);
  }, [figures, generate]);

  return (
    <section aria-label="AI summary" className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />AI summary</h2>
        <div className="flex items-center gap-2">
          {generatedAt && !busy && <span className="text-[10px] text-muted-foreground">Written {format(new Date(generatedAt), "d MMM HH:mm")}</span>}
          {text && <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : "Read full report"}<ChevronDown className={cn("h-3 w-3 transition-transform", expanded && "rotate-180")} /></Button>}
          <Button size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs" disabled={busy || !figures} onClick={() => figures && void generate(figures)}>
            <RefreshCw className={cn("h-3.5 w-3.5", busy && "animate-spin")} />{busy ? "Writing…" : "Refresh"}
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="mt-1 text-xs text-destructive">The summary is not available right now: {error}</p>
        : text ? <p className={cn("mt-1 whitespace-pre-line text-xs leading-relaxed", !expanded && "line-clamp-2")}>{text}</p>
        : <p className="mt-1 text-xs text-muted-foreground">{busy || !figures ? "Reading today's figures…" : "No summary yet."}</p>}
    </section>
  );
}
