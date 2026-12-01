CREATE TABLE public.app_stock_balances (sku text PRIMARY KEY, item_name text NOT NULL, available numeric NOT NULL DEFAULT 0, initialized boolean NOT NULL DEFAULT false, revision bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.app_stock_balances TO authenticated;
GRANT ALL ON public.app_stock_balances TO service_role;
ALTER TABLE public.app_stock_balances ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_stock_read ON public.app_stock_balances FOR SELECT TO authenticated USING (public.is_user_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE TABLE public.app_stock_movements (id uuid PRIMARY KEY, sku text NOT NULL REFERENCES public.app_stock_balances(sku), action text NOT NULL, quantity numeric NOT NULL, delta numeric NOT NULL, balance_after numeric NOT NULL, reason text NOT NULL, order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL, created_by uuid NOT NULL, command jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.app_stock_movements TO authenticated;
GRANT ALL ON public.app_stock_movements TO service_role;
ALTER TABLE public.app_stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_stock_movements_read ON public.app_stock_movements FOR SELECT TO authenticated USING (public.is_user_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER app_stock_touch BEFORE UPDATE ON public.app_stock_balances FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER app_stock_movement_touch BEFORE UPDATE ON public.app_stock_movements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE OR REPLACE FUNCTION public.record_app_stock(p_request_id uuid,p_sku text,p_item_name text,p_action text,p_quantity numeric,p_reason text,p_revision bigint,p_order_item_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_sku text:=upper(trim(p_sku)); b public.app_stock_balances%ROWTYPE; m public.app_stock_movements%ROWTYPE; cmd jsonb; d numeric; line public.order_items%ROWTYPE; o public.orders%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT(public.is_user_approved(auth.uid()) OR public.has_role(auth.uid(),'admin')) THEN RAISE EXCEPTION 'Approved staff access required'; END IF;
 IF p_request_id IS NULL OR v_sku IS NULL OR length(v_sku) NOT BETWEEN 1 AND 100 OR v_sku IN ('M-MISC','M-MISCELLANEOUS','MISC','MISCELLANEOUS','NO-SKU') OR length(trim(coalesce(p_item_name,''))) NOT BETWEEN 1 AND 255 OR length(trim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 1000 OR p_quantity IS NULL OR p_quantity<0 OR p_quantity>1000000000 OR p_quantity::text IN ('NaN','Infinity','-Infinity') OR p_revision IS NULL OR p_revision<0 OR p_action IS NULL OR p_action NOT IN ('count','receipt','use','allocate') THEN RAISE EXCEPTION 'Invalid stock command'; END IF;
 IF p_action<>'count' AND p_quantity<=0 THEN RAISE EXCEPTION 'Quantity must be greater than zero'; END IF;
 IF (p_action='allocate') IS DISTINCT FROM (p_order_item_id IS NOT NULL) THEN RAISE EXCEPTION 'Only allocations require an order item'; END IF;
 cmd:=jsonb_build_object('sku',v_sku,'item_name',trim(p_item_name),'action',p_action,'quantity',p_quantity,'reason',trim(p_reason),'revision',p_revision,'order_item_id',p_order_item_id);
 PERFORM pg_advisory_xact_lock(hashtext('app-stock-request'),hashtext(p_request_id::text));
 SELECT * INTO m FROM public.app_stock_movements WHERE id=p_request_id;
 IF FOUND THEN
  IF m.created_by<>auth.uid() OR m.command<>cmd THEN RAISE EXCEPTION 'Request was already used for a different stock change'; END IF;
  RETURN (SELECT to_jsonb(s) FROM public.app_stock_balances s WHERE sku=v_sku);
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('app-stock-sku'),hashtext(v_sku));
 INSERT INTO public.app_stock_balances(sku,item_name) VALUES(v_sku,trim(p_item_name)) ON CONFLICT(sku) DO NOTHING;
 SELECT * INTO b FROM public.app_stock_balances WHERE sku=v_sku FOR UPDATE;
 IF b.revision<>p_revision THEN RAISE EXCEPTION 'Stock changed on another device. Refresh and try again.'; END IF;
 IF NOT b.initialized AND p_action<>'count' THEN RAISE EXCEPTION 'Save an opening count first'; END IF;
 d:=CASE WHEN p_action='count' THEN p_quantity-b.available WHEN p_action='receipt' THEN p_quantity ELSE -p_quantity END;
 IF b.available+d<0 THEN RAISE EXCEPTION 'Not enough available stock'; END IF;
 IF p_action='allocate' THEN
  IF p_quantity<>trunc(p_quantity) THEN RAISE EXCEPTION 'Order allocations require whole units'; END IF;
  SELECT * INTO line FROM public.order_items WHERE id=p_order_item_id FOR UPDATE;
  IF NOT FOUND OR upper(trim(line.code)) IS DISTINCT FROM v_sku THEN RAISE EXCEPTION 'Order item does not match this SKU'; END IF;
  SELECT * INTO o FROM public.orders WHERE id=line.order_id FOR UPDATE;
  IF NOT FOUND OR o.completed_date IS NOT NULL OR lower(coalesce(o.status,'')) IN ('completed','delivered','cancelled','canceled') OR line.progress_stage='completed' THEN RAISE EXCEPTION 'Cannot allocate stock to a closed order'; END IF;
  IF p_quantity>line.quantity-greatest(coalesce(line.qty_received,0),coalesce(line.qty_invoiced,0),coalesce(line.qty_completed,0)) THEN RAISE EXCEPTION 'Allocation exceeds remaining order quantity'; END IF;
  UPDATE public.order_items SET qty_received=greatest(coalesce(line.qty_received,0),coalesce(line.qty_invoiced,0),coalesce(line.qty_completed,0))+p_quantity::integer,updated_at=now() WHERE id=p_order_item_id;
 END IF;
 UPDATE public.app_stock_balances SET available=b.available+d,initialized=true,item_name=trim(p_item_name),revision=revision+1 WHERE sku=v_sku RETURNING * INTO b;
 INSERT INTO public.app_stock_movements(id,sku,action,quantity,delta,balance_after,reason,order_item_id,created_by,command) VALUES(p_request_id,v_sku,p_action,p_quantity,d,b.available,trim(p_reason),p_order_item_id,auth.uid(),cmd);
 RETURN to_jsonb(b);
END;
$$;
REVOKE ALL ON FUNCTION public.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.notify_stock_snapshot_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.notify_app_stock_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.initialized THEN PERFORM public.emit_stock_depletion_notifications(jsonb_build_object(NEW.sku,jsonb_build_object('stockOnHand',NEW.available,'stockUpdatedAt',now()))); END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.notify_app_stock_change() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER app_stock_notifications AFTER INSERT OR UPDATE OF available,initialized ON public.app_stock_balances FOR EACH ROW EXECUTE FUNCTION public.notify_app_stock_change();
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_stock_balances;
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_stock_movements;