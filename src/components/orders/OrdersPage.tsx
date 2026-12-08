import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLiveData } from "@/hooks/useLiveData";
import { supabase } from "@/integrations/supabase/client";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { useOrderCelebration, ConfettiOverlay } from "@/components/ui/OrderCelebration";
import { playClick, playSuccess } from "@/utils/ambientSounds";
import { Button } from "@/components/ui/button";
import { Plus, Filter, Users, RefreshCw, CheckSquare } from "lucide-react";
import OrderTemplatesDialog from "./components/OrderTemplatesDialog";
import OverdueAlerts from "./components/OverdueAlerts";
import SavedFiltersBar, { type OrderFilter } from "./components/SavedFiltersBar";
import {
  DndContext,
  closestCenter,
  MouseSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, boardSingleColors, colorfulPresets } from "@/contexts/ThemeContext";
import { useCompanyData } from "@/components/admin/hooks/useCompanyData";
import OrderForm from "./components/OrderForm";
import OrderStatusColumn from "./components/OrderStatusColumn";
import OrderItemsFloatingBubble from "./components/OrderItemsFloatingBubble";
import BulkActionsBar from "./components/BulkActionsBar";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { cn } from "@/lib/utils";
import { readAllRows } from "@/lib/readAllRows";
import { readRowsByIds } from "@/lib/readRowsByIds";
import { isActiveOrder, isFullyCompleted, orderItemBuckets } from "@/lib/orderLifecycle";
import { selectAllOrderIds } from "@/lib/orderBulkActions";
import { getItemDisplayName, getItemSecondaryDescription } from "@/lib/itemDisplay";
import { compareRequiredBy, requiredByInfo } from "@/lib/requiredBy";

interface OrdersPageProps {
  isAdmin?: boolean;
  searchTerm?: string;
}

interface OrderItem {
  id: string;
  name: string;
  code: string | null;
  description?: string | null;
  notes?: string | null;
  quantity: number;
  stock_status: string;
  qty_on_po?: number;
  qty_received?: number;
  qty_invoiced?: number;
  qty_completed?: number;
  totalQuantity?: number;
  commentCount?: number;
  latestCommentAt?: string;
}

interface PurchaseOrderInfo {
  id: string;
  supplier_id: string;
  purchase_order_number: string;
  supplierName?: string;
}

interface Order {
  id: string;
  order_number: string;
  description: string | null;
  status: string | null;
  urgency: string | null;
  company_id: string | null;
  user_id: string | null;
  created_at: string | null;
  completed_date?: string | null;
  required_by?: string | null;
  companyName?: string;
  creatorName?: string;
  items?: OrderItem[];
  purchaseOrders?: PurchaseOrderInfo[];
  boardStage?: ItemStage;
  commentCount?: number;
  latestCommentAt?: string;
}

type ItemStage = "awaiting-stock" | "ordered" | "in-stock" | "ready-for-delivery" | "completed";

interface StatusColumnConfig {
  key: string;
  label: string;
  color: string;
  bgColor: string;
  customColor?: string;
  nextStatus?: string;
  nextLabel?: string;
  prevStatus?: string;
  prevLabel?: string;
}

const STAGE_ORDER: ItemStage[] = ["awaiting-stock", "ordered", "in-stock", "ready-for-delivery", "completed"];

const COLUMN_STAGE: Record<string, ItemStage> = {
  ordered: "awaiting-stock",
  "in-progress": "ordered",
  "in-stock": "in-stock",
  ready: "ready-for-delivery",
  delivered: "completed",
};

const bucketsFor = (item: OrderItem): Record<ItemStage, number> => {
  return orderItemBuckets(item);
};

const countersAfterMove = (item: OrderItem, from: ItemStage, to: ItemStage, qty: number) => {
  const counters = [item.qty_on_po ?? 0, item.qty_received ?? 0, item.qty_invoiced ?? 0, item.qty_completed ?? 0];

  const f = STAGE_ORDER.indexOf(from);
  const t = STAGE_ORDER.indexOf(to);
  const delta = t > f ? qty : -qty;

  const lo = Math.min(f, t);
  const hi = Math.max(f, t);

  for (let i = lo; i < hi; i++) {
    counters[i] += delta;
  }

  let cap = item.totalQuantity ?? item.quantity ?? 0;

  for (let i = 0; i < counters.length; i++) {
    counters[i] = Math.max(0, Math.min(counters[i], cap));
    cap = counters[i];
  }

  return {
    qty_on_po: counters[0],
    qty_received: counters[1],
    qty_invoiced: counters[2],
    qty_completed: counters[3],
  };
};

