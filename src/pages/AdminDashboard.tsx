import { useNavigate } from "react-router-dom";
import { PageTransition } from "@/components/ui/PageTransition";
import AuroraBackground from "@/components/ui/AuroraBackground";
import OnboardingTour from "@/components/ui/OnboardingTour";
import { lazy, Suspense, useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Package, History, BarChart3, Settings, LogOut, Building2, Box, Users, Truck, FileText, Command, ShoppingCart, Percent, Sparkles, Bot, PanelLeftClose, PanelLeftOpen, Radar, Warehouse, MoreHorizontal, Home, ListFilter, UserRoundCheck, BrainCircuit, Rows3, Scissors, Wrench, Hammer, LifeBuoy, FlaskConical } from "lucide-react";
import ChangelogDialog, { hasUnreadChangelog } from "@/components/admin/ChangelogDialog";
import KeyboardShortcutsDialog from "@/components/admin/KeyboardShortcutsDialog";
import { playClick, playWhoosh } from "@/utils/ambientSounds";
import NotificationCenter from "@/components/NotificationCenter";
import CommandPalette from "@/components/admin/CommandPalette";
import VoiceCommandButton from "@/components/admin/VoiceCommandButton";
import SmartSearch from "@/components/admin/SmartSearch";
import ActivityFeedSidebar from "@/components/admin/ActivityFeedSidebar";
import OnlinePresenceIndicator from "@/components/admin/OnlinePresenceIndicator";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlephLoadingMark, PageSkeleton } from "@/components/ui/PageSkeleton";
import ToolbarWatermark from "@/components/ui/ToolbarWatermark";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGlobalUnreadCount } from "@/hooks/useGlobalUnreadCount";
import { cn } from "@/lib/utils";
import { triggerHapticFeedback } from "@/utils/haptics";
import { canSeePage, resolveVisiblePage } from "@/lib/pageAccess";
const loadHomePage = () => import("@/components/admin/OperationsHomePage");
const OperationsHomePage = lazy(loadHomePage);
const MyWorkPage = lazy(() => import("@/components/admin/MyWorkPage"));
const OperationsIntelligencePage = lazy(() => import("@/components/admin/OperationsIntelligencePage"));
const loadScenarioPlanner = () => import("@/components/admin/ScenarioPlannerPage");
const ScenarioPlannerPage = lazy(loadScenarioPlanner);
import { useWorkspaceDensity } from "@/hooks/useWorkspaceDensity";

// Route-level splitting keeps the dashboard interactive while large workspaces
// (buying, commission, analytics and AI) download only when opened.
const loadOrdersPage = () => import("@/components/orders/OrdersPage");
const loadCompletedPage = () => import("@/components/orders/CompletedPage");
const loadClientCompaniesPage = () => import("@/components/admin/ClientCompaniesPage");
const loadStatsPage = () => import("@/components/admin/StatsPage");
const loadItemsPage = () => import("@/components/admin/ItemsPage");
const loadCustomizableDashboard = () => import("@/components/admin/CustomizableDashboard");
const loadUsersManagementPage = () => import("@/components/admin/UsersManagementPage");
const loadSuppliersPage = () => import("@/components/admin/SuppliersPage");
const loadPOTrackingPage = () => import("@/components/admin/POTrackingPage");
const loadBuyingSheetPage = () => import("@/components/admin/BuyingSheetPage");
const loadCommissionPage = () => import("@/components/admin/CommissionPage");
const loadControlTower = () => import("@/components/admin/OperationsControlTower");
const loadFulfillmentPage = () => import("@/components/admin/FreshDispatchPage");
const loadSharpeningPage = () => import("@/components/admin/SharpeningPage");
const loadRepairsPage = () => import("@/components/admin/RepairsPage");
const loadFabricationPage = () => import("@/components/admin/FabricationPage");
const loadServiceDeskPage = () => import("@/components/admin/ServiceDeskPage");
const loadOrderLabPage = () => import("@/components/admin/OrderLabPage");

