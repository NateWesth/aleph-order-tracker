-- Required-by (promised) date on orders.
-- Optional, date-only (no timezone drift). Existing orders stay NULL and keep using the
-- age-based overdue rules; only orders with a date are judged against it.
BEGIN;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS required_by date;

-- Open orders with a date, soonest first (board sorting + overdue alerts).
CREATE INDEX IF NOT EXISTS idx_orders_required_by_open
  ON public.orders (required_by)
  WHERE required_by IS NOT NULL AND completed_date IS NULL;

-- Same function as 20260909120000_safe_dispatch_and_collaboration.sql, plus required_by.
-- p_order.required_by is optional ('YYYY-MM-DD' or empty). Retried drafts remain idempotent
-- because the stored payload comparison already includes the whole p_order object.
CREATE OR REPLACE FUNCTION public.create_order_draft_safe(p_request_id uuid,p_order jsonb,p_items jsonb,p_purchase_orders jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE existing public.order_draft_requests%ROWTYPE; line jsonb; po jsonb; order_id_value uuid; required_by_value date;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND approved) THEN RAISE EXCEPTION 'Approved account required'; END IF;
 IF p_request_id IS NULL THEN RAISE EXCEPTION 'Draft ID required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 SELECT * INTO existing FROM public.order_draft_requests WHERE id=p_request_id;
 IF FOUND THEN
   IF existing.actor_id<>auth.uid() THEN RAISE EXCEPTION 'Draft belongs to another user'; END IF;
   IF existing.payload IS DISTINCT FROM jsonb_build_object('order',p_order,'items',p_items,'pos',p_purchase_orders)
   THEN RAISE EXCEPTION 'This draft was already saved as order %. Revised fields were not applied; open that order to review.',existing.order_id; END IF;
   RETURN existing.order_id;
 END IF;
 IF NULLIF(trim(p_order->>'order_number'),'') IS NULL OR NULLIF(p_order->>'company_id','') IS NULL
   OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items)=0
   OR jsonb_typeof(p_purchase_orders) IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION 'Complete the required order fields'; END IF;
 BEGIN
   required_by_value := NULLIF(trim(p_order->>'required_by'),'')::date;
 EXCEPTION WHEN others THEN RAISE EXCEPTION 'Required-by date is not valid'; END;
 INSERT INTO public.orders(order_number,company_id,user_id,status,urgency,total_amount,required_by,description)
 VALUES(trim(p_order->>'order_number'),(p_order->>'company_id')::uuid,auth.uid(),'ordered',COALESCE(p_order->>'urgency','normal'),0,required_by_value,
   (SELECT string_agg(COALESCE(NULLIF(l->>'description',''),l->>'name')||' (Qty: '||(l->>'quantity')||')',E'\n') FROM jsonb_array_elements(p_items) l))
 RETURNING id INTO order_id_value;
 FOR line IN SELECT * FROM jsonb_array_elements(p_items) LOOP
   IF NULLIF(trim(line->>'name'),'') IS NULL OR (line->>'quantity')::numeric IS NULL OR (line->>'quantity')::numeric<=0
      OR (line->>'quantity')::numeric<>trunc((line->>'quantity')::numeric) THEN RAISE EXCEPTION 'Invalid order item'; END IF;
   INSERT INTO public.order_items(order_id,name,code,description,quantity,stock_status)
   VALUES(order_id_value,trim(line->>'name'),NULLIF(trim(line->>'code'),''),NULLIF(trim(line->>'description'),''),(line->>'quantity')::integer,'awaiting');
 END LOOP;
 FOR po IN SELECT * FROM jsonb_array_elements(p_purchase_orders) LOOP
   IF NULLIF(trim(po->>'purchaseOrderNumber'),'') IS NULL OR NULLIF(po->>'supplierId','') IS NULL THEN RAISE EXCEPTION 'Incomplete PO link'; END IF;
   INSERT INTO public.order_purchase_orders(order_id,supplier_id,purchase_order_number)
   VALUES(order_id_value,(po->>'supplierId')::uuid,trim(po->>'purchaseOrderNumber'));
 END LOOP;
 INSERT INTO public.order_draft_requests(id,actor_id,order_id,payload) VALUES(p_request_id,auth.uid(),order_id_value,jsonb_build_object('order',p_order,'items',p_items,'pos',p_purchase_orders));
 RETURN order_id_value;
END; $$;
REVOKE ALL ON FUNCTION public.create_order_draft_safe(uuid,jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_draft_safe(uuid,jsonb,jsonb,jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
