import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export default function DirectoryHeader({ title, description, actions, toolbar, stats = [] }: {
  title: string; description?: string; icon?: LucideIcon; actions?: ReactNode; toolbar?: ReactNode;
  stats?: { label: string; value: number; icon?: LucideIcon }[];
}) {
  return <header className="space-y-3 border-b border-border pb-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><div className="flex items-center gap-2"><h1 className="font-display text-xl font-bold tracking-tight">{title}</h1>{stats.map(stat => <span key={stat.label} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">{stat.value} {stat.label}</span>)}</div>{description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2 [&_button]:h-8 [&_button]:text-xs">{actions}</div>}
    </div>
    {toolbar && <div className="flex min-w-0 flex-wrap items-center gap-2 [&_input]:h-9 [&_button]:text-xs">{toolbar}</div>}
  </header>;
}