const OrdersPage = lazy(loadOrdersPage);
const CompletedPage = lazy(loadCompletedPage);
const ClientCompaniesPage = lazy(loadClientCompaniesPage);
const StatsPage = lazy(loadStatsPage);
const ItemsPage = lazy(loadItemsPage);
const CustomizableDashboard = lazy(loadCustomizableDashboard);
const UsersManagementPage = lazy(loadUsersManagementPage);
const SuppliersPage = lazy(loadSuppliersPage);
const POTrackingPage = lazy(loadPOTrackingPage);
const BuyingSheetPage = lazy(loadBuyingSheetPage);
const CommissionPage = lazy(loadCommissionPage);
const OperationsControlTower = lazy(loadControlTower);
const FulfillmentPage = lazy(loadFulfillmentPage);
const SharpeningPage = lazy(loadSharpeningPage);
const RepairsPage = lazy(loadRepairsPage);
const FabricationPage = lazy(loadFabricationPage);
const ServiceDeskPage = lazy(loadServiceDeskPage);
const OrderLabPage = lazy(loadOrderLabPage);
const FloatingAIChat = lazy(() => import("@/components/admin/FloatingAIChat"));

const WORKSPACE_PREFETCHERS: Record<string, () => Promise<unknown>> = {
  home: loadHomePage,
  "scenario-planner": loadScenarioPlanner,
  orders: loadOrdersPage,
  history: loadCompletedPage,
  clients: loadClientCompaniesPage,
  suppliers: loadSuppliersPage,
  stats: loadStatsPage,
  "po-tracking": loadPOTrackingPage,
  "buying-sheet": loadBuyingSheetPage,
  items: loadItemsPage,
  commission: loadCommissionPage,
  users: loadUsersManagementPage,
  "control-tower": loadControlTower,
  fulfillment: loadFulfillmentPage,
  sharpening: loadSharpeningPage,
  repairs: loadRepairsPage,
  fabrication: loadFabricationPage,
  "service-desk": loadServiceDeskPage,
  "order-lab": loadOrderLabPage,
};

