import { useState } from "react";
import { ChevronDown, PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SuggestedRestockRow } from "./types";

const PREVIEW = 6;

/** Regularly bought products with no open order right now, shown first on the Buying Sheet. */
export default function SuggestedRestockPanel({ rows }: { rows: SuggestedRestockRow[] }) {
  const [showAll, setShowAll] = useState(false);
  if (!rows.length) return null;
  const shown = showAll ? rows : rows.slice(0, PREVIEW);
  return (
    <section aria-label="Suggested restock" className="overflow-hidden rounded-xl border border-primary/35 bg-card shadow-sm">
      <header className="flex items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary"><PackagePlus className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-sm font-bold">Suggested restock</h2>
            <span className="rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-primary-foreground">{rows.length}</span>
          </div>
          <p className="truncate text-[11px] text-muted-foreground" title="Ranked by distinct customer orders in the last three months. Regular products bought in at least two months, with no open order.">Most frequently ordered first · last 3 months · no open customer order</p>
        </div>
      </header>

      <div className="hidden grid-cols-[minmax(0,1fr)_92px_86px_72px_96px] gap-3 border-b border-border bg-muted/35 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
        <span>Product</span><span>Months</span><span className="text-right">Avg / month</span><span className="text-right">Orders</span><span className="text-right">Last bought</span>
      </div>

      <ul className="divide-y divide-border">
        {shown.map((row, index) => (
          <li key={row.rowKey} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2 transition-colors hover:bg-muted/30 sm:px-4 md:grid-cols-[minmax(0,1fr)_92px_86px_72px_96px]">
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-sm font-medium" title={row.itemName}><span className="w-4 shrink-0 text-[10px] font-bold tabular-nums text-muted-foreground">{index + 1}</span><span className="truncate">{row.itemName}</span></span>
              <span className="block truncate font-mono text-[10px] text-muted-foreground">{row.sku}</span>
            </span>
            <span className="order-3 col-span-2 flex items-center gap-1 md:order-none md:col-span-1" aria-label={`Bought in ${row.monthsAppeared} of 3 months`}>
              {[0, 1, 2].map(index => <span key={index} className={cn("h-1.5 w-5 rounded-full", index < row.monthsAppeared ? "bg-primary" : "bg-muted")} />)}
              <span className="ml-1 text-[10px] text-muted-foreground md:hidden"><strong className="font-bold text-primary">{row.totalOrders} order{row.totalOrders === 1 ? "" : "s"}</strong>{row.lastOrderedDate && ` · last ${new Date(row.lastOrderedDate).toLocaleDateString()}`}</span>
            </span>
            <span className="text-right"><span className="font-display text-sm font-semibold tabular-nums">{row.avgMonthlyQty}</span><span className="ml-1 text-[10px] text-muted-foreground md:hidden">/mo</span></span>
            <span className="hidden text-right text-base font-bold tabular-nums text-primary md:block">{row.totalOrders}</span>
            <span className="hidden text-right text-xs tabular-nums text-muted-foreground md:block">{row.lastOrderedDate ? new Date(row.lastOrderedDate).toLocaleDateString() : "—"}</span>
          </li>
        ))}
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
