import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, ChevronRight, Hammer, Package, Scissors, Truck, UserRoundCheck, Warehouse, Wrench } from "lucide-react";
import { queryActiveDispatch } from "@/services/dispatchDocuments";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLiveData } from "@/hooks/useLiveData";
import { Button } from "@/components/ui/button";
import { readAllRows } from "@/lib/readAllRows";
import { buildTodayBrief, greetingFor, workshopLoad, TODAY_LONG_WAIT_DAYS, type AttentionKind, type TodayJob, type TodayOrder } from "@/lib/todayBrief";
import { cn } from "@/lib/utils";

interface OperationsHomePageProps { onNavigate: (view: string) => void; userName?: string | null; }
type Load = { open: number; overdue: number };
interface Extras { deliveries: number | null; collections: number | null; myTasks: number; myTasksOverdue: number; completedToday: number; sharpening: Load; repairs: Load; fabrication: Load; }

const EMPTY: Load = { open: 0, overdue: 0 };
const ATTENTION_PREVIEW = 8;
const KIND_STYLE: Record<AttentionKind, string> = {
  overdue: "bg-destructive/10 text-destructive",
  today: "bg-warning/15 text-warning",
  urgent: "bg-warning/15 text-warning",
  waiting: "bg-muted text-muted-foreground",
};

