ALTER FUNCTION public.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) SET SCHEMA aleph_private;
REVOKE ALL ON FUNCTION aleph_private.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA aleph_private TO authenticated;
GRANT EXECUTE ON FUNCTION aleph_private.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) TO authenticated;
CREATE FUNCTION public.record_app_stock(p_request_id uuid,p_sku text,p_item_name text,p_action text,p_quantity numeric,p_reason text,p_revision bigint,p_order_item_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT aleph_private.record_app_stock(p_request_id,p_sku,p_item_name,p_action,p_quantity,p_reason,p_revision,p_order_item_id) $$;
REVOKE ALL ON FUNCTION public.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_app_stock(uuid,text,text,text,numeric,text,bigint,uuid) TO authenticated;
CREATE INDEX app_stock_movements_sku_date ON public.app_stock_movements(sku,created_at DESC,id);
CREATE INDEX app_stock_movements_order_item ON public.app_stock_movements(order_item_id);