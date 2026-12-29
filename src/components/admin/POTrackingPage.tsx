import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChevronDown,
  ChevronRight,
  Search,
  Truck,
  Package,
  Mail,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import { format } from "date-fns";
import { useIsMobile } from "@/hooks/use-mobile";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { OrderWithCompany } from "@/components/orders/types/orderTypes";
import OrderDetailsDialog from "@/components/orders/components/OrderDetailsDialog";
import { getPurchaseOrderLineDisplayName, getPurchaseOrderLineSecondaryName } from "@/lib/itemDisplay";
import { cn } from "@/lib/utils";
import { applyLocalPOCollectionProgress, normalizePONumber, poProgress, type POProgress } from "@/lib/poTracking";
import { createSavedSnapshotReader, PO_SNAPSHOT_ID } from "@/lib/savedSnapshot";

interface POLine {
  sku: string;
  name: string;
  description: string;
  quantity: number;
  quantityReceived: number;
  quantityBilled: number;
  outstanding: number;
  rate: number;
}

interface ZohoPO {
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  vendorId: string;
  vendorName: string;
  vendorEmail: string;
  date: string;
  expectedDeliveryDate: string | null;
  status: string;
  receivedStatus: string;
  billedStatus: string;
  total: number;
  outstandingValue: number;
  lines: POLine[];
  matchedBill?: string | null;
}

interface LinkedOrderRef {
  orderId: string;
  orderNumber: string;
  companyName: string;
  status: string | null;
  urgency: string | null;
  createdAt: string;
  description: string | null;
  companyId: string | null;
}

interface LocalCollectionProgress {
  status: string;
  collectionMethod: "pickup" | "supplier-delivery";
  isUrgent: boolean;
  lines: Record<string, number>;
}

