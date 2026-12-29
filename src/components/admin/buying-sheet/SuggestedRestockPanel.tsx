import { useState } from "react";
import { ChevronDown, FileDown, PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RESTOCK_WINDOW_MONTHS } from "@/lib/buyingSheet";
import { downloadRestockPdf, restockDate, restockQty, restockReason } from "@/lib/restockPdf";
import type { SuggestedRestockRow } from "./types";

const PREVIEW = 6;
const shortDate = (value: string) => new Date(value).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });

/** Regularly bought products with no open order right now, shown first on the Buying Sheet. */
export default function SuggestedRestockPanel({ rows, asOf, error }: { rows: SuggestedRestockRow[]; asOf?: Date | null; error?: string | null }) {
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  if (!rows.length && !error) return null;
  const shown = showAll ? rows : rows.slice(0, PREVIEW);
  const toggle = (key: string) => setOpen(current => { const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  return (
    <section aria-label="Suggested restock" className="overflow-hidden rounded-xl border border-primary/35 bg-card shadow-sm">
      <header className="flex items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary"><PackagePlus className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-sm font-bold">Suggested restock</h2>
            <span className="rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-primary-foreground">{rows.length}</span>
          </div>
          <p className="truncate text-[11px] text-muted-foreground" title="Ranked by distinct customer orders in the last three months. Products ordered in at least two of the three monthly periods, with no open customer order.">
            Most frequently ordered first · last {RESTOCK_WINDOW_MONTHS} months · no open customer order{asOf ? ` · calculated ${asOf.toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}
          </p>
        </div>
        {rows.length > 0 && (
          <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => downloadRestockPdf(rows, asOf ?? new Date())}>
            <FileDown className="h-3.5 w-3.5" /><span className="hidden sm:inline">Download PDF</span><span className="sm:hidden">PDF</span>
          </Button>
        )}
      </header>

      {error && <p role="alert" className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive">{error}</p>}

      {rows.length > 0 && (
        <div className="hidden grid-cols-[minmax(0,1fr)_92px_86px_72px_96px_20px] gap-3 border-b border-border bg-muted/35 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
          <span>Product</span><span>Periods</span><span className="text-right">Avg / month</span><span className="text-right">Orders</span><span className="text-right">Last ordered</span><span />
        </div>
      )}

      <ul className="divide-y divide-border">
        {shown.map((row, index) => {
          const expanded = open.has(row.rowKey);
          return (
            <li key={row.rowKey}>
              <button type="button" aria-expanded={expanded} aria-label={`Why ${row.itemName} is suggested`} onClick={() => toggle(row.rowKey)} className="grid w-full grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-x-3 gap-y-1 px-3 py-2 text-left transition-colors hover:bg-muted/30 sm:px-4 md:grid-cols-[minmax(0,1fr)_92px_86px_72px_96px_20px]">
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-medium" title={row.itemName}><span className="w-4 shrink-0 text-[10px] font-bold tabular-nums text-muted-foreground">{index + 1}</span><span className="truncate">{row.itemName}</span></span>
                  <span className="block truncate font-mono text-[10px] text-muted-foreground">{row.sku}</span>
                </span>
                <span className="order-4 col-span-3 flex items-center gap-1 md:order-none md:col-span-1">
                  {row.periods.slice().reverse().map(period => <span key={period.from} className={cn("h-1.5 w-5 rounded-full", period.orders > 0 ? "bg-primary" : "bg-muted")} />)}
                  <span className="ml-1 text-[10px] text-muted-foreground md:hidden"><strong className="font-bold text-primary">{row.totalOrders} order{row.totalOrders === 1 ? "" : "s"}</strong> · last {restockDate(row.lastOrderedDate)}</span>
                </span>
                <span className="text-right"><span className="font-display text-sm font-semibold tabular-nums">{restockQty(row.avgMonthlyQty)}</span><span className="ml-1 text-[10px] text-muted-foreground md:hidden">/mo</span></span>
                <span className="hidden text-right text-base font-bold tabular-nums text-primary md:block">{row.totalOrders}</span>
                <span className="hidden text-right text-xs tabular-nums text-muted-foreground md:block">{restockDate(row.lastOrderedDate)}</span>
                <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", expanded && "rotate-180")} />
              </button>

              {expanded && (
                <div data-testid="restock-breakdown" className="space-y-3 border-t border-border bg-muted/20 px-3 py-3 sm:px-4">
                  <p className="text-xs text-foreground">{restockReason(row)}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {row.periods.slice().reverse().map(period => (
                      <div key={period.from} className={cn("rounded-md border px-2.5 py-2", period.orders > 0 ? "border-primary/40 bg-primary/5" : "border-border bg-card")}>
                        <p className="text-[10px] font-medium text-muted-foreground">{shortDate(period.from)} – {shortDate(period.to)}</p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums">{period.orders} order{period.orders === 1 ? "" : "s"}</p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">{restockQty(period.quantity)} units</p>
                      </div>
                    ))}
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-md border border-border bg-card">
                    <div className="sticky top-0 grid grid-cols-[minmax(0,1fr)_110px_60px] gap-3 border-b border-border bg-muted px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <span>Customer order</span><span>Order date</span><span className="text-right">Units</span>
                    </div>
                    {row.orders.map(order => (
                      <div key={order.orderId} className="grid grid-cols-[minmax(0,1fr)_110px_60px] gap-3 border-b border-border px-3 py-1.5 text-xs last:border-b-0">
                        <span className="truncate font-medium">{order.orderNumber || "No order number"}</span>
                        <span className="tabular-nums text-muted-foreground">{restockDate(order.date)}</span>
                        <span className="text-right tabular-nums">{restockQty(order.quantity)}</span>
                      </div>
                    ))}
                    <div className="grid grid-cols-[minmax(0,1fr)_110px_60px] gap-3 border-t border-border bg-muted/40 px-3 py-1.5 text-xs font-bold">
                      <span>{row.totalOrders} order{row.totalOrders === 1 ? "" : "s"}</span><span /><span className="text-right tabular-nums">{restockQty(row.totalQuantity)}</span>
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {rows.length > PREVIEW && (
        <div className="border-t border-border px-2 py-1.5">
          <Button variant="ghost" size="sm" className="h-8 w-full text-xs" onClick={() => setShowAll(value => !value)}>
            {showAll ? "Show fewer" : `Show all ${rows.length} suggestions`}<ChevronDown className={cn("ml-1 h-3.5 w-3.5 transition-transform", showAll && "rotate-180")} />
          </Button>
        </div>
      )}
    </section>
  );
}
