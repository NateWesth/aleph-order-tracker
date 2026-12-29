import { useEffect, useState } from "react";
import { EyeOff, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PAGE_OPTIONS, canHideAnother } from "@/lib/pageAccess";

/** Admin picker: which pages a user can see. Everything is visible until switched off. */
export const PageAccessButton = ({ userId, userName }: { userId: string; userName?: string }) => {
  const { toast } = useToast();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data, error } = await (supabase as any).from("user_hidden_pages").select("page").eq("user_id", userId);
    if (error) { setLoadError(error.message); return; }
    setLoadError("");
    setHidden(new Set(((data as { page: string }[]) || []).map((row) => row.page)));
  };
  useEffect(() => { void load(); }, [userId]);

  const known = PAGE_OPTIONS.filter((page) => hidden.has(page.id)).length;

  const toggle = async (page: string, visible: boolean) => {
    if (!visible && !canHideAnother(known)) {
      toast({ title: "At least one page must stay visible", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    const table = (supabase as any).from("user_hidden_pages");
    const { error } = visible
      ? await table.delete().eq("user_id", userId).eq("page", page)
      : await table.upsert({ user_id: userId, page, created_by: user?.id ?? null }, { onConflict: "user_id,page", ignoreDuplicates: true });
    setBusy(false);
    if (error) { toast({ title: "Could not save", description: error.message, variant: "destructive" }); return; }
    await load();
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="sm:col-span-2" aria-label={`Page access for ${userName || "user"}`}>
          {known ? <EyeOff className="mr-1 h-4 w-4" /> : <LayoutGrid className="mr-1 h-4 w-4" />}
          {loadError ? "Pages: could not load" : known ? `Pages: ${known} hidden` : "Pages: all visible"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 max-h-96 overflow-y-auto">
        <p className="mb-1 text-sm font-medium">Which pages can they see?</p>
        <p className="mb-2 text-xs text-muted-foreground">Switch a page off to hide it. Changes apply the next time they open the app.</p>
        {loadError && <p role="alert" className="mb-2 text-xs text-destructive">Could not load: {loadError}</p>}
        <div className="space-y-1">
          {PAGE_OPTIONS.map((page) => (
            <label key={page.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-1 py-1 text-sm hover:bg-muted/50">
              <span className={hidden.has(page.id) ? "text-muted-foreground line-through" : ""}>{page.label}</span>
              <Switch checked={!hidden.has(page.id)} disabled={busy || !!loadError} onCheckedChange={(value) => toggle(page.id, value)} aria-label={`${page.label} visible`} />
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
