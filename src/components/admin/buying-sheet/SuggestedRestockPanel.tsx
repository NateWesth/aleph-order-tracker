import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SuggestedRestockRow } from "./types";

const PREVIEW = 8;

/** Regularly bought products with no open order right now, shown first on the Buying Sheet. */
export default function SuggestedRestockPanel({ rows }: { rows: SuggestedRestockRow[] }) {
  const [showAll, setShowAll] = useState(false);
  if (!rows.length) return null;
  const shown = showAll ? rows : rows.slice(0, PREVIEW);
  return (
    <section aria-label="Suggested restock" className="overflow-hidden rounded-xl border-2 border-primary/40 bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-primary/20 bg-primary/10 px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><TrendingUp className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-bold leading-tight">Suggested restock</h2>
          <p className="text-xs text-muted-foreground">Bought in at least 2 of the last 3 months and not on any open order.</p>
        </div>
        <span className="font-display text-2xl font-bold tabular-nums text-primary">{rows.length}</span>
      </div>
      <ul className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
        {shown.map(row => (
          <li key={row.rowKey} className="flex items-center gap-3 bg-card px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold" title={row.itemName}>{row.itemName}</span>
              <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">{row.sku}</span>
              <span className="mt-1 block text-[11px] text-muted-foreground">
                {row.monthsAppeared}/3 months · {row.totalOrders} order{row.totalOrders === 1 ? "" : "s"}{row.lastOrderedDate && ` · last ${new Date(row.lastOrderedDate).toLocaleDateString()}`}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-display text-xl font-bold leading-none tabular-nums text-primary">{row.avgMonthlyQty}</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase text-muted-foreground">per month</span>
            </span>
          </li>
        ))}
      </ul>
      {rows.length > PREVIEW && (
        <div className="border-t border-border p-2 text-center">
          <Button variant="ghost" size="sm" onClick={() => setShowAll(value => !value)}>{showAll ? "Show fewer" : `Show all ${rows.length} suggestions`}</Button>
        </div>
      )}
    </section>
  );
}
