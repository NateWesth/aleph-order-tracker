import { useEffect, useState } from "react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { formatRequiredBy, requiredByInfo, todayDateOnly } from "@/lib/requiredBy";

interface RequiredByEditorProps {
  orderId: string;
  value: string | null | undefined;
  /** Settled orders (completed/delivered) are read-only. */
  disabled?: boolean;
  onSaved?: (value: string | null) => void;
}

const toneFor = (state: ReturnType<typeof requiredByInfo>["state"]) =>
  state === "overdue" ? "text-destructive"
  : state === "today" || state === "soon" ? "text-amber-600 dark:text-amber-400"
  : "text-foreground";

export default function RequiredByEditor({ orderId, value, disabled, onSaved }: RequiredByEditorProps) {
  const { toast } = useToast();
  const [current, setCurrent] = useState<string | null>(value ?? null);
  const [draft, setDraft] = useState(value ?? "");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCurrent(value ?? null);
    if (!editing) setDraft(value ?? "");
  }, [value, editing]);

  const save = async (next: string | null) => {
    if ((next ?? null) === (current ?? null)) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from("orders")
        .update({ required_by: next, updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .select("required_by")
        .maybeSingle();
      if (error) throw error;
      // maybeSingle returns null when a policy or guard blocked the write without an error.
      if (!data) throw new Error("The change was not saved. You may not have permission to edit this order.");
      setCurrent(data.required_by ?? null);
      setEditing(false);
      toast({ title: next ? "Required-by date saved" : "Required-by date cleared" });
      onSaved?.(data.required_by ?? null);
    } catch (err: any) {
      toast({ title: "Could not save date", description: err?.message || "Try again", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const info = requiredByInfo(current);

  if (editing) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Input
          type="date"
          value={draft}
          min={todayDateOnly()}
          onChange={(e) => setDraft(e.target.value)}
          className="h-8 w-[10.5rem] text-sm"
          autoFocus
        />
        <Button size="sm" className="h-8 px-2" disabled={saving || !draft} onClick={() => void save(draft)} aria-label="Save date">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        </Button>
        {current && (
          <Button size="sm" variant="outline" className="h-8 px-2 text-xs" disabled={saving} onClick={() => void save(null)}>
            Clear
          </Button>
        )}
        <Button size="sm" variant="ghost" className="h-8 px-2" disabled={saving} onClick={() => { setDraft(current ?? ""); setEditing(false); }} aria-label="Cancel">
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {current ? (
        <span className={`text-sm font-medium ${toneFor(info.state)}`}>
          {formatRequiredBy(current)} <span className="text-xs font-normal opacity-80">· {info.label}</span>
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">Not set</span>
      )}
      {!disabled && (
        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setEditing(true)} aria-label="Edit required-by date">
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