const money = (n: number) =>
  `R${n.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function POTrackingPage() {
  const readPOSnapshot = useMemo(() => createSavedSnapshotReader<ZohoPO[]>("po_tracking_cache", PO_SNAPSHOT_ID), []);
  const [pos, setPos] = useState<ZohoPO[]>([]);
  const [linkedOrders, setLinkedOrders] = useState<Record<string, LinkedOrderRef[]>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [view, setView] = useState<"open" | "complete">("open");
  const [completeLimit, setCompleteLimit] = useState(40);
  const [selectedVendor, setSelectedVendor] = useState<string | null>(null);
  const [openPOs, setOpenPOs] = useState<Set<string>>(new Set());
  const [selectedOrder, setSelectedOrder] = useState<OrderWithCompany | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [collectionProgress, setCollectionProgress] = useState<Record<string, LocalCollectionProgress>>({});
  const { toast } = useToast();
  const isMobile = useIsMobile();

  useEffect(() => {
    fetchData();
  }, []);

  // Zoho webhooks update the shared cache once; Realtime delivers that same
  // snapshot to every open app without any browser polling or repeated API read.
  useEffect(() => {
    let localRefreshTimer: number | undefined;
    let fulfillmentRefreshTimer: number | undefined;
    const queueFulfillmentRefresh = () => {
      window.clearTimeout(fulfillmentRefreshTimer);
      fulfillmentRefreshTimer = window.setTimeout(() => void fetchCollectionProgress(), 500);
    };
    const channel = supabase
      .channel("po-tracking-event-cache")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "po_tracking_cache", filter: "id=eq.00000000-0000-0000-0000-000000000003" },
        (change) => {
          const next = change.new as { payload?: unknown; fetched_at?: string };
          if (!next?.payload) return;
          setPos(next.payload as ZohoPO[]);
          setFetchedAt(next.fetched_at || new Date().toISOString());
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_purchase_orders" },
        () => {
          window.clearTimeout(localRefreshTimer);
          localRefreshTimer = window.setTimeout(() => void fetchLinkedOrders(), 500);
        },
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "po_collection_state" }, queueFulfillmentRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "po_collection_events" }, queueFulfillmentRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "po_collection_event_lines" }, queueFulfillmentRefresh)
      .subscribe();

    return () => {
      window.clearTimeout(localRefreshTimer);
      window.clearTimeout(fulfillmentRefreshTimer);
      void supabase.removeChannel(channel);
    };
  }, []);


  const fetchLinkedOrders = async () => {
    const { data: links, error: linksError } = await supabase
      .from("order_purchase_orders")
      .select("order_id, purchase_order_number");

    if (linksError) throw linksError;

    if (!links?.length) {
      setLinkedOrders({});
      return;
    }

    const orderIds = [...new Set(links.map((l) => l.order_id))];
    const { data: ordersData, error: ordersError } = await supabase
      .from("orders")
      .select("id, order_number, status, urgency, created_at, company_id, description")
      .in("id", orderIds);
    if (ordersError) throw ordersError;

    const companyIds = [...new Set((ordersData || []).map((o) => o.company_id).filter(Boolean))] as string[];
    let companyMap = new Map<string, string>();
    if (companyIds.length) {
      const { data: companies, error: companiesError } = await supabase.from("companies").select("id, name").in("id", companyIds);
      if (companiesError) throw companiesError;
      companyMap = new Map((companies || []).map((c) => [c.id, c.name]));
    }

    // Index once rather than scanning the complete order list for every PO link.
    const orderMap = new Map((ordersData || []).map((order) => [order.id, order]));
    const map: Record<string, LinkedOrderRef[]> = {};
    links.forEach((link) => {
      const order = orderMap.get(link.order_id);
      if (!order) return;
      const key = normalizePONumber(link.purchase_order_number);
      if (!key) return;
      if (!map[key]) map[key] = [];
      if (map[key].some((o) => o.orderId === order.id)) return;
      map[key].push({
        orderId: order.id,
        orderNumber: order.order_number,
        companyName: order.company_id ? companyMap.get(order.company_id) || "Unknown" : "No Client",
        status: order.status,
        urgency: order.urgency,
        createdAt: order.created_at,
        description: order.description,
        companyId: order.company_id,
      });
    });
    setLinkedOrders(map);
  };

  const fetchCollectionProgress = async () => {
    const [{ data: states, error: statesError }, { data: events, error: eventsError }] = await Promise.all([
      supabase.from("po_collection_state").select("purchase_order_id, status, collection_method, is_urgent"),
      supabase.from("po_collection_events").select("id, purchase_order_id"),
    ]);
    if (statesError) throw statesError;
    if (eventsError) throw eventsError;

    const eventToPO = new Map((events || []).map((event) => [event.id, event.purchase_order_id]));
    const eventIds = [...eventToPO.keys()];
    const { data: lines, error: linesError } = eventIds.length
      ? await supabase.from("po_collection_event_lines").select("event_id, line_key, quantity_collected").in("event_id", eventIds)
      : ({ data: [], error: null } as any);
    if (linesError) throw linesError;

    const next: Record<string, LocalCollectionProgress> = {};
    (states || []).forEach((state) => {
      next[state.purchase_order_id] = {
        status: state.status,
        collectionMethod: state.collection_method === "supplier-delivery" ? "supplier-delivery" : "pickup",
        isUrgent: Boolean(state.is_urgent),
        lines: {},
      };
    });
    (lines || []).forEach((line) => {
      const poId = eventToPO.get(line.event_id);
      if (!poId) return;
      const progress = next[poId] || { status: "pending", collectionMethod: "pickup", isUrgent: false, lines: {} };
      progress.lines[line.line_key] = (progress.lines[line.line_key] || 0) + Number(line.quantity_collected || 0);
      next[poId] = progress;
    });
    setCollectionProgress(next);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cached] = await Promise.all([
        readPOSnapshot(),
        fetchLinkedOrders(),
        fetchCollectionProgress(),
      ]);

      // Only a brand-new installation with no snapshot performs one bootstrap
      // request. Subsequent loads are database-only and webhook-driven.
      let payload = cached;
      if (!payload?.payload) {
        const { data, error } = await supabase.functions.invoke("po-tracking-data", { body: { force: false } });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        payload = { id: PO_SNAPSHOT_ID, payload: data?.purchaseOrders || [], fetched_at: data?.fetchedAt || new Date().toISOString() };
      }

      const purchaseOrders = (payload?.payload || []) as unknown as ZohoPO[];
      setPos(purchaseOrders);
      setFetchedAt(payload?.fetched_at || null);
      const age = payload?.fetched_at ? Date.now() - new Date(payload.fetched_at).getTime() : Number.POSITIVE_INFINITY;
      if (cached?.payload && age > 10 * 60_000) {
        setSyncMessage("The saved Zoho snapshot is stale; updating it in the background…");
        window.setTimeout(() => void refreshFromZoho(), 0);
      }
    } catch (error: any) {
      console.error("Error fetching PO tracking data:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to load the shared purchase-order snapshot",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshFromZoho = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setSyncMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("po-tracking-data", { body: { refresh: true } });
      if (error) {
        let message = error.message;
        if (error.context instanceof Response) {
          try { message = (await error.context.json()).error || message; } catch { /* keep the original error */ }
        }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      if (!Array.isArray(data?.purchaseOrders)) throw new Error("Zoho returned an invalid purchase-order response");
      setPos(data.purchaseOrders as ZohoPO[]);
      setFetchedAt(data.fetchedAt || null);
      if (data.syncInProgress) {
        setSyncMessage("Another Zoho update is already running. This page will update when it finishes.");
      } else if (data.cached) {
        setSyncMessage("Zoho was checked within the last 10 minutes. The latest saved result is shown.");
      } else {
        setSyncMessage(`Updated from Zoho · ${data.purchaseOrders.length} outstanding POs`);
        toast({ title: "PO Tracker updated", description: "Latest outstanding purchase orders are now shown." });
      }
    } catch (error: any) {
      const message = error?.message || "Could not update purchase orders from Zoho";
      setSyncMessage(message);
      toast({ title: "Zoho update failed", description: `${message}. Existing POs remain visible.`, variant: "destructive" });
    } finally {
      setRefreshing(false);
    }
  };

  const displayPos = useMemo(
    () => pos.map((po) => {
      const applied = applyLocalPOCollectionProgress(po, collectionProgress[po.purchaseOrderId]);
      return { ...applied, progress: poProgress(applied) };
    }),
    [pos, collectionProgress],
  );

  const counts = useMemo(() => {
    const next: Record<POProgress, number> = { awaiting: 0, partial: 0, complete: 0 };
    displayPos.forEach((po) => { next[po.progress] += 1; });
    return next;
  }, [displayPos]);

  const vendorGroups = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const termKey = normalizePONumber(term);

    const matches = (po: ZohoPO) => {
      if (!term) return true;
      return (
        po.purchaseOrderNumber.toLowerCase().includes(term) ||
        (termKey.length >= 3 && normalizePONumber(po.purchaseOrderNumber).includes(termKey)) ||
        po.vendorName.toLowerCase().includes(term) ||
        po.lines.some(
          (l) =>
            l.sku.toLowerCase().includes(term) ||
            l.name.toLowerCase().includes(term) ||
            l.description.toLowerCase().includes(term)
        ) ||
        (linkedOrders[normalizePONumber(po.purchaseOrderNumber)] || []).some((o) =>
          o.orderNumber.toLowerCase().includes(term) || o.companyName.toLowerCase().includes(term)
        )
      );
    };

    const grouped = new Map<string, typeof displayPos>();
    displayPos
      .filter((po) => (view === "complete" ? po.progress === "complete" : po.progress !== "complete"))
      .filter(matches)
      .forEach((po) => {
        const key = po.vendorName || "Unknown supplier";
        grouped.set(key, [...(grouped.get(key) || []), po]);
      });

    return [...grouped.entries()]
      .map(([vendorName, vendorPOs]) => ({
        vendorName,
        vendorEmail: vendorPOs.find((p) => p.vendorEmail)?.vendorEmail || "",
        pos: vendorPOs.sort((a, b) => (b.date || "").localeCompare(a.date || "")),
        outstandingUnits: vendorPOs.reduce((sum, p) => sum + p.lines.reduce((s, l) => s + l.outstanding, 0), 0),
        outstandingValue: vendorPOs.reduce((sum, p) => sum + p.outstandingValue, 0),
      }))
      .sort((a, b) => b.pos.length - a.pos.length || a.vendorName.localeCompare(b.vendorName));
  }, [displayPos, searchTerm, linkedOrders, view]);

  useEffect(() => {
    if (selectedVendor && !vendorGroups.some((group) => group.vendorName === selectedVendor)) setSelectedVendor(null);
  }, [vendorGroups, selectedVendor]);

  const visiblePOs = useMemo(
    () => vendorGroups
      .filter((group) => !selectedVendor || group.vendorName === selectedVendor)
      .flatMap((group) => group.pos)
      .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [vendorGroups, selectedVendor],
  );
  const shownPOs = view === "complete" ? visiblePOs.slice(0, completeLimit) : visiblePOs;

  const toggle = (set: Set<string>, key: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setter(next);
  };

  const openOrder = (ref: LinkedOrderRef) => {
    setSelectedOrder({
      id: ref.orderId,
      order_number: ref.orderNumber,
      description: ref.description,
      status: ref.status,
      urgency: ref.urgency,
      company_id: ref.companyId,
      created_at: ref.createdAt,
      companyName: ref.companyName,
      supplier_id: null,
      purchase_order_number: null,
      supplierName: null,
    } as OrderWithCompany);
    setDetailsDialogOpen(true);
  };

  const progressBadge = (progress: POProgress) => {
    if (progress === "complete") return <Badge className="border-transparent bg-success/15 text-success hover:bg-success/15"><CheckCircle2 className="mr-1 h-3 w-3" />Complete</Badge>;
    if (progress === "partial") return <Badge className="border-transparent bg-warning/15 text-warning hover:bg-warning/15">Partly invoiced</Badge>;
    return <Badge variant="outline">Awaiting stock</Badge>;
  };

  if (loading) return <PageSkeleton variant="table" />;

  const tabs: { id: "open" | "complete"; label: string; count: number }[] = [
    { id: "open", label: "Awaiting stock", count: counts.awaiting + counts.partial },
    { id: "complete", label: "Completed", count: counts.complete },
  ];

  return (
    <div className="aleph-page-workspace aleph-po-workspace space-y-3">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold tracking-tight">PO Tracking</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {fetchedAt ? `Updated from Zoho ${format(new Date(fetchedAt), "dd MMM yyyy HH:mm")}` : "No saved Zoho update yet"}
            {counts.partial > 0 && ` · ${counts.partial} partly invoiced`}
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" disabled={refreshing} onClick={() => void refreshFromZoho()}>
          <RefreshCw className={cn("mr-2 h-4 w-4", refreshing && "animate-spin")} />
          {refreshing ? "Updating…" : "Update from Zoho"}
        </Button>
      </header>

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2 sm:flex-row sm:items-center">
        <div role="tablist" aria-label="Purchase order status" className="flex rounded-lg border border-border bg-muted/40 p-1">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" role="tab" aria-selected={view === tab.id}
              onClick={() => { setView(tab.id); setSelectedVendor(null); setCompleteLimit(40); }}
              className={cn("flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition",
                view === tab.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {tab.label}
              <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums", view === tab.id ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>{tab.count}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search purchase orders"
            placeholder="Search supplier, PO number, SKU, item or linked order…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 pl-9"
          />
        </div>
      </div>

      {syncMessage && <p role="status" className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">{syncMessage}</p>}

      {vendorGroups.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-4 py-12 text-center">
          <Truck className="mx-auto mb-3 h-9 w-9 text-muted-foreground/50" />
          <p className="text-sm font-medium text-muted-foreground">
            {searchTerm ? "No purchase orders match this search." : view === "open" ? "No purchase orders are awaiting stock." : "No completed purchase orders yet."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[230px_minmax(0,1fr)]">
          <aside aria-label="Suppliers" className="rounded-xl border border-border bg-card p-1.5 lg:sticky lg:top-3 lg:self-start">
            <div className="flex gap-1 overflow-x-auto lg:max-h-[calc(100dvh-14rem)] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
              {[{ vendorName: null as string | null, label: "All suppliers", count: vendorGroups.reduce((sum, group) => sum + group.pos.length, 0) },
                ...vendorGroups.map((group) => ({ vendorName: group.vendorName as string | null, label: group.vendorName, count: group.pos.length }))].map((entry) => {
                const active = selectedVendor === entry.vendorName;
                return (
                  <button key={entry.vendorName ?? "__all"} type="button" aria-pressed={active}
                    onClick={() => { setSelectedVendor(entry.vendorName); setCompleteLimit(40); }}
                    className={cn("flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition lg:shrink",
                      active ? "bg-primary/10 font-semibold text-primary" : "text-foreground hover:bg-muted/60")}>
                    <span className="max-w-[180px] truncate lg:max-w-none">{entry.label}</span>
                    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums", active ? "bg-primary/15" : "bg-muted text-muted-foreground")}>{entry.count}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs">
              <h2 className="font-semibold">{selectedVendor ?? "All suppliers"}</h2>
              <span className="tabular-nums text-muted-foreground">{visiblePOs.length} PO{visiblePOs.length !== 1 ? "s" : ""}</span>
              {selectedVendor && vendorGroups.find((group) => group.vendorName === selectedVendor)?.vendorEmail && !isMobile && (
                <span className="flex items-center gap-1 truncate text-muted-foreground"><Mail className="h-3 w-3" />{vendorGroups.find((group) => group.vendorName === selectedVendor)?.vendorEmail}</span>
              )}
              <span className="ml-auto text-muted-foreground">Newest first</span>
            </div>
            <div className="divide-y divide-border">
              {shownPOs.map((po) => {
                const links = linkedOrders[normalizePONumber(po.purchaseOrderNumber)] || [];
                const isOpen = openPOs.has(po.purchaseOrderId);
                const localProgress = collectionProgress[po.purchaseOrderId];
                const pending = po.lines.reduce((s, l) => s + l.outstanding, 0);
                return (
                  <div key={po.purchaseOrderId}>
                    <button
                      className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2.5 text-left transition-colors hover:bg-muted/40"
                      aria-expanded={isOpen}
                      onClick={() => toggle(openPOs, po.purchaseOrderId, setOpenPOs)}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                        <span className="font-mono text-sm font-semibold">{po.purchaseOrderNumber}</span>
                        {!selectedVendor && <span className="truncate text-xs text-muted-foreground">{po.vendorName}</span>}
                        {po.date && <span className="shrink-0 text-xs text-muted-foreground">{format(new Date(po.date), "dd MMM yyyy")}</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {localProgress?.isUrgent && po.progress !== "complete" && <Badge variant="destructive">Urgent</Badge>}
                        {progressBadge(po.progress)}
                        {po.progress !== "complete" && <span className="text-xs tabular-nums text-muted-foreground">{pending} units · {money(po.outstandingValue)}</span>}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="space-y-3 bg-muted/20 px-3 pb-3 pt-1">
                        {po.progress === "complete" && (
                          <p className="text-xs text-muted-foreground">
                            {po.matchedBill ? `Completed by supplier invoice ${po.matchedBill}.` : "Completed — the supplier invoice for this purchase order has been captured."}
                          </p>
                        )}
                        {links.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-muted-foreground">Linked orders:</span>
                            {links.map((l) => (
                              <Badge key={l.orderId} variant="secondary" className="cursor-pointer hover:bg-primary/20" onClick={() => openOrder(l)}>
                                {l.orderNumber} · {l.companyName}
                              </Badge>
                            ))}
                          </div>
                        )}

                        {isMobile ? (
                          <div className="space-y-2">
                            {po.lines.map((line, idx) => (
                              <div key={`${po.purchaseOrderId}-${idx}`} className="space-y-1 rounded-md border bg-background p-2">
                                <p className="text-sm font-medium">{getPurchaseOrderLineDisplayName(line)}</p>
                                {getPurchaseOrderLineSecondaryName(line) && <p className="text-xs text-muted-foreground">{getPurchaseOrderLineSecondaryName(line)}</p>}
                                <p className="font-mono text-xs text-muted-foreground">{line.sku || "-"}</p>
                                <div className="grid grid-cols-3 gap-1 text-xs">
                                  <div><span className="block text-muted-foreground">Ordered</span>{line.quantity}</div>
                                  <div><span className="block text-muted-foreground">Invoiced</span>{line.quantityBilled}</div>
                                  <div><span className="block text-muted-foreground">Received</span>{line.quantityReceived}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>SKU</TableHead>
                                <TableHead>Item</TableHead>
                                <TableHead className="text-right">Ordered</TableHead>
                                <TableHead className="text-right">Invoiced</TableHead>
                                <TableHead className="text-right">Received</TableHead>
                                <TableHead className="text-right">Value</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {po.lines.map((line, idx) => (
                                <TableRow key={`${po.purchaseOrderId}-${idx}`}>
                                  <TableCell className="font-mono text-xs">{line.sku || "-"}</TableCell>
                                  <TableCell className="max-w-[320px] truncate">{getPurchaseOrderLineDisplayName(line)}</TableCell>
                                  <TableCell className="text-right">{line.quantity}</TableCell>
                                  <TableCell className="text-right">{line.quantityBilled}</TableCell>
                                  <TableCell className="text-right">{line.quantityReceived}</TableCell>
                                  <TableCell className="text-right text-muted-foreground">{money(line.quantity * line.rate)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {shownPOs.length < visiblePOs.length && (
              <div className="border-t border-border p-2 text-center">
                <Button type="button" size="sm" variant="ghost" onClick={() => setCompleteLimit((limit) => limit + 80)}>
                  Show more completed ({visiblePOs.length - shownPOs.length} hidden)
                </Button>
              </div>
            )}
          </section>
        </div>
      )}

      {selectedOrder && (
        <OrderDetailsDialog
          open={detailsDialogOpen}
          onOpenChange={setDetailsDialogOpen}
          order={selectedOrder}
          isAdmin={true}
          onSave={() => fetchData()}
        />
      )}
    </div>
  );
}