const DEFAULT_STATUS_COLUMNS: StatusColumnConfig[] = [
  {
    key: "ordered",
    label: "Awaiting Stock",
    color: "text-amber-50",
    bgColor: "bg-amber-600",
    nextStatus: "in-progress",
    nextLabel: "Move to In Progress",
  },
  {
    key: "in-progress",
    label: "In Progress",
    color: "text-violet-50",
    bgColor: "bg-violet-600",
    nextStatus: "in-stock",
    nextLabel: "Mark In Stock",
    prevStatus: "ordered",
    prevLabel: "Back to Awaiting",
  },
  {
    key: "in-stock",
    label: "In Stock",
    color: "text-sky-50",
    bgColor: "bg-sky-600",
    nextStatus: "ready",
    nextLabel: "Mark Ready",
    prevStatus: "in-progress",
    prevLabel: "Back to In Progress",
  },
  {
    key: "ready",
    label: "Ready for Delivery",
    color: "text-emerald-50",
    bgColor: "bg-emerald-600",
    nextStatus: "delivered",
    nextLabel: "Complete Items",
    prevStatus: "in-stock",
    prevLabel: "Back to In Stock",
  },
];

const getStatusColumns = (
  boardColorMode: string,
  boardSingleColor: string,
  colorfulPreset: string,
  customBoardColor: string,
): StatusColumnConfig[] => {
  if (boardColorMode === "colorful") {
    const preset = colorfulPresets[colorfulPreset as keyof typeof colorfulPresets] || colorfulPresets.default;

    return DEFAULT_STATUS_COLUMNS.map((col, index) => ({
      ...col,
      bgColor: preset.colors[index],
      color: preset.textColors[index],
    }));
  }

  if (boardSingleColor === "custom") {
    return DEFAULT_STATUS_COLUMNS.map((col) => ({
      ...col,
      color: "text-white",
      bgColor: "",
      customColor: customBoardColor,
    }));
  }

  const colorConfig =
    boardSingleColors[boardSingleColor as keyof typeof boardSingleColors] || boardSingleColors.primary;

  return DEFAULT_STATUS_COLUMNS.map((col) => ({
    ...col,
    color: colorConfig.textClass,
    bgColor: colorConfig.bgClass,
  }));
};

