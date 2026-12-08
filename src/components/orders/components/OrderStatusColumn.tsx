import { useState, memo } from "react";
import { useDroppable, useDraggable } from "@dnd-kit/core";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, ArrowRight, Package, ChevronDown, Undo2, MessageCircle, MoreHorizontal, Eye, CheckSquare, Users, CalendarDays } from "lucide-react";
import { requiredByInfo, formatRequiredBy } from "@/lib/requiredBy";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { MenuPortal, useViewportMenuPosition } from "@/hooks/useViewportMenuPosition";
import SwipeableCard from "@/components/ui/SwipeableCard";
import OrderDetailsDialog from "./OrderDetailsDialog";
import { hasUnread, useCommentsSeen } from "@/lib/commentStyles";

interface OrderItem {
  id: string;
  name: string;
  code: string | null;
  quantity: number;
  stock_status: string;
  totalQuantity?: number;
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
  required_by?: string | null;
  companyName?: string;
  creatorName?: string;
  items?: OrderItem[];
  reference?: string | null;
  boardStage?: string;
  commentCount?: number;
  latestCommentAt?: string;
}

interface StatusConfig {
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

interface OrderStatusColumnProps {
  config: StatusConfig;
  orders: Order[];
  onMoveOrder: (order: Order, newStatus: string) => void;
  onDeleteOrder: (order: Order) => void;
  onSetItemStockStatus?: (itemId: string, newStatus: string) => void;
  onBulkSetItemsStatus?: (itemIds: string[], newStatus: string) => void;
  canEditItems?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  isActive?: boolean;
  onToggleActive?: () => void;
  selectedOrderIds?: Set<string>;
  onToggleOrderSelection?: (orderId: string) => void;
  onSelectOrderGroup?: (orderIds: string[], replace?: boolean) => void;
  onSelectAllOrders?: () => void;
  totalOrderCount?: number;
  groupByClient?: boolean;
  allTags?: { id: string; name: string; color: string }[];
  tagAssignments?: Map<string, string[]>;
  onTagsChanged?: () => void;

  activeItemsOrderId?: string | null;
  onOpenItemsBubble?: (orderId: string) => void;
}

function DraggableCard({ id, children, disabled }: { id: string; children: React.ReactNode; disabled?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
    disabled,
  });

  const style: React.CSSProperties = transform
    ? {
        transform: `translate(${transform.x}px, ${transform.y}px)`,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : undefined,
      }
    : {};

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      {children}
    </div>
  );
}

