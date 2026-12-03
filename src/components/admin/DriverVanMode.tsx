import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, ChevronLeft, ChevronRight, FileText, MapPin, Phone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { lineRemaining, type DispatchDocument } from "@/lib/dispatchDocuments";
import type { PartyStop } from "@/lib/routeStops";

const db = supabase as any;
export type VanStop = { doc: DispatchDocument; addr: string; phone: string | null };
const gmaps = (a: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(a)}&travelmode=driving`;
const waze = (a: string) => `https://waze.com/ul?q=${encodeURIComponent(a)}&navigate=yes`;

export default function DriverVanMode({ parties, onClose, onSaved, onOpenDoc }: {
  parties: PartyStop<VanStop>[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  onOpenDoc: (doc: DispatchDocument) => void;
}) {
  const [i, setI] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const attempts = useRef(new Map<string, { revision: number; requestId: string }>());
  const party = parties[i];
  const allDone = parties.every((x) => done.has(x.key));

  const complete = async () => {
    if (!party) return;
    const notOnRoute = party.docs.find((x) => x.doc.status !== "on-route");
    if (notOnRoute) {
      setErr(`Open ${notOnRoute.doc.reference} and mark it On route before completing this stop.`);
      return;
    }
    if (!window.confirm(`Finish ${party.name} using confirmed quantities only? Full documents move to History, partial documents move to the partial lane, and untouched documents return to Ready to plan.`)) return;

    setBusy(true); setErr("");
    try {
      const statuses: string[] = [];
      for (const stop of party.docs) {
        const doc = stop.doc;
        const previous = attempts.current.get(doc.id);
        const attempt = previous || { revision: doc.revision, requestId: crypto.randomUUID() };
        attempts.current.set(doc.id, attempt);
        const { data, error } = await db.rpc("finish_dispatch_route_stop", {
          p_id: doc.id,
          p_revision: attempt.revision,
          p_request_id: attempt.requestId,
          p_quantities: {},
          p_notes: "Route completed in Van mode",
        });
        if (error) throw error;
        statuses.push(String(data?.status || "pending"));
      }
      const completed = statuses.filter((status) => status === "completed").length;
      const partial = statuses.filter((status) => status === "in-progress").length;
      const returned = statuses.length - completed - partial;
      const summary = [
        completed ? `${completed} completed` : "",
        partial ? `${partial} partial` : "",
        returned ? `${returned} returned to planning` : "",
      ].filter(Boolean).join(" · ");
      const nextDone = new Set(done).add(party.key);
      setDone(nextDone);
      setOutcomes((current) => ({ ...current, [party.key]: summary }));
      await onSaved();
      const next = parties.findIndex((x, k) => k > i && !nextDone.has(x.key));
      if (next >= 0) setI(next);
    } catch (e: any) {
      setErr(`${e?.message || "Could not complete this stop"}. Your retry will reuse the same confirmation for each document.`);
      await onSaved();
    } finally { setBusy(false); }
  };

  return createPortal(<div className="fixed inset-0 z-[120] flex flex-col bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
    <div className="flex items-center justify-between">
      <p className="text-sm font-bold text-logo-cyan">Van mode · Stop {i + 1} of {parties.length}</p>
      <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close van mode"><X className="h-6 w-6" /></Button>
    </div>
    <div className="mt-2 flex gap-1">{parties.map((x, k) => <span key={x.key} className={"h-1.5 flex-1 rounded-full " + (done.has(x.key) ? "bg-success" : k === i ? "bg-logo-cyan" : "bg-muted")} />)}</div>
    {allDone ? <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <CheckCircle2 className="h-20 w-20 text-success" /><p className="text-2xl font-bold">All client and supplier stops checked</p>
      <Button size="lg" className="h-14 w-full max-w-sm text-lg" onClick={onClose}>Finish run</Button>
    </div> : party && <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-6">
      <div>
        <div className="flex gap-2">
          {!!party.collections && <span className="rounded-full bg-logo-violet/15 px-3 py-1 text-xs font-bold uppercase text-logo-violet">{party.collections} collections</span>}
          {!!party.deliveries && <span className="rounded-full bg-logo-magenta/15 px-3 py-1 text-xs font-bold uppercase text-logo-magenta">{party.deliveries} deliveries</span>}
        </div>
        <h1 className="mt-3 text-3xl font-bold leading-tight">{party.name}</h1>
        <p className="mt-3 text-lg">{party.addr}</p>
        <p className="mt-2 text-sm text-muted-foreground">{party.docs.length} document{party.docs.length === 1 ? "" : "s"} · {party.docs.reduce((n, x) => n + x.doc.lines.reduce((sum, l) => sum + lineRemaining(x.doc, l), 0), 0)} units remaining</p>
        {done.has(party.key) && <p className="mt-2 font-bold text-success">✓ {outcomes[party.key]}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild size="lg" variant="outline" className="h-16 text-base" disabled={!party.docs[0]?.phone}>
          {party.docs[0]?.phone ? <a href={`tel:${party.docs[0].phone!.replace(/\s+/g, "")}`}><Phone className="mr-2 h-5 w-5" />Call</a> : <span className="opacity-50"><Phone className="mr-2 h-5 w-5" />No number</span>}
        </Button>
        <Button asChild size="lg" variant="outline" className="h-16 text-base"><a href={waze(party.addr)} target="_blank" rel="noreferrer">Waze</a></Button>
        <Button asChild size="lg" variant="outline" className="col-span-2 h-16 text-base"><a href={gmaps(party.addr)} target="_blank" rel="noreferrer"><MapPin className="mr-2 h-5 w-5" />Navigate with Google Maps</a></Button>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Documents at this stop</p>
        {party.docs.map(({ doc }) => <button key={doc.id} type="button" onClick={() => onOpenDoc(doc)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left hover:bg-accent">
          <FileText className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1"><strong>{doc.reference}</strong><span className="block text-xs capitalize text-muted-foreground">{doc.kind} · {doc.status.replace("-", " ")} · {doc.lines.reduce((n, l) => n + lineRemaining(doc, l), 0)} units remaining</span></span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </button>)}
      </div>
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      <div className="mt-auto space-y-3">
        <Button size="lg" className="h-20 w-full text-xl" disabled={busy || done.has(party.key)} onClick={() => void complete()}><CheckCircle2 className="mr-2 h-7 w-7" />{busy ? "Saving…" : "Route complete"}</Button>
        <div className="grid grid-cols-2 gap-3">
          <Button size="lg" variant="ghost" className="h-12" disabled={i === 0} onClick={() => { setI(i - 1); setErr(""); }}><ChevronLeft className="mr-1 h-5 w-5" />Previous</Button>
          <Button size="lg" variant="ghost" className="h-12" disabled={i >= parties.length - 1} onClick={() => { setI(i + 1); setErr(""); }}>Skip<ChevronRight className="ml-1 h-5 w-5" /></Button>
        </div>
      </div>
    </div>}
  </div>, document.body);
}
