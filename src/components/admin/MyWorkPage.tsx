import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CalendarClock, ChevronRight, Flame, Layers, RefreshCw, ShoppingCart, Wrench, Truck, ListChecks, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLiveData } from "@/hooks/useLiveData";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { loadMyOrders, loadMyWorkshop, loadMyDispatch, loadMyTasks } from "@/services/myWork";
import { myWorkCoverOwners, loadCoveredMyWork } from '@/services/myWork';
import ContinuityPanel from '@/components/admin/ContinuityPanel';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { myWorkBucket, sortMyWork, type WorkBucket, type WorkRow } from "@/lib/myWork";
import { supplierToday } from "@/lib/supplierReliability";

const categories = [
  { id: 'orders', title: 'Purchasing & invoicing', icon: ShoppingCart, load: loadMyOrders },
  { id: 'workshop', title: 'Workshop jobs', icon: Wrench, load: loadMyWorkshop },
  { id: 'dispatch', title: 'Collections & deliveries', icon: Truck, load: loadMyDispatch },
  { id: 'tasks', title: 'Tasks & issues', icon: ListChecks, load: loadMyTasks },
] as const;
type Category = typeof categories[number]['id'];
interface MyWorkPageProps { onNavigate: (view: string) => void; }
export default function MyWorkPage({ onNavigate }: MyWorkPageProps) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Partial<Record<Category, WorkRow[]>>>({});
  const [errors, setErrors] = useState<Partial<Record<Category, string>>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [bucket, setBucket] = useState<WorkBucket | 'all'>('all');
  const [search, setSearch] = useState('');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const read = useRef(0);
  const load = useCallback(async () => {
    if (!user?.id) return;
    const generation = ++read.current;
    let covers: Awaited<ReturnType<typeof myWorkCoverOwners>>;
    try { covers = await myWorkCoverOwners(user.id); }
    catch (error) {
      if (generation !== read.current) return;
      setErrors(Object.fromEntries(categories.map(c => [c.id, error instanceof Error ? error.message : 'Temporary assignments could not load'])));
      setLoading(false); return;
    }
    const result = await Promise.allSettled(categories.map(category => loadCoveredMyWork(user.id, category.id, category.load, covers)));
    if (generation !== read.current) return;
    setRows(previous => {
      const next = { ...previous };
      result.forEach((entry, i) => { if (entry.status === 'fulfilled') next[categories[i].id] = entry.value; });
      return next;
    });
    const failures: Partial<Record<Category, string>> = {};
    result.forEach((entry, i) => { if (entry.status === 'rejected') failures[categories[i].id] = entry.reason instanceof Error ? entry.reason.message : 'Could not refresh'; });
    setErrors(failures); setLoading(false); setCheckedAt(new Date());
  }, [user?.id]);
  useEffect(() => { setRows({}); setErrors({}); setLoading(true); void load(); return () => { read.current++; }; }, [load]);
  useLiveData(['orders', 'order_items', 'companies', 'sharpening_jobs', 'repair_tickets', 'fabrication_projects', 'dispatch_documents', 'team_action_items', 'operations_exceptions', 'dispatch_routes', 'operational_leave_cover', 'responsibility_delegations'], load, { fallbackIntervalMs: 15000 });
  const open = (row: WorkRow) => {
    if (row.entityType) window.sessionStorage.setItem(`aleph:open-${row.entityType}`, row.id);
    onNavigate(row.view);
    if (row.entityType) window.setTimeout(() => window.dispatchEvent(new CustomEvent(`aleph:open-${row.entityType}`, { detail: row.id })), 80);
  };
  const today = supplierToday();
  const everything = categories.flatMap(category => rows[category.id] ?? []);
  const total = everything.length;
  const incomplete = Object.keys(errors).length > 0;
  const bucketCount = (id: WorkBucket) => everything.filter(row => myWorkBucket(row, today) === id).length;
  const tiles = [
    { id: 'overdue' as const, label: 'Overdue', icon: AlertTriangle, count: bucketCount('overdue'), tone: 'text-destructive' },
    { id: 'today' as const, label: 'Due today', icon: CalendarClock, count: bucketCount('today'), tone: 'text-warning' },
    { id: 'urgent' as const, label: 'Urgent', icon: Flame, count: bucketCount('urgent'), tone: 'text-primary' },
    { id: 'all' as const, label: 'All my work', icon: Layers, count: total, tone: 'text-foreground' },
  ];
  const term = search.trim().toLowerCase();
  const visibleFor = (id: Category) => sortMyWork((rows[id] ?? []).filter(row =>
    (bucket === 'all' || myWorkBucket(row, today) === bucket) && `${row.title} ${row.subtitle} ${row.status}`.toLowerCase().includes(term)), today);
  const dueLabel = (row: WorkRow) => {
    if (!row.due) return null;
    const due = row.due.slice(0, 10);
    if (due < today) {
      const days = Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000);
      return { text: `${days} day${days === 1 ? '' : 's'} overdue`, tone: 'bg-destructive/10 text-destructive' };
    }
    if (due === today) return { text: 'Due today', tone: 'bg-warning/15 text-warning' };
    return { text: `Due ${new Date(`${due}T00:00:00`).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`, tone: 'bg-muted text-muted-foreground' };
  };
  const shown = categories.filter(category => tab === 'all' || category.id === tab);

  return <div className="mx-auto max-w-7xl space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight">My Work</h1>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{user?.email}{checkedAt && ` · checked ${checkedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {incomplete && <Badge variant="destructive">Some work unavailable</Badge>}
        <Button size="sm" variant="outline" onClick={() => setHandoverOpen(true)}>Handover & requests</Button>
        <Button size="icon" variant="outline" className="h-9 w-9" aria-label="Refresh my work" onClick={() => void load()}><RefreshCw className="h-4 w-4" /></Button>
      </div>
    </header>

    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {tiles.map(tile => <button key={tile.id} type="button" aria-pressed={bucket === tile.id} onClick={() => setBucket(tile.id)}
        className={cn("flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition", bucket === tile.id ? "border-primary shadow-sm ring-1 ring-primary/30" : "border-border hover:border-primary/30")}>
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted", tile.count > 0 && tile.tone)}><tile.icon className="h-4 w-4" /></span>
        <span className="min-w-0">
          <span className={cn("block font-display text-2xl font-bold leading-none tabular-nums", tile.count > 0 ? tile.tone : "text-muted-foreground")}>{loading ? '–' : tile.count}</span>
          <span className="mt-1 block truncate text-[11px] font-semibold text-muted-foreground">{tile.label}</span>
        </span>
      </button>)}
    </div>

    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2 lg:flex-row lg:items-center">
      <div role="tablist" aria-label="Type of work" className="flex gap-1 overflow-x-auto">
        {[{ id: 'all', title: 'Everything', count: total }, ...categories.map(c => ({ id: c.id as string, title: c.title, count: rows[c.id]?.length ?? 0 }))].map(option =>
          <button key={option.id} type="button" role="tab" aria-selected={tab === option.id} onClick={() => setTab(option.id)}
            className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition", tab === option.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
            {option.title}<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground">{option.count}</span>
          </button>)}
      </div>
      <div className="relative min-w-0 flex-1 lg:ml-auto lg:max-w-xs">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Search my work" placeholder="Search jobs, clients or orders" className="h-9 pl-9" value={search} onChange={e => setSearch(e.target.value)} />
      </div>
    </div>

    <div className={cn("grid gap-3", shown.length > 1 && "lg:grid-cols-2")}>
      {shown.map(category => {
        const visible = visibleFor(category.id);
        return <section key={category.id} aria-label={category.title} className="min-w-0 self-start overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><category.icon className="h-4 w-4 text-primary" />{category.title}</h2>
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">{errors[category.id] ? 'Unavailable' : visible.length}</span>
          </div>
          {errors[category.id] && <p role="alert" className="border-b border-border px-3 py-2 text-xs text-destructive">Could not verify this work: {errors[category.id]}. Any previous entries may be stale.</p>}
          {loading ? <p className="px-3 py-6 text-sm text-muted-foreground">Loading assigned work…</p>
            : !visible.length ? (!errors[category.id] && <p className="px-3 py-6 text-sm text-muted-foreground">{search || bucket !== 'all' ? 'Nothing matches this filter.' : 'Nothing assigned to you here.'}</p>)
            : <ul className="max-h-[32rem] divide-y divide-border overflow-y-auto">{visible.map(row => {
              const due = dueLabel(row);
              return <li key={`${row.category}-${row.id}-${row.status}`}>
                <button type="button" onClick={() => open(row)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="break-words text-sm font-semibold">{row.title}</span>
                      {['urgent', 'critical', 'high'].includes(row.priority ?? '') && <Badge variant="destructive" className="px-1.5 py-0 text-[10px] capitalize">{row.priority}</Badge>}
                      {due && <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", due.tone)}>{due.text}</span>}
                    </span>
                    {row.subtitle && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{row.subtitle}</span>}
                    <span className="mt-1.5 flex flex-wrap gap-1">{row.status.split(' · ').filter(Boolean).map(part =>
                      <span key={part} className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted-foreground">{part}</span>)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </li>;
            })}</ul>}
        </section>;
      })}
    </div>
    <Dialog open={handoverOpen} onOpenChange={setHandoverOpen}><DialogContent className="max-h-[85dvh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>Handover & client requests</DialogTitle></DialogHeader>{handoverOpen && <ContinuityPanel />}</DialogContent></Dialog>
  </div>;
}