function OrderStatusColumn({
  config,
  orders,
  onMoveOrder,
  onDeleteOrder,
  onSetItemStockStatus,
  onBulkSetItemsStatus,
  canEditItems = false,
  isExpanded = true,
  onToggleExpand,
  isActive = false,
  onToggleActive,
  selectedOrderIds,
  onToggleOrderSelection,
  onSelectOrderGroup,
  onSelectAllOrders,
  totalOrderCount = 0,
  groupByClient = false,
  allTags = [],
  tagAssignments,
  onTagsChanged,
  activeItemsOrderId,
  onOpenItemsBubble,
}: OrderStatusColumnProps) {
  const commentsSeen = useCommentsSeen();
  const { setNodeRef, isOver } = useDroppable({
    id: config.key,
  });

  const isMobile = useIsMobile();

  const [collapsedClients, setCollapsedClients] = useState<Set<string>>(new Set());

  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Order | null>(null);
  const [contextOrder, setContextOrder] = useState<{ order: Order; x: number; y: number } | null>(null);
  const menuPosition = useViewportMenuPosition(contextOrder?.x ?? 0, contextOrder?.y ?? 0);

  const [detailsTab, setDetailsTab] = useState<"details" | "pos" | "activity">("pos");

  const effectiveIsExpanded = isMobile ? isExpanded : true;

  const CLIENT_COLORS = [
    "bg-primary/10 text-primary",
    "bg-emerald-500/10 text-emerald-600",
    "bg-violet-500/10 text-violet-600",
    "bg-amber-500/10 text-amber-600",
    "bg-cyan-500/10 text-cyan-600",
    "bg-rose-500/10 text-rose-600",
  ];

  const clientGroups = groupByClient
    ? (() => {
        const groups = new Map<string, Order[]>();

        orders.forEach((order) => {
          const key = order.companyName || "No Client";

          if (!groups.has(key)) {
            groups.set(key, []);
          }

          groups.get(key)!.push(order);
        });

        return groups;
      })()
    : null;

  const getUrgencyBadge = (urgency: string | null) => {
    switch (urgency) {
      case "urgent":
        return (
          <Badge variant="destructive" className="text-[10px] font-semibold px-1.5 py-0">
            Urgent
          </Badge>
        );

      case "high":
        return (
          <Badge className="bg-amber-500 hover:bg-amber-500 text-white text-[10px] font-semibold px-1.5 py-0">
            High
          </Badge>
        );

      case "low":
        return (
          <Badge variant="secondary" className="text-[10px] font-medium px-1.5 py-0">
            Low
          </Badge>
        );

      default:
        return null;
    }
  };

  const STAGE_PROGRESS: Record<string, number> = {
    "awaiting-stock": 15,
    ordered: 40,
    "in-stock": 65,
    "ready-for-delivery": 90,
    completed: 100,
  };

  const getOrderProgress = (order: Order) => STAGE_PROGRESS[order.boardStage || ""] ?? 15;

  const getItemStockSummary = (items: OrderItem[] | undefined) => {
    if (!items || items.length === 0) return null;

    return {
      units: items.reduce((sum, i) => sum + (i.quantity || 0), 0),
    };
  };

  const stagePosition = Math.max(0, ["ordered", "in-progress", "in-stock", "ready"].indexOf(config.key)) + 1;
  const totalUnits = orders.reduce((total, order) => total + (order.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0), 0);
  const urgentOrders = orders.filter((order) => order.urgency === "urgent" || order.urgency === "high").length;

  return (
    <>
      <div
        ref={setNodeRef}
        className={cn("order-workflow-lane flex h-full min-h-0 w-full min-w-0 flex-col", isOver && "ring-2 ring-primary/50 rounded-[28px] transition-all")}
      >
        {isMobile ? (
          <button
            onClick={onToggleExpand}
            className={cn(
              "order-lane-header px-3 sm:px-4 py-2.5 sm:py-3 rounded-t-xl w-full text-left transition-all duration-200 hover:opacity-90 active:scale-[0.99]",
              !effectiveIsExpanded && "rounded-b-xl",
              !config.customColor && config.bgColor,
            )}
            style={config.customColor ? { backgroundColor: config.customColor } : undefined}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform duration-200",
                    config.color,
                    !effectiveIsExpanded && "-rotate-90",
                  )}
                />

                <h3 className={cn("font-semibold text-xs sm:text-sm uppercase tracking-wide truncate", config.color)}>
                  {config.label}
                </h3>
              </div>

              <Badge
                variant="secondary"
                className="bg-white/20 text-white border-0 font-semibold text-xs shrink-0 ml-2"
              >
                {orders.length}
              </Badge>
            </div>
          </button>
        ) : (
          <div
            onClick={onToggleActive}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onToggleActive?.();
              }
            }}
            title={isActive ? "Release column scroll" : "Scroll this column independently"}
            className={cn(
              "order-lane-header w-full cursor-pointer select-none rounded-t-[22px] px-3 py-2.5 text-left transition hover:brightness-110",
              !config.customColor && config.bgColor,
            )}
            style={config.customColor ? { backgroundColor: config.customColor } : undefined}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/16 text-xs font-black text-white ring-1 ring-white/20">
                  {String(stagePosition).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <p className="text-[7px] font-black uppercase tracking-[0.18em] text-white/60">Stage {stagePosition}</p>
                  <h3 className={cn("truncate text-xs font-black uppercase tracking-wide", config.color)}>{config.label}</h3>
                </div>
              </div>
              <span className="rounded-xl bg-black/12 px-2 py-1.5 text-center text-white ring-1 ring-white/15"><strong className="text-sm">{orders.length}</strong><span className="ml-1 text-[7px] uppercase opacity-65">orders</span></span>
              <span className="hidden rounded-xl bg-white/12 px-2 py-1.5 text-[8px] font-bold uppercase text-white/75 2xl:inline">{totalUnits} units{urgentOrders > 0 ? ` · ${urgentOrders} priority` : ""}</span>
            </div>
          </div>
        )}

        {effectiveIsExpanded && (
          <div
            className={cn(
              "order-lane-body min-h-0 flex-1 overflow-hidden rounded-b-[26px] border border-t-0 border-border bg-muted/30 dark:bg-muted/10 animate-fade-in transition",
              isActive && "border-primary/60 ring-2 ring-primary/50 shadow-[0_12px_32px_-12px_hsl(var(--primary)/0.45)]",
            )}
          >
            <div
              className={cn(
                "order-column-scroll min-w-0 w-full overscroll-contain",
                isActive ? "max-h-[70vh] overflow-y-auto" : "overflow-visible",
              )}
              data-order-column-scroll
              data-global-scroll-ignore="true"
              tabIndex={0}
              aria-label={`${config.label} orders, scrollable column`}
            >
              <div className="space-y-3 p-3">
                {orders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 sm:py-16 text-muted-foreground">
                    <Package className="h-8 w-8 sm:h-10 sm:w-10 mb-3 opacity-30" />

                    <p className="text-xs sm:text-sm font-medium">No orders</p>
                  </div>
                ) : groupByClient && clientGroups ? (
                  Array.from(clientGroups.entries()).map(([clientName, clientOrders], groupIdx) => {
                    const isClientCollapsed = collapsedClients.has(clientName);

                    const colorClass = CLIENT_COLORS[groupIdx % CLIENT_COLORS.length];

                    const initial = clientName.charAt(0).toUpperCase();

                    return (
                      <div key={clientName} className="space-y-1.5">
                        <button
                          onClick={() =>
                            setCollapsedClients((prev) => {
                              const next = new Set(prev);

                              if (next.has(clientName)) {
                                next.delete(clientName);
                              } else {
                                next.add(clientName);
                              }

                              return next;
                            })
                          }
                          className="flex items-center gap-2 w-full px-2 py-1.5 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors"
                        >
                          <div
                            className={cn(
                              "h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0",
                              colorClass,
                            )}
                          >
                            {initial}
                          </div>

                          <span className="text-xs font-medium text-foreground truncate flex-1 text-left">
                            {clientName}
                          </span>

                          <span className="text-[10px] text-muted-foreground">{clientOrders.length}</span>

                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 text-muted-foreground transition-transform",
                              isClientCollapsed && "-rotate-90",
                            )}
                          />
                        </button>

                        {!isClientCollapsed && clientOrders.map((order, index) => renderOrderCard(order, index))}
                      </div>
                    );
                  })
                ) : (
                  orders.map((order, index) => renderOrderCard(order, index))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {detailsOrder && (
        <OrderDetailsDialog
          open={!!detailsOrder}
          onOpenChange={(o) => {
            if (!o) {
              setDetailsOrder(null);
              setDetailsTab("details");
            }
          }}
          order={detailsOrder as any}
          isAdmin={canEditItems}
          defaultTab={detailsTab}
        />
      )}
      <AlertDialog open={Boolean(pendingDelete)} onOpenChange={(open) => { if (!open) setPendingDelete(null); }}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Order?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete order {pendingDelete?.order_number}.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-lg bg-destructive hover:bg-destructive/90"
              onClick={() => { if (pendingDelete) onDeleteOrder(pendingDelete); setPendingDelete(null); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {contextOrder && (
        <MenuPortal><div className="fixed inset-0 z-[90]" onMouseDown={() => setContextOrder(null)}>
          <div
            ref={menuPosition.ref}
            role="menu"
            aria-label={`Actions for ${contextOrder.order.order_number}`}
            className="fixed z-[91] max-h-[calc(100dvh-16px)] w-64 max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
            style={menuPosition.style}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <Button variant="ghost" className="h-9 w-full justify-start px-2" onClick={() => { setDetailsTab("details"); setDetailsOrder(contextOrder.order); setContextOrder(null); }}><Eye className="mr-2 h-4 w-4" />Open order</Button>
            <Button variant="ghost" className="h-9 w-full justify-start px-2" onClick={() => { onToggleOrderSelection?.(contextOrder.order.id); setContextOrder(null); }}><CheckSquare className="mr-2 h-4 w-4" />{selectedOrderIds?.has(contextOrder.order.id) ? "Deselect this order" : "Select this order"}</Button>
            <Button variant="ghost" className="h-9 w-full justify-start px-2" onClick={() => { onSelectOrderGroup?.(orders.map((item) => item.id)); setContextOrder(null); }}><Users className="mr-2 h-4 w-4" />Select this group ({orders.length})</Button>
            <Button variant="ghost" className="h-9 w-full justify-start px-2" onClick={() => { onSelectAllOrders?.(); setContextOrder(null); }}><CheckSquare className="mr-2 h-4 w-4"/>Select all ({totalOrderCount})</Button>
            <div className="my-1 h-px bg-border" />
            {[
              ["Complete selected", "aleph:bulk-orders-complete"],
              ["Assign selected", "aleph:bulk-orders-assign"],
              ["Change status", "aleph:bulk-orders-status"],
              ["Change urgency", "aleph:bulk-orders-urgency"],
              ["Add tag", "aleph:bulk-orders-tag"],
            ].map(([label, eventName]) => (
              <Button key={eventName} variant="ghost" className="h-9 w-full justify-start px-2" onClick={() => {
                onSelectOrderGroup?.([contextOrder.order.id]);
                setContextOrder(null);
                window.setTimeout(() => window.dispatchEvent(new Event(eventName)), 0);
              }}>{label}</Button>
            ))}
            <div className="my-1 h-px bg-border" />
            <Button variant="ghost" className="h-9 w-full justify-start px-2 text-destructive hover:text-destructive" onClick={() => {
              onSelectOrderGroup?.([contextOrder.order.id]);
              setContextOrder(null);
              window.setTimeout(() => window.dispatchEvent(new Event("aleph:bulk-orders-delete")), 0);
            }}><Trash2 className="mr-2 h-4 w-4" />Delete selected</Button>
          </div>
        </div></MenuPortal>
      )}
    </>
  );

  function renderOrderCard(order: Order, index: number) {
    const stockSummary = getItemStockSummary(order.items);

    const hasItems = order.items && order.items.length > 0;

    const isSelected = selectedOrderIds?.has(order.id) || false;

    const isBubbleOpen = activeItemsOrderId === order.id;

    const cardContent = (
      <Card
        onClick={() => hasItems ? onOpenItemsBubble?.(order.id) : (setDetailsTab("details"), setDetailsOrder(order))}
        className={cn(
          "order-ticket group/ticket cursor-pointer overflow-hidden border-border/65 bg-card/95 transition-all duration-200 active:scale-[.99]",
          "animate-fade-in",
          isSelected && "ring-2 ring-primary bg-primary/5",
          isBubbleOpen && "relative z-40",
        )}
        style={{
          animationDelay: `${index * 30}ms`,
        }}
      >
        <CardContent className="p-0">
          <div className="space-y-3 p-3.5">
            {/* Order Header */}

            <div className="flex items-start justify-between gap-2">
              {onToggleOrderSelection && <Checkbox aria-label={`Select order ${order.order_number}`} checked={isSelected} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onCheckedChange={() => onToggleOrderSelection(order.id)} />}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5"><span className="truncate text-sm font-black text-foreground">{order.order_number}</span>{(order.commentCount || 0) > 0 && <span className="relative inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-500/12 px-1.5 text-[9px] font-black text-blue-600"><MessageCircle className="mr-0.5 h-2.5 w-2.5" />{order.commentCount}{hasUnread(commentsSeen, `order:${order.id}`, order.commentCount || 0) && <span title="New comments" className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-logo-cyan shadow-[0_0_6px_2px_hsl(var(--logo-cyan)/0.8)]" />}</span>}</div>
                <span className="mt-0.5 block truncate text-[11px] font-medium text-muted-foreground">
                  {order.companyName}
                </span>
                {order.created_at && (
                  <span className="mt-0.5 flex items-center gap-1 text-[9px] font-medium text-muted-foreground/70">
                    <CalendarDays className="h-2.5 w-2.5 shrink-0" />
                    Created {new Date(order.created_at).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                )}
                {order.required_by && (() => {
                  const due = requiredByInfo(order.required_by);
                  const tone =
                    due.state === "overdue" ? "bg-destructive/10 text-destructive"
                    : due.state === "today" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : due.state === "soon" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "bg-muted text-muted-foreground";
                  return (
                    <span
                      title={`Required by ${formatRequiredBy(order.required_by)}`}
                      className={`mt-1 inline-flex w-fit items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tone}`}
                    >
                      <CalendarDays className="h-2.5 w-2.5 shrink-0" />
                      {due.label} · {formatRequiredBy(order.required_by)}
                    </span>
                  );
                })()}
              </div>
              {getUrgencyBadge(order.urgency)}
            </div>
            <OrderProgressRail value={getOrderProgress(order)} />

            {/* Contextual actions: one primary action, secondary actions stay out of the way. */}
            <div className="flex items-center gap-2 border-t border-border/55 pt-3">
              {config.nextStatus ? (
                <Button size="sm" className="h-8 flex-1 rounded-xl text-xs font-semibold"
                  onClick={(e) => { e.stopPropagation(); onMoveOrder(order, config.nextStatus!); }}>
                  <span className="truncate">{config.nextLabel || "Next step"}</span>
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5 shrink-0" />
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="h-8 flex-1 rounded-xl text-xs font-semibold"
                  onClick={(e) => { e.stopPropagation(); setDetailsTab("details"); setDetailsOrder(order); }}>
                  <Eye className="mr-1.5 h-3.5 w-3.5" />View order
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0 rounded-xl"
                    onClick={(e) => e.stopPropagation()} aria-label="More order actions">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {hasItems && <DropdownMenuItem onClick={() => onOpenItemsBubble?.(order.id)}><Package className="mr-2 h-4 w-4" />Items, notes & history</DropdownMenuItem>}
                  <DropdownMenuItem onClick={() => { setDetailsTab("details"); setDetailsOrder(order); }}>
                    <Eye className="mr-2 h-4 w-4" />View details
                  </DropdownMenuItem>
                  {onToggleOrderSelection && <DropdownMenuItem onClick={() => onToggleOrderSelection(order.id)}><CheckSquare className="mr-2 h-4 w-4" />{isSelected ? "Remove selection" : "Select for bulk action"}</DropdownMenuItem>}
                  {config.prevStatus && <DropdownMenuItem onClick={() => onMoveOrder(order, config.prevStatus!)}>
                    <Undo2 className="mr-2 h-4 w-4" />Move back
                  </DropdownMenuItem>}
                  <DropdownMenuSeparator />
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={(e) => e.preventDefault()}>
                        <Trash2 className="mr-2 h-4 w-4" />Delete order
                      </DropdownMenuItem>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-2xl">
                      <AlertDialogHeader><AlertDialogTitle>Delete Order?</AlertDialogTitle>
                        <AlertDialogDescription>This will permanently delete order {order.order_number}.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter><AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => onDeleteOrder(order)} className="rounded-lg bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardContent>
      </Card>
    );

    /* ================================================================
     * LAYOUT
     * ================================================================ */

    const orderCard = isMobile ? (
      <SwipeableCard
        onSwipeLeft={() => onDeleteOrder(order)}
        onSwipeRight={config.nextStatus ? () => onMoveOrder(order, config.nextStatus) : undefined}
        leftLabel="Delete"
        rightLabel={config.nextLabel || "Next"}
        rightIcon={<ArrowRight className="h-4 w-4" />}
      >
        {cardContent}
      </SwipeableCard>
    ) : (
      <DraggableCard id={`${order.id}::${order.boardStage || config.key}`}>
        {cardContent}
      </DraggableCard>
    );

    return (
      <div
        key={`${order.id}-${config.key}`}
        className="space-y-2"
        onPointerDownCapture={(event) => {
          // Keep the drag sensor from swallowing right-clicks.
          if (event.button === 2) event.stopPropagation();
        }}
        onMouseDownCapture={(event) => {
          if (event.button === 2) event.stopPropagation();
        }}
        onContextMenuCapture={(event) => {
          event.preventDefault();
          event.stopPropagation();
          // Select the card as soon as its menu opens. This guarantees the
          // bulk toolbar and its dialogs already exist before a menu command
          // dispatches, including when this is the first selected order.
          // Opening another card preserves the existing multi-order selection.
          if (!selectedOrderIds?.has(order.id)) onSelectOrderGroup?.([order.id]);
          setContextOrder({ order, x: event.clientX, y: event.clientY });
        }}
      >
        <div className="min-w-0">{orderCard}</div>
      </div>
    );
  }
}

function OrderProgressRail({ value }: { value: number }) {
  const labels = ["Ordered", "Purchasing", "Stock", "Ready", "Dispatch", "Complete"];
  const active = Math.min(labels.length - 1, Math.max(0, Math.round((value / 100) * (labels.length - 1))));
  return <div className="grid grid-cols-6 gap-1" aria-label={`Order progress ${value}%`}>{labels.map((label, index) => <div key={label} className="min-w-0"><div className={cn("h-1.5 rounded-full transition-colors duration-300", index <= active ? "bg-primary" : "bg-muted")} /><span className={cn("mt-1 block truncate text-[7px] font-bold", index === active ? "text-primary" : "text-muted-foreground/60")}>{label}</span></div>)}</div>;
}

export default memo(OrderStatusColumn);