export default function OrdersPage({ isAdmin = false, searchTerm = "" }: OrdersPageProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [templatePrefill, setTemplatePrefill] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncingOrders, setSyncingOrders] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("all");
  const [activeFilter, setActiveFilter] = useState<OrderFilter | null>(null);
  const [dueFilter, setDueFilter] = useState<"all" | "overdue" | "week">("all");
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  /*
   * Items bubble state.
   *
   * The selected order is owned by the board so the item bubble can float
   * above the entire column grid instead of expanding an individual column.
   */
  const [itemsBubble, setItemsBubble] = useState<{
    orderId: string;
    columnKey: string;
  } | null>(null);
  const pendingNotificationOrderRef = useRef<string | null>(
    window.sessionStorage.getItem("aleph:open-order"),
  );

  const [expandedColumns, setExpandedColumns] = useState<Set<string>>(new Set());

  useEffect(() => {
    const handler = (event: Event) => {
      const orderId = String((event as CustomEvent<string>).detail || "");
      if (!orderId) return;
      pendingNotificationOrderRef.current = orderId;
      const order = orders.find((candidate) => candidate.id === orderId);
      if (order) {
        setItemsBubble({ orderId, columnKey: order.boardStage || "new" });
        window.sessionStorage.removeItem("aleph:open-order");
        pendingNotificationOrderRef.current = null;
      }
    };
    window.addEventListener("aleph:open-order", handler);
    return () => window.removeEventListener("aleph:open-order", handler);
  }, [orders]);

  useEffect(() => {
    const orderId = pendingNotificationOrderRef.current;
    if (!orderId || !orders.length) return;
    const order = orders.find((candidate) => candidate.id === orderId);
    if (!order) return;
    setItemsBubble({ orderId, columnKey: order.boardStage || "new" });
    window.sessionStorage.removeItem("aleph:open-order");
    pendingNotificationOrderRef.current = null;
  }, [orders]);

  const { toast } = useToast();
  const { user } = useAuth();
  const { companies } = useCompanyData();
  const { boardColorMode, boardSingleColor, colorfulPreset, customBoardColor } = useTheme();

  const [groupByClient, setGroupByClient] = useState(false);

  const { showConfetti, streak, celebrate } = useOrderCelebration();

  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [activeColumn, setActiveColumn] = useState<string | null>(null);

  const [allTags, setAllTags] = useState<{ id: string; name: string; color: string }[]>([]);

  const [tagAssignments, setTagAssignments] = useState<Map<string, string[]>>(new Map());

  const toggleOrderSelection = useCallback((orderId: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);

      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }

      return next;
    });
  }, []);

  const selectOrderGroup = useCallback((orderIds: string[], replace = false) => {
    setSelectedOrderIds((previous) => {
      const next = replace ? new Set<string>() : new Set(previous);
      orderIds.forEach((orderId) => next.add(orderId));
      return next;
    });
  }, []);

  const selectedOrders = useMemo(
    () =>
      orders
        .filter((o) => selectedOrderIds.has(o.id))
        .map((o) => ({
          ...o,
          total_amount: null,
          notes: null,
          reference: null,
          supplier_id: null,
          purchase_order_number: null,
          progress_stage: null,
          completed_date: null,
          updated_at: null,
        })) as any[],
    [orders, selectedOrderIds],
  );

  const STATUS_COLUMNS = useMemo(
    () => getStatusColumns(boardColorMode, boardSingleColor, colorfulPreset, customBoardColor),
    [boardColorMode, boardSingleColor, colorfulPreset, customBoardColor],
  );

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    playClick();
    setActiveOrderId(String(event.active.id));
  }, []);

  const orderReadGeneration = useRef(0);
  const fetchOrders = useCallback(async () => {
    const generation = ++orderReadGeneration.current;
    try {
      const saved = await readAllRows<any>((from, to) => supabase.from("orders")
        .select("id, order_number, description, status, urgency, company_id, user_id, created_at, supplier_id, purchase_order_number, completed_date, required_by")
        .is('completed_date', null).or("status.is.null,status.not.in.(delivered,completed,cancelled,canceled)").order("created_at", { ascending: false }).order("id").range(from, to));
      const data = saved.filter(isActiveOrder);

      const companyIds = [...new Set(data?.map((o) => o.company_id).filter(Boolean))];
      const orderIds = data?.map((o) => o.id) || [];
      const userIds = [...new Set(data?.map((o) => o.user_id).filter(Boolean))] as string[];

      // Fetch independent relationships together. The previous sequence waited
      // for companies, then items/comments, then POs/suppliers, then profiles.
      const [companiesResult, itemsResult, posResult, profilesResult] = await Promise.all([
        companyIds.length > 0
          ? readRowsByIds<any>(companyIds, (batch, from, to) => supabase.from("companies").select("id, name").in("id", batch).order('id').range(from, to)).then(data => ({ data, error: null }))
          : Promise.resolve({ data: [], error: null }),
        orderIds.length > 0
          ? readRowsByIds<any>(orderIds, (batch, from, to) => supabase.from("order_items")
              .select("id, order_id, name, code, description, notes, quantity, stock_status, qty_on_po, qty_received, qty_invoiced, qty_completed")
              .in("order_id", batch).order("id").range(from, to)).then(data => ({ data, error: null }))
          : Promise.resolve({ data: [], error: null }),
        orderIds.length > 0
          ? readRowsByIds<any>(orderIds, (batch, from, to) => supabase
              .from("order_purchase_orders")
              .select("id, order_id, supplier_id, purchase_order_number")
              .in("order_id", batch).order('id').range(from, to)).then(data => ({ data, error: null }))
          : Promise.resolve({ data: [], error: null }),
        userIds.length > 0
          ? readRowsByIds<any>(userIds, (batch, from, to) => supabase.from("profiles").select("id, full_name").in("id", batch).order('id').range(from, to)).then(data => ({ data, error: null }))
          : Promise.resolve({ data: [], error: null }),
      ]);

      // Keep the order cards visible even if one optional relationship is
      // temporarily unavailable. Previously any profile, supplier, comment,
      // or PO lookup error blanked the entire board.
      [companiesResult.error, itemsResult.error, posResult.error, profilesResult.error]
        .filter(Boolean)
        .forEach((relationshipError) => console.error("Optional order data could not load:", relationshipError));

      const poSupplierIds = [...new Set((posResult.data || []).map((po) => po.supplier_id))];
      const suppliersPromise = poSupplierIds.length > 0
        ? supabase.from("suppliers").select("id, name").in("id", poSupplierIds)
        : Promise.resolve({ data: [], error: null });

      let companyMap = new Map<string, string>();

      if (companyIds.length > 0) {
        companyMap = new Map(companiesResult.data?.map((c) => [c.id, c.name] as [string, string]) || []);
      }

      const orderItemsMap = new Map<string, OrderItem[]>();
      const orderPOsMap = new Map<string, PurchaseOrderInfo[]>();

      if (orderIds.length > 0) {
        const itemsData = itemsResult.data;

        if (itemsData) {
          const itemIds = itemsData.map((item: any) => item.id);
          const commentCountMap = new Map<string, number>();
          const latestCommentMap = new Map<string, string>();

          if (itemIds.length > 0) {
            const { data: commentsData, error: commentsError } = await supabase
              .from("order_item_comments")
              .select("order_item_id, created_at")
              .in("order_item_id", itemIds);

            if (commentsError) {
              console.error("Item comment counts could not load:", commentsError);
            } else {
              (commentsData || []).forEach((comment) => {
                commentCountMap.set(comment.order_item_id, (commentCountMap.get(comment.order_item_id) || 0) + 1);
                const previous = latestCommentMap.get(comment.order_item_id);
                if (!previous || comment.created_at > previous) latestCommentMap.set(comment.order_item_id, comment.created_at);
              });
            }
          }

          itemsData.forEach((item: any) => {
            const existing = orderItemsMap.get(item.order_id) || [];

            existing.push({
              id: item.id,
              name: item.name,
              code: item.code,
              description: item.description,
              notes: item.notes,
              quantity: item.quantity,
              totalQuantity: item.quantity,
              stock_status: item.stock_status,
              qty_on_po: item.qty_on_po ?? 0,
              qty_received: item.qty_received ?? 0,
              qty_invoiced: item.qty_invoiced ?? 0,
              qty_completed: item.qty_completed ?? 0,
              commentCount: commentCountMap.get(item.id) || 0,
              latestCommentAt: latestCommentMap.get(item.id),
            });

            orderItemsMap.set(item.order_id, existing);
          });
        }

        const posData = posResult.data;

        if (posData && posData.length > 0) {
          let supplierMap = new Map<string, string>();

          if (poSupplierIds.length > 0) {
            const suppliersResult = await suppliersPromise;
            if (suppliersResult.error) throw suppliersResult.error;
            supplierMap = new Map(suppliersResult.data?.map((s) => [s.id, s.name] as [string, string]) || []);
          }

          posData.forEach((po) => {
            const existing = orderPOsMap.get(po.order_id) || [];

            existing.push({
              id: po.id,
              supplier_id: po.supplier_id,
              purchase_order_number: po.purchase_order_number,
              supplierName: supplierMap.get(po.supplier_id) || "Unknown",
            });

            orderPOsMap.set(po.order_id, existing);
          });
        }
      }

      let userMap = new Map<string, string>();

      if (userIds.length > 0) {
        userMap = new Map(profilesResult.data?.map((p) => [p.id, p.full_name || "Unknown"] as [string, string]) || []);
      }

      const ordersWithData = (data || []).map((order) => ({
        ...order,
        companyName: order.company_id ? companyMap.get(order.company_id) || "Unknown" : "No Client",
        creatorName: order.user_id ? userMap.get(order.user_id) || undefined : undefined,
        items: orderItemsMap.get(order.id) || [],
        purchaseOrders: orderPOsMap.get(order.id) || [],
        commentCount: (orderItemsMap.get(order.id) || []).reduce((total, item) => total + (item.commentCount || 0), 0),
        latestCommentAt: (orderItemsMap.get(order.id) || [])
          .map((item) => item.latestCommentAt)
          .filter((value): value is string => Boolean(value))
          .sort()
          .at(-1),
      }));

      if (generation !== orderReadGeneration.current) return;
      setOrders(ordersWithData.filter(order => !isFullyCompleted(order.items)));
      setSelectedOrderIds(previous => new Set([...previous].filter(id => ordersWithData.some(order => order.id === id))));

      /*
       * If the currently opened bubble belongs to an order that no longer
       * exists, close it cleanly rather than leaving a stale bubble state.
       */
      setItemsBubble((current) => current && !ordersWithData.some((order) => order.id === current.orderId) ? null : current);
    } catch (error) {
      console.error("Error fetching orders:", error);

      toast({
        title: "Error",
        description: "Failed to load orders",
        variant: "destructive",
      });
    } finally {
      if (generation === orderReadGeneration.current) setLoading(false);
    }
  }, [toast]);

  const syncOrdersFromZoho = useCallback(async () => {
    setSyncingOrders(true);
    try {
      const { data, error } = await supabase.functions.invoke("zoho-webhook", {
        body: { action: "sync_sales_orders", since_days: 120 },
      });
      if (error) throw error;
      await fetchOrders();
      const failed = Number(data?.failed || 0);
      toast({
        title: failed ? "Orders refreshed with some skipped" : "Orders refreshed",
        description: `${data?.scanned || 0} Zoho sales orders checked; ${data?.imported || 0} updated.${failed ? ` ${failed} could not be imported.` : ""}`,
        variant: failed ? "destructive" : undefined,
      });
    } catch (error) {
      toast({
        title: "Order refresh failed",
        description: error instanceof Error ? error.message : "Could not refresh orders from Zoho.",
        variant: "destructive",
      });
    } finally {
      setSyncingOrders(false);
    }
  }, [fetchOrders, toast]);

  useLiveData(["orders", "order_items", "order_item_comments", "order_purchase_orders", "order_files"], () => fetchOrders(), {
    channelName: "orders-board-live-data",
    fallbackIntervalMs: 15_000,
    debounceMs: 250,
  });

  useEffect(() => {
    fetchOrders();
    fetchTags();
  }, [fetchOrders]);

  const fetchTags = useCallback(async () => {
    try {
      const [tagsRes, assignmentsRes] = await Promise.all([
        supabase.from("order_tags").select("id, name, color").order("name"),
        supabase.from("order_tag_assignments").select("order_id, tag_id"),
      ]);

      if (tagsRes.data) {
        setAllTags(tagsRes.data);
      }

      if (assignmentsRes.data) {
        const map = new Map<string, string[]>();

        assignmentsRes.data.forEach((a: any) => {
          const existing = map.get(a.order_id) || [];
          existing.push(a.tag_id);
          map.set(a.order_id, existing);
        });

        setTagAssignments(map);
      }
    } catch (error) {
      console.error("Error fetching tags:", error);
    }
  }, []);

  const handleCreateOrder = async (orderData: {
    requestId:string; orderNumber:string; companyId:string; totalAmount:number; urgency:string; requiredBy?:string|null;
    items:any[];purchaseOrders:any[];
  }):Promise<boolean> => {
    if(!user?.id||submitting)return false;
    setSubmitting(true);
    try{
      const {error}=await (supabase as any).rpc("create_order_draft_safe",{
        p_request_id:orderData.requestId,p_order:{order_number:orderData.orderNumber,company_id:orderData.companyId,urgency:orderData.urgency,...(orderData.requiredBy?{required_by:orderData.requiredBy}:{})},
        p_items:orderData.items,p_purchase_orders:orderData.purchaseOrders
      });
      if(error)throw new Error(error.message);
      toast({title:"Order created",description:`Order ${orderData.orderNumber}, items and PO links saved together.`});
      setCreateDialogOpen(false);void fetchOrders();return true;
    }catch(error){toast({title:"Order not confirmed — draft kept",description:error instanceof Error?error.message:"Retry the same draft",variant:"destructive"});return false;}
    finally{setSubmitting(false);}
  };

  const handleSetItemStockStatus = useCallback(
    async (itemId: string, newStatus: string) => {
      try {
        const updateData: { stock_status: string; progress_stage?: string } = {
          stock_status: newStatus,
        };

        if (newStatus === "in-stock") {
          updateData.progress_stage = "in-stock";
        }

        const { error } = await supabase.from("order_items").update(updateData).eq("id", itemId);

        if (error) throw error;

        fetchOrders();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to update item stock status",
          variant: "destructive",
        });
      }
    },
    [fetchOrders, toast],
  );

  const handleBulkSetItemsStatus = useCallback(
    async (itemIds: string[], newStatus: string) => {
      try {
        const { error } = await supabase.from("order_items").update({ stock_status: newStatus }).in("id", itemIds);

        if (error) throw error;

        toast({
          title: "Updated",
          description: `All items marked as ${newStatus === "in-stock" ? "received" : "ordered"}`,
        });

        fetchOrders();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to update items stock status",
          variant: "destructive",
        });
      }
    },
    [fetchOrders, toast],
  );

  const moveCardItems = useCallback(
    async (order: Order, fromStage: ItemStage, toStage: ItemStage) => {
      if (fromStage === toStage) return;

      const source = orders.find((o) => o.id === order.id);

      const items = (source?.items || []).filter((i) => bucketsFor(i)[fromStage] > 0);

      if (items.length === 0) return;

      try {
        const movedCounters = new Map<string, ReturnType<typeof countersAfterMove>>();

        await Promise.all(
          items.map((item) => {
            const qty = bucketsFor(item)[fromStage];

            const next = countersAfterMove(item, fromStage, toStage, qty);

            movedCounters.set(item.id, next);

            return supabase
              .from("order_items")
              .update({
                ...next,
                updated_at: new Date().toISOString(),
              })
              .eq("id", item.id)
              .throwOnError();
          }),
        );

        if (toStage === "completed") {
          celebrate();

          const allItems = source?.items || [];

          const fullyDone =
            allItems.length > 0 &&
            allItems.every((item) => {
              const counters = movedCounters.get(item.id);

              const completed = counters ? counters.qty_completed : (item.qty_completed ?? 0);

              return completed >= (item.totalQuantity ?? item.quantity ?? 0);
            });

          if (fullyDone) {
            await supabase
              .from("orders")
              .update({
                status: "delivered",
                completed_date: new Date().toISOString(),
              })
              .eq("id", order.id);

            /*
             * The completed order is no longer on the active board,
             * therefore its bubble must also disappear.
             */
            setItemsBubble((current) => (current?.orderId === order.id ? null : current));
          }
        }

        toast({
          title: "Items moved",
          description: `${items.length} item${items.length !== 1 ? "s" : ""} on ${order.order_number} moved to ${
            DEFAULT_STATUS_COLUMNS.find((c) => COLUMN_STAGE[c.key] === toStage)?.label || toStage
          }`,
        });

        fetchOrders();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to move items",
          variant: "destructive",
        });
      }
    },
    [orders, fetchOrders, toast, celebrate],
  );

  const handleMoveOrder = useCallback(
    (order: Order, newStatus: string) => {
      const toStage = COLUMN_STAGE[newStatus];
      const fromStage = order.boardStage;

      if (!toStage || !fromStage) return;

      void moveCardItems(order, fromStage, toStage);
    },
    [moveCardItems],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveOrderId(null);

      const { active, over } = event;

      if (!over) return;

      const [orderId, fromStage] = String(active.id).split("::") as [string, ItemStage];

      const toStage = COLUMN_STAGE[String(over.id)];

      const order = orders.find((o) => o.id === orderId);

      if (!order || !toStage || !fromStage || fromStage === toStage) {
        return;
      }

      playSuccess();

      void moveCardItems(order, fromStage, toStage);
    },
    [orders, moveCardItems],
  );

  const handleDeleteOrder = useCallback(
    async (order: Order) => {
      try {
        const { error } = await supabase.from("orders").delete().eq("id", order.id);

        if (error) throw error;

        /*
         * Remove an open bubble immediately when its order is deleted.
         */
        setItemsBubble((current) => (current?.orderId === order.id ? null : current));

        toast({
          title: "Deleted",
          description: `Order ${order.order_number} has been deleted`,
        });

        fetchOrders();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete order",
          variant: "destructive",
        });
      }
    },
    [fetchOrders, toast],
  );

  const filteredOrders = useMemo(() => {
    const searchLower = searchTerm.toLowerCase();

    return orders.filter((order) => {
      const effectiveCompanyId = activeFilter?.companyId || selectedCompanyId;

      const matchesCompany = effectiveCompanyId === "all" || order.company_id === effectiveCompanyId;

      const matchesSearch =
        order.order_number.toLowerCase().includes(searchLower) ||
        order.companyName?.toLowerCase().includes(searchLower);

      const matchesUrgency =
        !activeFilter?.urgency || activeFilter.urgency === "all" || order.urgency === activeFilter.urgency;

      let matchesDate = true;

      if (activeFilter?.dateRange && activeFilter.dateRange !== "all" && order.created_at) {
        const orderDate = new Date(order.created_at);

        const now = new Date();

        if (activeFilter.dateRange === "today") {
          matchesDate = orderDate.toDateString() === now.toDateString();
        } else if (activeFilter.dateRange === "week") {
          const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

          matchesDate = orderDate >= weekAgo;
        } else if (activeFilter.dateRange === "month") {
          matchesDate = orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear();
        }
      }

      let matchesDue = true;

      if (dueFilter !== "all") {
        const due = requiredByInfo(order.required_by);
        matchesDue = dueFilter === "overdue" ? due.state === "overdue" : due.days !== null && due.days <= 7;
      }

      return matchesCompany && matchesSearch && matchesUrgency && matchesDate && matchesDue;
    });
  }, [orders, selectedCompanyId, searchTerm, activeFilter, dueFilter]);

  // Counts for the due-date quick filters (independent of the filter itself).
  const dueCounts = useMemo(() => {
    let overdue = 0;
    let week = 0;
    for (const order of orders) {
      const due = requiredByInfo(order.required_by);
      if (due.state === "overdue") overdue++;
      if (due.days !== null && due.days <= 7) week++;
    }
    return { overdue, week };
  }, [orders]);

  const urgencyPriority: Record<string, number> = useMemo(
    () => ({
      urgent: 1,
      high: 2,
      normal: 3,
      low: 4,
    }),
    [],
  );

  const ordersByStatus = useMemo(() => {
    const sortOrders = (ordersToSort: Order[]) => {
      return [...ordersToSort].sort((a, b) => {
        const urgencyA = urgencyPriority[a.urgency || "normal"] || 3;

        const urgencyB = urgencyPriority[b.urgency || "normal"] || 3;

        if (urgencyA !== urgencyB) {
          return urgencyA - urgencyB;
        }

        // Within the same urgency, the order promised soonest comes first.
        const dueOrder = compareRequiredBy(a.required_by, b.required_by);
        if (dueOrder !== 0) return dueOrder;

        const dateA = new Date(a.created_at || 0).getTime();

        const dateB = new Date(b.created_at || 0).getTime();

        return dateA - dateB;
      });
    };

    const buckets: Record<string, Order[]> = {
      ordered: [],
      "in-progress": [],
      "in-stock": [],
      ready: [],
    };

    const placedOrderIds = new Set<string>();

    filteredOrders.forEach((order) => {
      if (!isActiveOrder(order) || isFullyCompleted(order.items ?? [])) return;
      const items = order.items || [];

      Object.entries(COLUMN_STAGE).forEach(([columnKey, stage]) => {
        if (!(columnKey in buckets)) {
          return;
        }

        const stageItems = items
          .map((item) => ({
            item,
            qty: bucketsFor(item)[stage],
          }))
          .filter(({ qty }) => qty > 0)
          .map(({ item, qty }) => ({
            ...item,
            quantity: qty,
            totalQuantity: item.totalQuantity ?? item.quantity,
          }));

        const fallback = items.length === 0 && order.status === columnKey;

        if (stageItems.length > 0 || fallback) {
          buckets[columnKey].push({
            ...order,
            items: stageItems,
            boardStage: stage,
          });
          placedOrderIds.add(order.id);
        }
      });
    });

    // Safety net: an order's items might not land in any of the 4 tracked
    // stage buckets above (e.g. every item is already fully processed but
    // the order hasn't been marked delivered yet, or it's a brand-new order
    // with no items and a status that doesn't exactly match a column key).
    // Rather than silently vanishing from the board, place it somewhere
    // sensible so it's never lost from view.
    filteredOrders.forEach((order) => {
      if (!isActiveOrder(order) || isFullyCompleted(order.items ?? []) || placedOrderIds.has(order.id)) {
        return;
      }

      const items = order.items || [];
      const allItemsFullyProcessed =
        items.length > 0 &&
        items.every((item) => {
          const qty = item.totalQuantity ?? item.quantity ?? 0;
          return (item.qty_completed ?? 0) >= qty && qty > 0;
        });

      const fallbackColumn = allItemsFullyProcessed
        ? "ready"
        : order.status && order.status in buckets
          ? order.status
          : "ordered";

      buckets[fallbackColumn].push({
        ...order,
        items,
        boardStage: COLUMN_STAGE[fallbackColumn],
      });
    });

    return {
      ordered: sortOrders(buckets.ordered),
      "in-progress": sortOrders(buckets["in-progress"]),
      "in-stock": sortOrders(buckets["in-stock"]),
      ready: sortOrders(buckets.ready),
    };
  }, [filteredOrders, urgencyPriority]);

  if (loading) {
    return <PageSkeleton variant="kanban" />;
  }

  return (
    <>
      <ConfettiOverlay show={showConfetti} streak={streak} />

      <PullToRefresh onRefresh={fetchOrders} className="aleph-page-workspace aleph-orders-workspace w-full space-y-4 overflow-x-hidden">
        {selectedOrders.length > 0 && (
          <BulkActionsBar
            selectedOrders={selectedOrders}
            onClearSelection={() => setSelectedOrderIds(new Set())}
            onActionComplete={fetchOrders}
          />
        )}

        <section className="orders-board-console shrink-0 overflow-hidden rounded-2xl border border-border/65 bg-card/90 shadow-soft">
          <div className="grid gap-2 p-2 lg:grid-cols-[minmax(150px,.45fr)_minmax(0,1.55fr)] lg:items-center lg:p-2.5">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-foreground text-sm font-black text-background">OB</span>
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.2em] text-primary">Operations desk</p>
                <h2 className="text-sm font-black tracking-tight text-foreground">Orders Board</h2>

                <p className="text-[10px] text-muted-foreground">
                {filteredOrders.length} order
                {filteredOrders.length !== 1 ? "s" : ""}
                {selectedCompanyId !== "all" && companies.find((c) => c.id === selectedCompanyId) && (
                  <span> for {companies.find((c) => c.id === selectedCompanyId)?.name}</span>
                )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-start gap-1.5 lg:justify-end">
              <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" disabled={!filteredOrders.length} onClick={() => setSelectedOrderIds(selectAllOrderIds(filteredOrders))}><CheckSquare className="h-3.5 w-3.5"/>Select all ({filteredOrders.length})</Button>
              {(dueCounts.overdue > 0 || dueCounts.week > 0 || dueFilter !== "all") && (
                <div className="flex items-center gap-1" role="group" aria-label="Filter by required-by date">
                  <Button
                    size="sm"
                    variant={dueFilter === "overdue" ? "destructive" : "outline"}
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => setDueFilter((f) => (f === "overdue" ? "all" : "overdue"))}
                    title="Orders past their required-by date"
                  >
                    Past due <span className="font-black">{dueCounts.overdue}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={dueFilter === "week" ? "default" : "outline"}
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => setDueFilter((f) => (f === "week" ? "all" : "week"))}
                    title="Orders due within 7 days, including any past due"
                  >
                    Due ≤7d <span className="font-black">{dueCounts.week}</span>
                  </Button>
                </div>
              )}
              <OverdueAlerts />

              <SavedFiltersBar
                activeFilter={activeFilter}
                onApplyFilter={(filter) => {
                  setActiveFilter(filter);

                  if (filter?.companyId && filter.companyId !== "all") {
                    setSelectedCompanyId(filter.companyId);
                  }
                }}
                companies={companies}
              />

              <div className="flex flex-1 items-center gap-1 sm:flex-none">
                <Filter className="h-3 w-3 shrink-0 text-muted-foreground" />

                <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                  <SelectTrigger className="h-7 w-full rounded-lg text-xs sm:w-[160px]">
                    <SelectValue placeholder="Filter by client" />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="all">All Clients</SelectItem>

                    {companies.map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        {company.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                size="sm"
                variant={groupByClient ? "default" : "outline"}
                className="h-7 shrink-0 gap-1 px-2 text-xs"
                onClick={() => setGroupByClient(!groupByClient)}
              >
                <Users className="h-3.5 w-3.5" />

                <span className="hidden sm:inline">Group</span>
              </Button>

              {isAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 shrink-0 gap-1 px-2 text-xs"
                  onClick={() => void syncOrdersFromZoho()}
                  disabled={syncingOrders}
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", syncingOrders && "animate-spin")} />
                  <span className="hidden sm:inline">{syncingOrders ? "Refreshing" : "Refresh orders"}</span>
                </Button>
              )}

              <OrderTemplatesDialog
                companies={companies}
                onUseTemplate={(template) => {
                  setTemplatePrefill(template);
                  setCreateDialogOpen(true);
                }}
              />

              <Dialog
                open={createDialogOpen}
                onOpenChange={(v) => {
                  setCreateDialogOpen(v);

                  if (!v) {
                    setTemplatePrefill(null);
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm" className="h-7 shrink-0 px-2 text-xs">
                    <Plus className="h-3.5 w-3.5 sm:mr-1.5" />

                    <span className="hidden sm:inline">New Order</span>
                  </Button>
                </DialogTrigger>

                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto mx-2 sm:mx-auto">
                  <DialogHeader>
                    <DialogTitle>Create New Order</DialogTitle>

                    <DialogDescription>Fill in the order details below to create a new order.</DialogDescription>
                  </DialogHeader>

                  <OrderForm onSubmit={handleCreateOrder} loading={submitting} templatePrefill={templatePrefill} />
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </section>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="relative w-full overflow-visible">
            {itemsBubble && (
              <OrderItemsFloatingBubble
                order={orders.find((order) => order.id === itemsBubble.orderId) || null}
                onClose={() => setItemsBubble(null)}
              />
            )}

            <div
              className={cn(
                "orders-mobile-swipe grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 w-full overflow-visible",
                "items-start",
              )}
            >
              {STATUS_COLUMNS.map((column) => {
                return (
                  <div
                    id={`orders-stage-${column.key}`}
                    key={column.key}
                    tabIndex={-1}
                    className="order-board-lane-frame relative min-w-0 w-full scroll-mt-36 outline-none"
                  >
                    <OrderStatusColumn
                      config={column}
                      orders={ordersByStatus[column.key as keyof typeof ordersByStatus] || []}
                      onMoveOrder={handleMoveOrder}
                      onDeleteOrder={handleDeleteOrder}
                      onSetItemStockStatus={handleSetItemStockStatus}
                      onBulkSetItemsStatus={handleBulkSetItemsStatus}
                      canEditItems={true}
                      selectedOrderIds={selectedOrderIds}
                      onToggleOrderSelection={toggleOrderSelection}
                      onSelectOrderGroup={selectOrderGroup}
                      onSelectAllOrders={() => setSelectedOrderIds(selectAllOrderIds(filteredOrders))}
                      totalOrderCount={filteredOrders.length}
                      groupByClient={groupByClient}
                      allTags={allTags}
                      tagAssignments={tagAssignments}
                      onTagsChanged={fetchTags}
                      activeItemsOrderId={itemsBubble?.orderId || null}
                      onOpenItemsBubble={(orderId) => {
                        setItemsBubble((current) => {
                          if (current?.orderId === orderId) {
                            return null;
                          }

                          return {
                            orderId,
                            columnKey: column.key,
                          };
                        });
                      }}
                      isActive={activeColumn === column.key}
                      onToggleActive={() =>
                        setActiveColumn((prev) => (prev === column.key ? null : column.key))
                      }
                      isExpanded={expandedColumns.has(column.key)}
                      onToggleExpand={() => {
                        setExpandedColumns((prev) => {
                          const next = new Set(prev);

                          if (next.has(column.key)) {
                            next.delete(column.key);
                          } else {
                            next.add(column.key);
                          }

                          return next;
                        });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </DndContext>
      </PullToRefresh>
    </>
  );
}