const RAIL_STORAGE_KEY = "aleph:workspace-rail-expanded";
const WORKSPACE_STORAGE_KEY = "aleph:last-workspace";
const RESTORABLE_WORKSPACES = new Set(["home", "my-work", "orders", "fulfillment", "sharpening", "repairs", "fabrication", "service-desk", "order-lab", "scenario-planner", "history", "clients", "suppliers", "stats", "po-tracking", "buying-sheet", "items", "control-tower"]);

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, signOut } = useAuth();
  const [requestedView, setRequestedView] = useState(() => {
    if (typeof window === "undefined") return "orders";
    const requestedView = new URLSearchParams(window.location.search).get("view");
    if (requestedView && RESTORABLE_WORKSPACES.has(requestedView)) return requestedView;
    const savedView = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return savedView && RESTORABLE_WORKSPACES.has(savedView) ? savedView : "orders";
  });
  const [searchTerm] = useState("");
  const [userProfile, setUserProfile] = useState<any>(null);
  const [userRole, setUserRole] = useState<'admin' | 'user'>('user');
  // Pages an admin has hidden from this user. null = not loaded yet.
  const [hiddenPages, setHiddenPages] = useState<Set<string> | null>(null);
  const [roleReady, setRoleReady] = useState(false);
  const [accessError, setAccessError] = useState("");
  const accessRef = useRef<{ hidden: Set<string>; isAdmin: boolean }>({ hidden: new Set(), isAdmin: false });
  const [loading, setLoading] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [hasNewChangelog, setHasNewChangelog] = useState(false);
  const [railExpanded, setRailExpanded] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem(RAIL_STORAGE_KEY) !== "false";
  });
  const [railQuery, setRailQuery] = useState("");
  const isMobile = useIsMobile();
  const { density, cycleDensity } = useWorkspaceDensity();
  const headerRef = useRef<HTMLElement | null>(null);
  const contentScrollRef = useRef<HTMLElement | null>(null);
  const workspaceScrollPositions = useRef<Record<string, number>>({});
  const [headerHeight, setHeaderHeight] = useState(72);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const updateHeaderHeight = () => setHeaderHeight(header.getBoundingClientRect().height);

    updateHeaderHeight();
    const observer = new ResizeObserver(updateHeaderHeight);
    observer.observe(header);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(RAIL_STORAGE_KEY, String(railExpanded));
  }, [railExpanded]);

  useEffect(() => {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, requestedView);
    const scroller = contentScrollRef.current;
    if (!scroller) return;

    const animationFrame = window.requestAnimationFrame(() => {
      scroller.scrollTop = workspaceScrollPositions.current[requestedView] ?? 0;
    });

    return () => {
      window.cancelAnimationFrame(animationFrame);
      workspaceScrollPositions.current[requestedView] = scroller.scrollTop;
    };
  }, [requestedView]);

  useEffect(() => { setHasNewChangelog(hasUnreadChangelog()); }, []);
  const { unreadOrderUpdates, pendingOrdersCount } = useGlobalUnreadCount();
  useEffect(() => {
    if (user) {
      fetchUserProfile();
      fetchUserRole();
      void fetchPageAccess();
    }
  }, [user]);

  const fetchPageAccess = async () => {
    if (!user) return;
    const { data, error } = await (supabase as any).from("user_hidden_pages").select("page").eq("user_id", user.id);
    if (error) { setAccessError(error.message); return; }
    setAccessError("");
    setHiddenPages(new Set(((data as { page: string }[]) || []).map((row) => row.page)));
  };

  // Guarded navigation: a hidden page is never opened, whichever shortcut asked for it.
  const setActiveView = useCallback((view: string) => {
    const { hidden, isAdmin } = accessRef.current;
    if (!canSeePage(view, hidden, isAdmin)) {
      toast({ title: "Page not available", description: "An admin has hidden this page for your account." });
      return;
    }
    setRequestedView(view);
  }, [toast]);

  const fetchUserProfile = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (error) {
        console.error('Error fetching profile:', error);
        return;
      }
      setUserProfile(data);
    } catch (error) {
      console.error('Unexpected error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserRole = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (error) {
        console.error('Error fetching user role:', error);
        return;
      }
      
      if (data) {
        setUserRole(data.role);
      }
    } catch (error) {
      console.error('Unexpected error fetching user role:', error);
    } finally {
      setRoleReady(true);
    }
  };

  const handleLogout = async () => {
    await signOut();
    toast({
      title: "Logged out",
      description: "You have been successfully logged out."
    });
    navigate("/");
  };

  // Cross-workspace navigation events used by operational panels.
  useEffect(() => {
    const handleSetActiveView = (event: Event) => {
      const view = String((event as CustomEvent<string>).detail || "").trim();
      if (view) setActiveView(view);
    };
    const openCommand = () => setCommandOpen(true);
    window.addEventListener("setActiveView", handleSetActiveView);
    window.addEventListener("aleph:open-command", openCommand);
    return () => { window.removeEventListener("setActiveView", handleSetActiveView); window.removeEventListener("aleph:open-command", openCommand); };
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl+K opens actions and Cmd/Ctrl+\ toggles the rail.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandOpen(prev => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setRailExpanded(prev => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleCommandAction = useCallback((action: string) => {
    switch (action) {
      case "create-order":
        setActiveView("orders");
        break;
      case "settings":
        navigate("/settings");
        break;
      case "logout":
        handleLogout();
        break;
      case "toggle-voice":
        // Voice toggle handled by the button itself
        break;
    }
  }, [navigate]);

  const handleVoiceCommand = useCallback((command: string) => {
    const [type, target] = command.split(":");
    if (type === "navigate") {
      setActiveView(target);
    } else if (type === "action") {
      handleCommandAction(target);
    }
  }, [handleCommandAction]);

  const prefetchWorkspace = useCallback((view: string) => {
    void WORKSPACE_PREFETCHERS[view]?.();
  }, []);

  const isAdmin = userRole === 'admin';
  const canEditCommission = isAdmin || !!userProfile?.can_edit_commission;
  const hiddenSet = hiddenPages ?? new Set<string>();
  accessRef.current = { hidden: hiddenSet, isAdmin };

  const allNavItems = [
    { id: "home", label: "Today", icon: Home, badge: 0 },
    { id: "my-work", label: "My Work", icon: UserRoundCheck, badge: 0 },
    { id: "orders", label: "Orders", icon: Package, badge: pendingOrdersCount },
    { id: "fulfillment", label: "Delivery & Collection", icon: Warehouse, badge: 0 },
    { id: "sharpening", label: "Sharpening", icon: Scissors, badge: 0 },
    { id: "repairs", label: "Repairs", icon: Wrench, badge: 0 },
    { id: "fabrication", label: "Fabrication", icon: Hammer, badge: 0 },
    { id: "service-desk", label: "Assets & Service", icon: LifeBuoy, badge: 0 },
    { id: "order-lab", label: "Order Lab", icon: FlaskConical, badge: 0 },
    { id: "scenario-planner", label: "Scenario Planner", icon: BrainCircuit, badge: 0 },
    { id: "buying-sheet", label: "Buying", icon: ShoppingCart, badge: 0 },
    { id: "control-tower", label: "Control Tower", icon: Radar, badge: 0 },
    { id: "history", label: "History", icon: History, badge: unreadOrderUpdates },
    { id: "clients", label: "Clients", icon: Building2, badge: 0 },
    { id: "suppliers", label: "Suppliers", icon: Truck, badge: 0 },
    { id: "po-tracking", label: "PO Tracking", icon: FileText, badge: 0 },
    { id: "items", label: "Items", icon: Box, badge: 0 },
    { id: "stats", label: "Stats", icon: BarChart3, badge: 0 },
    ...(canEditCommission ? [{ id: "commission", label: "Commission", icon: Percent, badge: 0 }] : []),
    ...(isAdmin ? [{ id: "users", label: "Users", icon: Users, badge: 0 }] : []),
  ].filter((item) => canSeePage(item.id, hiddenSet, isAdmin));
  const activeView = resolveVisiblePage(requestedView, allNavItems.map((item) => item.id), hiddenSet, isAdmin) ?? "";
  const primaryIds = new Set(["home", "my-work", "orders", "fulfillment", "sharpening", "repairs", "fabrication", "service-desk", "order-lab", "buying-sheet", "control-tower", "history"]);
  const navItems = allNavItems.filter((item) => primaryIds.has(item.id));
  const filteredNavItems = railQuery.trim()
    ? allNavItems.filter((item) => item.label.toLowerCase().includes(railQuery.trim().toLowerCase()))
    : navItems;
  const mobilePrimaryIds = new Set(["home", "my-work", "orders", "fulfillment"]);
  const mobilePrimaryNav = allNavItems.filter((item) => mobilePrimaryIds.has(item.id));
  const mobileMoreNav = allNavItems.filter((item) => !mobilePrimaryIds.has(item.id));

  if (accessError) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <p role="alert" className="text-sm text-destructive">Could not check which pages your account can open: {accessError}</p>
        <Button onClick={() => void fetchPageAccess()}>Try again</Button>
      </div>
    );
  }

  if (loading || !roleReady || hiddenPages === null) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <AlephLoadingMark label="Opening Aleph" />
      </div>
    );
  }

  return (
    <div
      className="app-shell h-[100dvh] min-h-0 w-full flex flex-col bg-background overflow-hidden relative"
      style={{ "--aleph-header-height": `${headerHeight}px` } as any}
    >
      <AuroraBackground />
      {/* Modern Top Navigation Bar */}
      <header ref={headerRef} className="aleph-topbar relative z-50 w-full shrink-0 border-b shadow-soft">
        <ToolbarWatermark />
        <div className="ribbon-bar" aria-hidden />
        <div className="w-full px-2 sm:px-3 py-2 sm:py-3">
          {/* Top row: Logo/Home, Search, Actions */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Home/Brand */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setActiveView("home")}
              onPointerEnter={() => prefetchWorkspace("home")}
              onFocus={() => prefetchWorkspace("home")}
              className="aleph-home-button shrink-0 h-12 w-12 sm:h-14 sm:w-14 p-1.5 bg-transparent hover:bg-transparent focus:bg-transparent active:bg-transparent border-0 shadow-none ring-0 outline-none hover:shadow-none focus:shadow-none focus-visible:ring-0 focus-visible:outline-none"
              data-tour="home"
              title="Home"
            >
              <img
                src="/lovable-uploads/e1088147-889e-43f6-bdf0-271189b88913.png"
                alt="Aleph"
                className="h-full w-full object-contain"
              />
            </Button>

            {/* Smart Search bar - grows to fill space */}
            <div className="flex-1 min-w-0" data-tour="search">
              <SmartSearch
                onNavigate={(view) => setActiveView(view)}
                className="aleph-smart-search"
              />
            </div>

            {/* Right side actions */}
            <div className="flex items-center gap-1">
              <div className="hidden sm:block"><OnlinePresenceIndicator currentView={activeView} /></div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => window.dispatchEvent(new CustomEvent("aleph:toggle-ai"))}
                className="relative rounded-xl text-primary hover:bg-primary/10"
                title="Open Aleph AI"
                aria-label="Open Aleph AI assistant"
              >
                <Bot className="h-[19px] w-[19px]" />
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-2 ring-background" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCommandOpen(true)}
                className="hidden sm:flex rounded-xl text-muted-foreground hover:text-foreground"
                title="Command Palette (⌘K)"
              >
                <Command className="h-[18px] w-[18px]" />
              </Button>
              <NotificationCenter
                onNavigateToOrder={(orderId) => {
                  setActiveView("orders");
                  window.sessionStorage.setItem("aleph:open-order", orderId);
                  window.setTimeout(() => window.dispatchEvent(new CustomEvent("aleph:open-order", { detail: orderId })), 80);
                }}
                data-tour="notifications"
              />
              <Button variant="ghost" size="icon" onClick={cycleDensity} className="hidden sm:inline-flex rounded-xl text-muted-foreground hover:text-foreground" title={`Density: ${density}. Click for the next mode.`} aria-label={`Workspace density ${density}`}><Rows3 className="h-[18px] w-[18px]" /></Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/settings")}
                className="hidden sm:inline-flex rounded-xl text-muted-foreground hover:text-foreground"
              >
                <Settings className="h-[18px] w-[18px]" />
              </Button>
              <Button
                variant="ghost"
                size={isMobile ? "icon" : "default"}
                onClick={handleLogout}
                className="hidden sm:inline-flex rounded-xl text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-[18px] w-[18px]" />
                {!isMobile && <span className="ml-2 text-sm">Logout</span>}
              </Button>
            </div>
          </div>

          {/* Navigation Tabs - Hidden on mobile, shown on tablet+ */}
          <nav className="hidden sm:flex lg:hidden flex-wrap items-center gap-0.5 sm:gap-1 mt-2 sm:mt-3 -mb-3 overflow-hidden pb-px">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    playClick();
                    setActiveView(item.id);
                  }}
                  onPointerEnter={() => prefetchWorkspace(item.id)}
                  onFocus={() => prefetchWorkspace(item.id)}
                  data-tour={`nav-${item.id}`}
                  className={cn(
                    "relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold rounded-t-xl transition-all duration-200 whitespace-nowrap active:scale-[0.97]",
                    "border-b-[3px] -mb-[2px]",
                    isActive
                      ? "bg-primary/10 border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                  )}
                >
                  <div className="relative">
                    <item.icon className="h-4 w-4" />
                    {item.badge > 0 && (
                      <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold bg-primary text-primary-foreground rounded-full px-1">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </div>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* The application frame is viewport-locked. Only the active page canvas
          (or an Orders Board column) owns vertical scrolling. */}
      <div className="aleph-shell-workspace flex min-h-0 w-full flex-1 items-stretch overflow-hidden">
        <aside
          id="aleph-workspace-navigation"
          data-expanded={railExpanded}
          className="aleph-workspace-rail fixed left-0 z-40 hidden shrink-0 flex-col overflow-hidden border-r border-border/55 bg-card/95 px-1.5 py-4 backdrop-blur-xl lg:flex"
          style={{ top: headerHeight, height: `calc(100dvh - ${headerHeight}px - 8px)`, width: railExpanded ? 248 : 56 }}
        >
          <div className="relative flex h-full w-[248px] shrink-0 flex-col">
            <div className="aleph-rail-head mb-3 flex h-12 shrink-0 items-center gap-2 px-0.5">
              <button
                type="button"
                onClick={() => setRailExpanded(prev => !prev)}
                className="aleph-rail-toggle flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/50 text-muted-foreground hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                aria-expanded={railExpanded}
                aria-controls="aleph-workspace-navigation"
                title={`${railExpanded ? "Collapse" : "Expand"} control centre (Ctrl+\\)`}
              >
                <span className="relative flex h-4 w-4 items-center justify-center">
                  <PanelLeftClose className={cn("h-4 w-4 transition-opacity duration-200", railExpanded ? "opacity-100" : "opacity-0")} />
                  <PanelLeftOpen className={cn("absolute h-4 w-4 transition-opacity duration-200", railExpanded ? "opacity-0" : "opacity-100")} />
                </span>
                <span className="sr-only">{railExpanded ? "Collapse" : "Expand"} control centre</span>
              </button>
              <div className={cn("aleph-rail-copy min-w-0 whitespace-nowrap transition-opacity duration-200", railExpanded ? "opacity-100" : "opacity-0")}>
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary">Control centre</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Your live workspaces</p>
              </div>
            </div>

          <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-1" aria-label="Workspace navigation">
            {filteredNavItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(event) => { playClick(); setActiveView(item.id); event.currentTarget.blur(); }}
                  onPointerEnter={() => prefetchWorkspace(item.id)}
                  onFocus={() => prefetchWorkspace(item.id)}
                  title={railExpanded ? undefined : item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "aleph-rail-item relative flex w-full items-center gap-3 overflow-hidden rounded-2xl px-1.5 py-2.5 text-left text-sm font-bold",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-[0_14px_30px_-18px_hsl(var(--primary))]"
                      : "text-muted-foreground hover:bg-primary/8 hover:text-foreground",
                  )}
                >
                  <span className={cn("relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", isActive ? "bg-white/15" : "bg-muted/70")}>
                    <item.icon className="h-[18px] w-[18px]" />
                    {!railExpanded && item.badge > 0 && <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-card" />}
                  </span>
                  <span className={cn("aleph-rail-label min-w-0 flex-1 truncate transition-opacity duration-200", railExpanded ? "opacity-100" : "opacity-0")}>{item.label}</span>
                  {item.badge > 0 && (
                    <span className={cn("min-w-5 rounded-full px-1.5 py-0.5 text-center text-[9px] font-black transition-opacity duration-200", railExpanded ? "opacity-100" : "opacity-0", isActive ? "bg-white/20 text-white" : "bg-primary/10 text-primary")}> 
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
            {filteredNavItems.length === 0 && railExpanded && (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-5 text-center text-xs font-semibold text-muted-foreground">
                No workspace matches “{railQuery}”
              </div>
            )}
          </nav>

          <div className="mt-3 shrink-0 space-y-1 border-t border-border/55 pt-3">
            <button type="button" onClick={() => setMobileMoreOpen(true)} title={railExpanded ? undefined : "More tools"} className="aleph-rail-footer-action flex w-full items-center gap-3 rounded-2xl px-1.5 py-2 text-sm font-bold text-muted-foreground hover:bg-primary/8 hover:text-foreground">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted/70"><MoreHorizontal className="h-[18px] w-[18px]" /></span>
              <span className={cn("aleph-rail-label min-w-0 flex-1 text-left transition-opacity duration-200", railExpanded ? "opacity-100" : "opacity-0")}>More tools</span>
            </button>
            <button type="button" onClick={() => navigate('/settings')} title={railExpanded ? undefined : "Preferences"} className="aleph-rail-footer-action flex w-full items-center gap-3 rounded-2xl px-1.5 py-2 text-sm font-bold text-muted-foreground hover:bg-primary/8 hover:text-foreground">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted/70"><Settings className="h-[18px] w-[18px]" /></span>
              <span className={cn("aleph-rail-label min-w-0 flex-1 text-left transition-opacity duration-200", railExpanded ? "opacity-100" : "opacity-0")}>Preferences</span>
            </button>
          </div>
          </div>
        </aside>
        <main ref={contentScrollRef} className={cn("aleph-content-scroll h-full min-h-0 min-w-0 flex-1 w-full overflow-x-hidden overflow-y-auto pb-24 sm:pb-0", railExpanded ? "lg:ml-[248px]" : "lg:ml-[56px]")}>


          <div
            className={cn(
              "app-page-stage w-full px-2.5 sm:px-5 lg:px-6 py-3 sm:py-6",
              activeView === "orders" || activeView === "history" ? "max-w-none" : "max-w-[1480px] mx-auto"
            )}
          >
            <Suspense fallback={<PageSkeleton variant="table" />}>
            <PageTransition viewKey={activeView}>
              {!activeView && <p className="py-16 text-center text-sm text-muted-foreground">No pages are available for your account. Ask an admin to give you access.</p>}
              {activeView === "home" && <OperationsHomePage onNavigate={(view) => setActiveView(view)} userName={userProfile?.full_name} />}
              {activeView === "my-work" && <MyWorkPage onNavigate={(view) => setActiveView(view)} />}
              {activeView === "orders" && <OrdersPage isAdmin={true} searchTerm={searchTerm} />}
              {activeView === "fulfillment" && <FulfillmentPage />}
              {activeView === "sharpening" && <SharpeningPage />}
              {activeView === "repairs" && <RepairsPage />}
              {activeView === "fabrication" && <FabricationPage />}
              {activeView === "service-desk" && <ServiceDeskPage />}
              {activeView === "order-lab" && <OrderLabPage onOpenOrder={(orderId) => { setActiveView("orders"); window.sessionStorage.setItem("aleph:open-order", orderId); window.setTimeout(() => window.dispatchEvent(new CustomEvent("aleph:open-order", { detail: orderId })), 80); }} />}
              {activeView === "scenario-planner" && <ScenarioPlannerPage onNavigate={setActiveView} />}
              {activeView === "history" && <CompletedPage isAdmin={true} searchTerm={searchTerm} />}
              {activeView === "clients" && <ClientCompaniesPage />}
              {activeView === "suppliers" && <SuppliersPage />}
              {activeView === "po-tracking" && <POTrackingPage />}
              {activeView === "items" && <ItemsPage />}
              {activeView === "buying-sheet" && <BuyingSheetPage />}
              {activeView === "commission" && <CommissionPage />}
              {activeView === "users" && isAdmin && <UsersManagementPage />}
              {activeView === "stats" && <StatsPage />}
              {activeView === "control-tower" && <OperationsControlTower />}
              {activeView === "intelligence" && <OperationsIntelligencePage onNavigate={(view) => setActiveView(view)} />}
            </PageTransition>
            </Suspense>
          </div>
        </main>

        {/* Activity Feed Sidebar - desktop only */}
        <ActivityFeedSidebar />
      </div>

      {/* Mobile Bottom Navigation — four primary workspaces + a More sheet.
          This avoids the old horizontally scrolling desktop-style nav on phones. */}
      <nav className="aleph-mobile-nav fixed bottom-0 left-0 right-0 z-50 border-t sm:hidden safe-area-bottom">
        <div className="grid grid-cols-5 items-stretch gap-1 px-2 py-1.5">
          {mobilePrimaryNav.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  triggerHapticFeedback('light');
                  playClick();
                  setActiveView(item.id);
                }}
                onPointerDown={() => prefetchWorkspace(item.id)}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 transition-all duration-200",
                  isActive ? "bg-primary/10 text-primary" : "text-muted-foreground active:scale-95 active:bg-muted"
                )}
              >
                <div className="relative">
                  <item.icon className={cn("h-5 w-5", isActive && "stroke-[2.5]")} />
                  {item.badge > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="max-w-full truncate text-[9px] font-bold">{item.label === "Delivery & Collection" ? "Dispatch" : item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => { triggerHapticFeedback('light'); setMobileMoreOpen(true); }}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-muted-foreground transition-all active:scale-95 active:bg-muted",
              mobileMoreNav.some((item) => item.id === activeView) && "bg-primary/10 text-primary"
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[9px] font-bold">More</span>
          </button>
        </div>
      </nav>

      <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <SheetContent side="bottom" className="max-h-[82dvh] overflow-y-auto rounded-t-[28px] border-t border-border/70 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
          <SheetHeader className="text-left">
            <SheetTitle>More tools</SheetTitle>
          </SheetHeader>
          <div className="mt-4 grid grid-cols-3 gap-2">
{canSeePage("home", hiddenSet, isAdmin) &&             <button
              onClick={() => { setActiveView("home"); setMobileMoreOpen(false); }}
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-border/60 bg-muted/25 p-3 text-center font-bold text-foreground active:scale-[0.98]"
            >
              <Home className="h-5 w-5 text-primary" />
              <span className="text-xs">Home</span>
            </button>}
            {mobileMoreNav.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  triggerHapticFeedback('light');
                  playClick();
                  setActiveView(item.id);
                  setMobileMoreOpen(false);
                }}
                onPointerDown={() => prefetchWorkspace(item.id)}
                className={cn(
                  "relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center font-bold active:scale-[0.98]",
                  activeView === item.id ? "border-primary/30 bg-primary/10 text-primary" : "border-border/60 bg-muted/25 text-foreground"
                )}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-xs leading-tight">{item.label}</span>
                {item.badge > 0 && <Badge className="absolute right-2 top-2 h-5 min-w-5 px-1 text-[9px]">{item.badge > 99 ? "99+" : item.badge}</Badge>}
              </button>
            ))}
            <button onClick={() => { navigate('/settings'); setMobileMoreOpen(false); }} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-border/60 bg-muted/25 p-3 text-center font-bold active:scale-[0.98]">
              <Settings className="h-5 w-5 text-primary" /><span className="text-xs">Preferences</span>
            </button>
            <button onClick={() => { void handleLogout(); setMobileMoreOpen(false); }} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/5 p-3 text-center font-bold text-destructive active:scale-[0.98]">
              <LogOut className="h-5 w-5" /><span className="text-xs">Log out</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Command Palette */}
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onNavigate={(view) => setActiveView(view)}
        onAction={handleCommandAction}
        isAdmin={isAdmin}
        hiddenPages={hiddenSet}
      />

      {/* Floating AI Chat */}
      <Suspense fallback={null}><FloatingAIChat /></Suspense>

      {/* Changelog */}
      <ChangelogDialog open={changelogOpen} onOpenChange={setChangelogOpen} />

      {/* Keyboard shortcuts (press ?) */}
      <KeyboardShortcutsDialog onNavigate={(view) => setActiveView(view)} />

      {/* Onboarding Tour */}
      <OnboardingTour />
    </div>
  );
};

export default AdminDashboard;
