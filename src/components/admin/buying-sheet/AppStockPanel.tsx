import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useLiveData } from '@/hooks/useLiveData';
import { readAllRows } from '@/lib/readAllRows';
import { appStockMap, appStockQuantity, type AppStockBalance } from '@/lib/appStock';
import { isMiscellaneousItem } from '@/lib/itemDisplay';
import { isOpenBuyingOrder } from '@/lib/buyingSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Save, Search, ChevronLeft, ChevronRight } from 'lucide-react';

type Movement = { id: string; action: string; delta: number; balance_after: number; reason: string; created_at: string; created_by: string };
type Choice = { id: string; sku: string; name: string; order: string; remaining: number };
type Props = { balances: AppStockBalance[]; onChanged: () => Promise<void> };

export default function AppStockPanel({ balances, onChanged }: Props) {
  const [catalog, setCatalog] = useState<Record<string, string>>({});
  const [choices, setChoices] = useState<Choice[]>([]);
  const [sku, setSku] = useState('');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('count');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [orderItem, setOrderItem] = useState('none');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [history, setHistory] = useState<Movement[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const request = useRef<{ id: string; fingerprint: string } | null>(null);
  const busy = useRef(false);
  const historyRead = useRef(0);
  const catalogRead = useRef(0);
  const stock = appStockMap(balances);
  const balance = stock[sku];
  const loadCatalog = useCallback(async () => {
    const read = ++catalogRead.current;
    try {
      const [items, lines, orders, profiles] = await Promise.all([
        readAllRows((from, to) => supabase.from('items').select('id,code,name').order('id').range(from, to)),
        readAllRows((from, to) => supabase.from('order_items').select('id,code,name,quantity,qty_received,qty_invoiced,qty_completed,order_id,progress_stage').order('id').range(from, to)),
        readAllRows((from, to) => supabase.from('orders').select('id,order_number,status,completed_date').order('id').range(from, to)),
        readAllRows((from, to) => supabase.from('profiles').select('id,full_name').order('id').range(from, to)),
      ]);
      if (read !== catalogRead.current) return;
      const products: Record<string, string> = {};
      for (const item of [...items, ...lines]) {
        const code = item.code?.trim().toUpperCase();
        if (code && !isMiscellaneousItem(code) && !isMiscellaneousItem(item.name)) products[code] = item.name;
      }
      const orderMap = new Map(orders.filter(isOpenBuyingOrder).map(order => [order.id, order.order_number]));
      setChoices(lines.flatMap(line => {
        const code = line.code?.trim().toUpperCase();
        const order = orderMap.get(line.order_id);
        const remaining = line.quantity - Math.max(line.qty_received || 0, line.qty_invoiced || 0, line.qty_completed || 0);
        return code && order && remaining > 0 && line.progress_stage !== 'completed' ? [{ id: line.id, sku: code, name: line.name, order, remaining }] : [];
      }));
      setCatalog(products);
      setNames(Object.fromEntries(profiles.map(profile => [profile.id, profile.full_name || 'Staff'])));
    } catch (err) { if (read === catalogRead.current) setError(err instanceof Error ? err.message : 'Could not load stock items'); }
  }, []);
  const loadHistory = useCallback(async () => {
    const read = ++historyRead.current;
    if (!sku) { setHistory([]); return; }
    const result = await supabase.from('app_stock_movements').select('id,action,delta,balance_after,reason,created_at,created_by').eq('sku', sku).order('created_at', { ascending: false }).order('id').range(page * 50, page * 50 + 50);
    if (read !== historyRead.current) return;
    if (result.error) { setHistoryError(result.error.message); return; }
    setHistoryError(null);
    setHistory((result.data || []).slice(0, 50));
    setHasMore((result.data?.length || 0) > 50);
  }, [sku, page]);
  useEffect(() => { void loadCatalog(); return () => { catalogRead.current++; }; }, [loadCatalog]);
  useEffect(() => { void loadHistory(); return () => { historyRead.current++; }; }, [loadHistory]);
  useLiveData(['app_stock_movements', 'order_items', 'orders'], async () => { await Promise.all([loadCatalog(), loadHistory()]); });
  const allProducts = { ...catalog, ...Object.fromEntries(balances.map(b => [b.sku, b.item_name])) };
  const filtered = Object.entries(allProducts).filter(([code, name]) => `${code} ${name}`.toLowerCase().includes(search.toLowerCase())).sort(([a], [b]) => a.localeCompare(b));
  const save = async () => {
    if (busy.current || !sku) return;
    setError(null); setSuccess(null);
    const amount = Number(quantity);
    if (!quantity.trim() || !Number.isFinite(amount) || amount < 0 || (action !== 'count' && amount <= 0) || !reason.trim() || (action === 'allocate' && orderItem === 'none')) { setError('Enter a valid quantity, reason and any required order item.'); return; }
    const command = { p_sku: sku, p_item_name: allProducts[sku], p_action: action, p_quantity: amount, p_reason: reason.trim(), p_revision: balance?.revision ?? 0, p_order_item_id: action === 'allocate' ? orderItem : undefined };
    const fingerprint = JSON.stringify(command);
    if (request.current?.fingerprint !== fingerprint) request.current = { id: crypto.randomUUID(), fingerprint };
    const pending = request.current;
    if (!pending) return;
    busy.current = true; setSaving(true);
    try {
      const result = await supabase.rpc('record_app_stock', { ...command, p_request_id: pending.id });
      if (result.error) throw new Error(result.error.message);
      const saved = result.data as unknown as AppStockBalance;
      if (!saved?.initialized || saved.sku !== sku) throw new Error('Stock save was not confirmed');
      request.current = null;
      setQuantity(''); setReason(''); setSuccess(`Saved · ${saved.available} available`);
      await onChanged(); await loadHistory(); await loadCatalog();
    } catch (err) { setError(err instanceof Error ? err.message : 'Stock could not be saved'); await onChanged(); }
    finally { busy.current = false; setSaving(false); }
  };
  return <div className="min-w-0 space-y-4">
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {success && <p role="status" className="text-sm text-primary">{success}</p>}
    <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search app stock" className="pl-9" placeholder="Search stock by SKU or item" value={search} onChange={e => setSearch(e.target.value)} /></div>
    <div className="max-h-52 overflow-auto border border-border rounded-md"><Table><TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Available (unallocated)</TableHead></TableRow></TableHeader><TableBody>
      {filtered.slice(0, 100).map(([code, name]) => <TableRow key={code}><TableCell><Button disabled={saving} variant={sku === code ? 'secondary' : 'ghost'} className="h-auto max-w-full justify-start whitespace-normal text-left" onClick={() => { setSku(code); setPage(0); setAction('count'); setQuantity(''); setReason(''); setOrderItem('none'); setSuccess(null); setError(null); setHistory([]); }}>{code} · {name}</Button></TableCell><TableCell className="text-right">{appStockQuantity(stock[code]) ?? 'Not counted'}</TableCell></TableRow>)}
    </TableBody></Table></div>
    <p className="text-xs text-muted-foreground">{Math.min(100, filtered.length)} of {filtered.length} items</p>
    {sku && <><h3 className="text-sm font-semibold break-words">{sku} · {allProducts[sku]}</h3>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); void save(); }}>
        <div className="space-y-1"><Label>Movement</Label><Select disabled={saving} value={action} onValueChange={setAction}><SelectTrigger aria-label="Stock movement"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="count">{balance?.initialized ? 'Stock count / correction' : 'Opening count'}</SelectItem><SelectItem disabled={!balance?.initialized} value="receipt">Stock received</SelectItem><SelectItem disabled={!balance?.initialized} value="use">Stock used / removed</SelectItem><SelectItem disabled={!balance?.initialized} value="allocate">Allocate to customer order</SelectItem></SelectContent></Select></div>
        <div className="space-y-1"><Label htmlFor="stock-quantity">{action === 'count' ? 'Unallocated stock count' : 'Quantity'}</Label><Input id="stock-quantity" disabled={saving} type="number" min="0" step={action === 'allocate' ? '1' : 'any'} required value={quantity} onChange={e => setQuantity(e.target.value)} /></div>
        {action === 'allocate' && <div className="space-y-1 sm:col-span-2"><Label>Customer order item</Label><Select disabled={saving} value={orderItem} onValueChange={setOrderItem}><SelectTrigger aria-label="Customer order item"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Choose an order item</SelectItem>{choices.filter(c => c.sku === sku).map(c => <SelectItem key={c.id} value={c.id}>{c.order} · {c.name} · {c.remaining} remaining</SelectItem>)}</SelectContent></Select></div>}
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="stock-reason">Reason / supplier receipt reference</Label><Input id="stock-reason" disabled={saving} required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></div>
        <Button disabled={saving} className="sm:col-span-2" type="submit">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save stock movement</Button>
      </form>
      <h3 className="text-sm font-semibold">Movement history</h3>
      {historyError && <p role="alert" className="text-sm text-destructive">{historyError}</p>}
      <div className="max-h-52 overflow-auto"><Table><TableHeader><TableRow><TableHead>Date / staff</TableHead><TableHead>Movement / reason</TableHead><TableHead className="text-right">Change</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader><TableBody>{history.map(m => <TableRow key={m.id}><TableCell className="text-xs">{new Date(m.created_at).toLocaleString()}<div>{names[m.created_by] || 'Staff'}</div></TableCell><TableCell className="text-xs break-words">{m.action}<div>{m.reason}</div></TableCell><TableCell className="text-right">{m.delta > 0 ? '+' : ''}{m.delta}</TableCell><TableCell className="text-right">{m.balance_after}</TableCell></TableRow>)}</TableBody></Table></div>
      <div className="flex items-center justify-end gap-2"><Button variant="outline" size="icon" aria-label="Previous movements" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button><span className="text-xs">Page {page + 1}</span><Button variant="outline" size="icon" aria-label="Next movements" disabled={!hasMore} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button></div>
    </>}
  </div>;
}