export default function OperationsHomePage({ onNavigate, userName }: OperationsHomePageProps) {
  const { user } = useAuth();
  const [orders, setOrders] = useState<TodayOrder[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [extras, setExtras] = useState<Extras>({ deliveries: null, collections: null, myTasks: 0, myTasksOverdue: 0, completedToday: 0, sharpening: EMPTY, repairs: EMPTY, fabrication: EMPTY });
  const [error, setError] = useState("");
  const [dispatchError, setDispatchError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const fetchBrief = useCallback(async () => {
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const s = supabase as any;
    try {
      const [openOrders, deliveries, collections, tasks, completed, sharpening, repairs, fabrication] = await Promise.all([
        readAllRows<TodayOrder>((from, to) => s.from("orders").select("id,order_number,company_id,status,completed_date,urgency,required_by,assigned_to,created_at").is("completed_date", null).order("id").range(from, to)),
        queryActiveDispatch("delivery"),
        queryActiveDispatch("collection"),
        user?.id ? readAllRows<{ due_at: string | null }>((from, to) => s.from("team_action_items").select("id,due_at").eq("assigned_to", user.id).neq("status", "done").order("id").range(from, to)) : Promise.resolve([]),
        s.from("orders").select("id", { count: "exact", head: true }).gte("completed_date", dayStart.toISOString()),
        readAllRows<any>((from, to) => s.from("sharpening_jobs").select("id,status,deadline_date").is("completed_at", null).order("id").range(from, to)),
        readAllRows<any>((from, to) => s.from("repair_tickets").select("id,status,deadline_date").is("completed_at", null).order("id").range(from, to)),
        readAllRows<any>((from, to) => s.from("fabrication_projects").select("id,stage,due_date").is("completed_at", null).order("id").range(from, to)),
      ]);
      if (completed.error) throw new Error(completed.error.message);
      const jobs = (rows: any[], key: string): TodayJob[] => rows.map((row) => ({ status: row.status, stage: row.stage, due: row[key] }));
      setDispatchError(deliveries.error?.message || collections.error?.message || "");
      setOrders(openOrders);
      setExtras((previous) => ({
        deliveries: deliveries.error ? previous.deliveries : (deliveries.data || []).length,
        collections: collections.error ? previous.collections : (collections.data || []).length,
        myTasks: tasks.length,
        myTasksOverdue: tasks.filter((task) => task.due_at && new Date(task.due_at).getTime() < now.getTime()).length,
        completedToday: completed.count ?? 0,
        sharpening: workshopLoad(jobs(sharpening, "deadline_date"), now),
        repairs: workshopLoad(jobs(repairs, "deadline_date"), now),
        fabrication: workshopLoad(jobs(fabrication, "due_date"), now),
      }));
      setError("");
    } catch (reason: any) {
      setError(reason?.message || "Could not load today's figures.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { void fetchBrief(); }, [fetchBrief]);
  useLiveData(["orders", "dispatch_documents", "team_action_items", "sharpening_jobs", "repair_tickets", "fabrication_projects"], () => void fetchBrief(), { channelName: "operations-home-live", fallbackIntervalMs: 60_000 });

  const brief = useMemo(() => buildTodayBrief(orders), [orders]);
  const attention = showAll ? brief.attention : brief.attention.slice(0, ATTENTION_PREVIEW);
  const comingUp = brief.comingUp.slice(0, 6);

  // Client names only for the orders actually listed.
  const neededIds = useMemo(() => [...new Set([...brief.attention.slice(0, 60), ...brief.comingUp.slice(0, 6)].map((row) => row.order.company_id).filter(Boolean) as string[])].sort().join(","), [brief]);
  useEffect(() => {
    if (!neededIds) return;
    let cancelled = false;
    void supabase.from("companies").select("id,name").in("id", neededIds.split(",")).then(({ data }) => {
      if (!cancelled && data) setNames(new Map(data.map((company) => [company.id, company.name])));
    });
    return () => { cancelled = true; };
  }, [neededIds]);

  const value = (n: number | null) => loading || n === null ? "—" : n;
  const firstName = (userName || "").trim().split(/\s+/)[0];
  const today = new Date();
  const tiles = [
    { label: "Open orders", value: brief.counts.open, note: `${brief.counts.unassigned} without an owner`, icon: Package, go: "orders" },
    { label: "Overdue", value: brief.counts.overdue, note: `${brief.counts.dueToday} due today`, icon: AlertTriangle, go: "orders", alert: brief.counts.overdue > 0 },
    { label: "Urgent", value: brief.counts.urgent, note: `${brief.counts.waiting} open over ${TODAY_LONG_WAIT_DAYS} days`, icon: CalendarClock, go: "orders", alert: brief.counts.urgent > 0 },
    { label: "Deliveries", value: extras.deliveries, note: "Waiting to go out", icon: Truck, go: "fulfillment" },
    { label: "Collections", value: extras.collections, note: "Waiting at suppliers", icon: Warehouse, go: "fulfillment" },
    { label: "Completed today", value: extras.completedToday, note: "Orders finished", icon: CheckCircle2, go: "history" },
  ];
  const workshop = [
    { label: "Sharpening", icon: Scissors, go: "sharpening", load: extras.sharpening },
    { label: "Repairs", icon: Wrench, go: "repairs", load: extras.repairs },
    { label: "Fabrication", icon: Hammer, go: "fabrication", load: extras.fabrication },
  ];
  const orderRow = (order: TodayOrder, right: React.ReactNode) => (
    <button key={order.id} type="button" onClick={() => onNavigate("orders")} className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-muted/50">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{order.order_number || "No order number"}</p>
        <p className="truncate text-xs text-muted-foreground">{order.company_id ? names.get(order.company_id) ?? "…" : "No client"}{!order.assigned_to && " · no owner"}</p>
      </div>
      {right}
    </button>
  );
  const panel = "overflow-hidden rounded-md border border-border bg-card";
  const panelHead = "flex items-center justify-between gap-2 border-b border-border px-3 py-2";

  return (
    <div className="space-y-4 animate-in fade-in duration-300" data-testid="today-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight">{greetingFor(today)}{firstName ? `, ${firstName}` : ""}</h1>
          <p className="text-xs text-muted-foreground">{today.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })} · {loading ? "loading…" : brief.counts.attention === 0 ? "nothing needs attention right now" : `${brief.counts.attention} order${brief.counts.attention === 1 ? "" : "s"} need attention`}</p>
        </div>
        <Button size="sm" onClick={() => onNavigate("my-work")}>
          <UserRoundCheck className="mr-1.5 h-4 w-4" />My Work{extras.myTasks > 0 && ` · ${extras.myTasks}`}{extras.myTasksOverdue > 0 && ` (${extras.myTasksOverdue} late)`}
        </Button>
      </div>

      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">Today's figures could not be loaded{orders.length ? " — showing the last ones loaded" : ""}: {error} <button type="button" className="font-semibold underline" onClick={() => void fetchBrief()}>Try again</button></p>}
      {dispatchError && <p role="alert" className="text-sm text-destructive">Delivery and collection counts are unavailable or out of date: {dispatchError}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((tile) => (
          <button key={tile.label} type="button" onClick={() => onNavigate(tile.go)} className={cn("flex items-center gap-2.5 rounded-md border bg-card px-3 py-2 text-left transition hover:border-primary/40", tile.alert ? "border-destructive/40" : "border-border")}>
            <tile.icon className={cn("h-4 w-4 shrink-0", tile.alert ? "text-destructive" : "text-primary")} />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground"><span className={cn("mr-1.5 text-base font-bold text-foreground", tile.alert && "text-destructive")}>{value(tile.value)}</span>{tile.label}</p>
              <p className="truncate text-[11px] text-muted-foreground">{loading ? " " : tile.note}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={panel} aria-label="Needs attention">
          <div className={panelHead}>
            <h2 className="text-sm font-bold">Needs attention <span className="ml-1 text-xs font-normal text-muted-foreground">{loading ? "" : brief.counts.attention}</span></h2>
            <span className="text-[11px] text-muted-foreground">Overdue, due today, urgent, or open over {TODAY_LONG_WAIT_DAYS} days</span>
          </div>
          <div className="divide-y divide-border">
            {attention.map((row) => orderRow(row.order, <span className={cn("shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold", KIND_STYLE[row.kind])}>{row.reason}</span>))}
            {!loading && brief.attention.length === 0 && <p className="flex items-center gap-2 px-3 py-6 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-primary" />No open order is overdue, urgent or stuck.</p>}
            {loading && <p className="px-3 py-6 text-sm text-muted-foreground">Loading…</p>}
          </div>
          {brief.attention.length > ATTENTION_PREVIEW && (
            <button type="button" aria-expanded={showAll} onClick={() => setShowAll((open) => !open)} className="w-full border-t border-border px-3 py-2 text-xs font-semibold text-primary hover:bg-muted/50">
              {showAll ? "Show fewer" : `Show all ${brief.attention.length}`}
            </button>
          )}
        </section>

        <div className="space-y-4">
          <section className={panel} aria-label="Due in the next 7 days">
            <div className={panelHead}>
              <h2 className="text-sm font-bold">Due in the next 7 days <span className="ml-1 text-xs font-normal text-muted-foreground">{loading ? "" : brief.comingUp.length}</span></h2>
              <button type="button" onClick={() => onNavigate("orders")} className="flex items-center text-[11px] font-semibold text-primary">Orders<ArrowRight className="ml-1 h-3 w-3" /></button>
            </div>
            <div className="divide-y divide-border">
              {comingUp.map((row) => orderRow(row.order, <span className="shrink-0 text-xs text-muted-foreground">{row.days === 1 ? "Tomorrow" : `In ${row.days} days`}</span>))}
              {!loading && comingUp.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">No open order has a required date in the next week.</p>}
              {brief.comingUp.length > comingUp.length && <p className="px-3 py-2 text-[11px] text-muted-foreground">+ {brief.comingUp.length - comingUp.length} more</p>}
            </div>
          </section>

          <section className={panel} aria-label="Workshop">
            <div className={panelHead}><h2 className="text-sm font-bold">Workshop</h2><span className="text-[11px] text-muted-foreground">Open jobs</span></div>
            <div className="divide-y divide-border">
              {workshop.map((row) => (
                <button key={row.label} type="button" onClick={() => onNavigate(row.go)} className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-muted/50">
                  <row.icon className="h-4 w-4 shrink-0 text-primary" />
                  <span className="flex-1 text-sm font-semibold">{row.label}</span>
                  {row.load.overdue > 0 && <span className="rounded bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">{row.load.overdue} late</span>}
                  <span className="w-8 text-right text-sm font-bold">{loading ? "—" : row.load.open}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
