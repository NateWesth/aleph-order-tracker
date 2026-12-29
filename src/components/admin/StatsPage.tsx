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
import OrderActivityHeatmap from "./OrderActivityHeatmap";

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
  const since = subDays(to, Math.max(days, 90) + 7).toISOString();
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
  const orders = useQuery({ queryKey: ["stats-orders", "activity-v1", days], queryFn: () => loadOrderStats(days), staleTime: 60_000 });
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
  const maxWorkload = Math.max(1, ...overview.workload.map((entry) => entry.open));

  const backlogChange = overview.period.received - overview.period.completed;
  const waitingShare = overview.open.count ? Math.round(overview.open.waitingLong / overview.open.count * 100) : 0;
  const bottleneck = [...stages].sort((a, b) => b.value - a.value)[0];
  const lateWorkshop = ops ? ops.sharpeningLate + ops.repairsLate + ops.fabricationLate : null;

  return (
    <div className="aleph-page-workspace min-w-0 space-y-4 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div><h1 className="font-display text-xl font-bold tracking-tight">Stats</h1><p className="text-xs text-muted-foreground">Management overview · {format(from, "d MMM")} – {format(to, "d MMM yyyy")}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Period" className="flex rounded-md border border-border p-0.5">
            {PRESETS.map((option) => <button key={option.key} type="button" role="tab" aria-selected={preset === option.key} onClick={() => setPreset(option.key)} className={cn("rounded px-3 py-1.5 text-xs font-semibold transition", preset === option.key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground")}>{option.label}</button>)}
          </div>
          <Button size="sm" variant="outline" aria-label="Refresh statistics" disabled={orders.isFetching || operations.isFetching} onClick={() => { void orders.refetch(); void operations.refetch(); }}><RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", (orders.isFetching || operations.isFetching) && "animate-spin")} />Refresh data</Button>
          <ReportGenerator />
        </div>
      </header>

      <section aria-label="Business snapshot" className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <Tile label="Open order value" value={money(overview.open.value)} hint={`${overview.open.count} active orders · all ages`} />
        <Tile label="Long-waiting orders" value={overview.open.waitingLong} alert={overview.open.waitingLong > 0} hint={`${waitingShare}% of active work · over ${LONG_WAIT_DAYS} days old`} />
        <Tile label="Completed this period" value={overview.period.completed} hint={`${money(overview.period.completedValue)} saved order value`} />
        <Tile label="Backlog movement" value={`${backlogChange > 0 ? "+" : ""}${backlogChange}`} alert={backlogChange > 0} hint={backlogChange > 0 ? "More received than completed" : backlogChange < 0 ? "More completed than received" : "Received and completed are balanced"} />
      </section>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Panel title="Attention first">
            <p className="-mt-2 mb-3 text-xs text-muted-foreground">Priorities from the current records — no AI guesswork.</p>
            <div className="divide-y divide-border">
              <Insight label="Assign outstanding ownership" value={`${overview.open.unassigned} orders`} detail={`${money(overview.open.unassignedValue)} without an owner; ${overview.open.urgentUnassigned} are urgent.`} alert={overview.open.unassigned > 0} />
              <Insight label="Follow up long-waiting work" value={money(overview.open.waitingValue)} detail={`${overview.open.waitingLong} orders are more than ${LONG_WAIT_DAYS} days old. Age is not a missed delivery promise.`} alert={overview.open.waitingLong > 0} />
              <Insight label="Clear the largest unit queue" value={pipelineTotal ? bottleneck.label : "No queue"} detail={pipelineTotal ? `${bottleneck.value.toLocaleString()} units — ${Math.round(bottleneck.value / pipelineTotal * 100)}% of outstanding units. Unit counts do not measure work effort.` : "No outstanding units in the loaded open orders."} />
              <Insight label="Review overdue workshop jobs" value={lateWorkshop === null ? "Unavailable" : `${lateWorkshop} jobs`} detail={ops ? `${ops.sharpeningLate} sharpening · ${ops.repairsLate} repairs · ${ops.fabricationLate} fabrication, past their saved due dates.` : "Workshop figures are loading or could not be read."} alert={!!lateWorkshop} />
            </div>
          </Panel>

          <Panel title="Order flow & turnaround">
            <div className="grid grid-cols-2 gap-x-5 gap-y-3 border-b border-border pb-3 sm:grid-cols-4">
              <MiniStat label="Received" value={overview.period.received} hint={money(overview.period.receivedValue)} />
              <MiniStat label="Completed" value={overview.period.completed} hint={money(overview.period.completedValue)} />
              <MiniStat label="Typical turnaround" value={overview.period.medianTurnaroundDays === null ? "–" : `${overview.period.medianTurnaroundDays}d`} hint="Median completion time" />
              <MiniStat label="90% completed within" value={overview.period.p90TurnaroundDays === null ? "–" : `${overview.period.p90TurnaroundDays}d`} hint={`${overview.period.turnaroundSample} valid durations`} />
            </div>
            <div className="mt-3 h-48">
              <ResponsiveContainer width="100%" height="100%"><BarChart data={chart} barGap={3}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={28} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                <Tooltip cursor={{ fill: "hsl(var(--muted) / 0.5)" }} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 12 }} />
                <Bar dataKey="Received" fill="hsl(var(--muted-foreground) / 0.4)" radius={[3, 3, 0, 0]} /><Bar dataKey="Completed" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
              </BarChart></ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground"><span>Weekly: Received / Completed</span><span>Average turnaround: {overview.period.avgTurnaroundDays ?? "–"} days</span></div>
            <p className="mt-2 text-[10px] text-muted-foreground">Completions can include older orders; this is not a completion rate for the received orders. Values are saved totals, not revenue or profit.</p>
          </Panel>

          <OrderActivityHeatmap activity={overview.activity} />
          <Panel title="Clients with the most open order value">
            {overview.clientExposure.length === 0 ? <Empty>No open orders.</Empty> : <div className="divide-y divide-border">
              {overview.clientExposure.map((client, index) => <div key={client.companyId ?? "none"} className="flex items-center gap-3 py-2.5 text-xs"><span className="w-5 text-muted-foreground tabular-nums">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0 flex-1"><p className="truncate font-semibold">{company(client.companyId)}</p><p className="mt-0.5 text-muted-foreground">{client.orders} open · {client.longWaiting} over 7 days old</p></div><span className="shrink-0 font-semibold tabular-nums">{money(client.value)}</span></div>)}
            </div>}
          </Panel>
          <AISummary overview={overview} operations={ops} periodLabel={PRESETS.find((option) => option.key === preset)!.label} company={company} />
        </div>

        <div className="min-w-0 space-y-4">
          <Panel title="Outstanding units">
            {pipelineTotal === 0 ? <Empty>No open order units.</Empty> : <ul className="space-y-3">{stages.map((stage) => <li key={stage.label}><div className="flex justify-between gap-2 text-xs"><span>{stage.label}</span><span className="font-semibold tabular-nums">{stage.value.toLocaleString()}</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", stage.tone)} style={{ width: `${stage.value / pipelineTotal * 100}%` }} /></div></li>)}</ul>}
          </Panel>
          <Panel title="Open order age & value">
            <div className="divide-y divide-border">{overview.aging.map((band) => <div key={band.label} className="flex items-center justify-between gap-2 py-2 text-xs"><span className="text-muted-foreground">{band.label}</span><span className={cn("tabular-nums", band.min >= 15 && band.count > 0 && "text-destructive")}><strong>{band.count}</strong> orders · {money(band.value)}</span></div>)}</div>
            <p className="mt-2 text-[10px] text-muted-foreground">Age since creation, not the promised delivery date.</p>
          </Panel>
          <Panel title="Longest-waiting orders">
            {overview.open.oldest.length === 0 ? <Empty>No open orders.</Empty> : <ul className="divide-y divide-border">{overview.open.oldest.slice(0, 5).map((order) => <li key={order.id} className="flex items-center justify-between gap-2 py-2 text-xs"><span className="min-w-0"><span className="block truncate font-semibold">{order.orderNumber}</span><span className="block truncate text-muted-foreground">{company(order.companyId)}</span></span><span className="shrink-0 font-semibold tabular-nums">{order.daysOpen}d</span></li>)}</ul>}
          </Panel>
          <Panel title="Workshop & dispatch">
            {!ops ? <Empty>{operations.isError ? "Could not load operational figures." : "Loading…"}</Empty> : <ul className="divide-y divide-border text-xs"><CountRow label="Sharpening open" value={ops.sharpening} late={ops.sharpeningLate} /><CountRow label="Repairs open" value={ops.repairs} late={ops.repairsLate} /><CountRow label="Fabrication open" value={ops.fabrication} late={ops.fabricationLate} /><CountRow label="Collections to do" value={ops.collections} /><CountRow label="Deliveries to do" value={ops.deliveries} /><CountRow label="Active saved routes" value={ops.routes} /></ul>}
            {ops && <p className="mt-3 border-t border-border pt-2 text-[10px] text-muted-foreground">Zoho last checked: {ops.zohoCheckedAt ? format(new Date(ops.zohoCheckedAt), "d MMM yyyy HH:mm") : "No successful check saved"}</p>}
          </Panel>
          <Panel title="Team order workload">
            {overview.workload.length === 0 ? <Empty>No open orders.</Empty> : <ul className="space-y-2.5">{overview.workload.map((entry) => <li key={entry.userId ?? "none"}><div className="flex justify-between gap-2 text-xs"><span className="truncate">{entry.userId ? people.get(entry.userId) ?? "Team member" : "Not assigned"}</span><strong>{entry.open}</strong></div><div className="mt-1 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary/70" style={{ width: `${entry.open / maxWorkload * 100}%` }} /></div></li>)}</ul>}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Insight({ label, value, detail, alert }: { label: string; value: string; detail: string; alert?: boolean }) {
  return <div className="flex gap-3 py-3"><span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", alert ? "bg-destructive" : "bg-primary")} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><h3 className="text-xs font-semibold">{label}</h3><span className={cn("text-xs font-bold tabular-nums", alert && "text-destructive")}>{value}</span></div><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{detail}</p></div></div>;
}
function MiniStat({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return <div><p className="text-[10px] text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold tabular-nums">{value}</p><p className="text-[10px] text-muted-foreground">{hint}</p></div>;
}

function Tile({ label, value, hint, alert }: { label: string; value: string | number; hint?: string; alert?: boolean }) {
  return (
    <div className={cn("rounded-md border bg-card px-4 py-3", alert ? "border-destructive/40" : "border-border")}>
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 font-display text-2xl font-bold leading-none tabular-nums", alert && "text-destructive")}>{typeof value === "number" ? value.toLocaleString() : value}</p>
      {hint && <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="min-w-0 rounded-md border border-border bg-card p-4"><h2 className="mb-3 text-sm font-semibold">{title}</h2>{children}</section>;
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
