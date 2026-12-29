import { useState } from "react";
import { cn } from "@/lib/utils";
import type { buildOrderActivity } from "@/lib/statsOverview";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
type Activity = ReturnType<typeof buildOrderActivity>;
const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export default function OrderActivityHeatmap({ activity }: { activity: Activity }) {
  const [selected, setSelected] = useState<{ day: number; hour: number } | null>(null);
  const cell = selected ? activity.cells.find(c => c.day === selected.day && c.hour === selected.hour) : null;
  const color = (count: number) => count === 0 ? "bg-muted/40" : count / activity.max < 0.25 ? "bg-primary/20" : count / activity.max < 0.5 ? "bg-primary/40" : count / activity.max < 0.75 ? "bg-primary/60" : "bg-primary/90";
  return <section aria-label="Order activity heatmap" className="min-w-0 rounded-md border border-border bg-card p-4">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-sm font-semibold">Order activity heatmap</h2><p className="mt-1 text-[11px] text-muted-foreground">Last 90 days · order creation · South African time</p></div><span className="text-xs font-semibold tabular-nums">{activity.total.toLocaleString()} orders</span></div>
    <div className="mt-4 grid items-center gap-0.5" style={{ gridTemplateColumns: "28px repeat(24, minmax(0, 1fr))" }}>
      <span />{HOURS.map(hour => <span key={`label-${hour}`} className="text-center text-[8px] text-muted-foreground">{hour % 3 === 0 ? String(hour).padStart(2, "0") : ""}</span>)}
      {DAYS.map((day, index) => <div key={day} className="contents"><span className="text-[10px] text-muted-foreground">{day}</span>{HOURS.map(hour => {
        const count = activity.cells[index * 24 + hour].count;
        const label = `${day} ${hourLabel(hour)} — ${count} order${count === 1 ? "" : "s"}`;
        return <button key={hour} type="button" aria-label={label} aria-pressed={selected?.day === index && selected?.hour === hour} title={label} onClick={() => setSelected({ day: index, hour })} className={cn("h-5 min-w-0 rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", color(count), selected?.day === index && selected?.hour === hour && "ring-1 ring-foreground")} />;
      })}</div>)}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground"><span>Less <span className="mx-1 inline-flex gap-0.5">{["bg-muted/40", "bg-primary/20", "bg-primary/40", "bg-primary/60", "bg-primary/90"].map(tone => <span key={tone} className={cn("h-2.5 w-2.5 rounded-sm", tone)} />)}</span> More</span><span>{activity.peak ? `Busiest time slot: ${DAYS[activity.peak.day]} ${hourLabel(activity.peak.hour)} · ${activity.peak.count} orders` : "No orders created in the last 90 days."}</span></div>
    <p role="status" className="mt-2 text-[11px] text-muted-foreground">{cell ? `${DAYS[cell.day]} ${hourLabel(cell.hour)}–${hourLabel((cell.hour + 1) % 24)}: ${cell.count} orders across the last 90 days.` : "Select a cell to see its exact count. This shows incoming order activity, not staff performance."}</p>
  </section>;
}
