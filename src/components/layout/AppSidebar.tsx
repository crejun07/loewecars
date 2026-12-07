import { LayoutDashboard, Users, ClipboardList, ShoppingCart, Car, Wrench, Package, FileText, LogOut, Settings, History, MessageSquare, BookOpen, Calendar as CalendarIcon, CheckSquare, Gavel, Scale, HelpCircle, Download, Sparkles, Mail, Shield } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import logoMark from "@/assets/logo-mark.png";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions, type Workspace } from "@/hooks/usePermissions";
import { useChatNotifications } from "@/hooks/useChatNotifications";
import { NotificationSettings } from "@/components/layout/NotificationSettings";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const items: { title: string; url: string; icon: any; ws: Workspace }[] = [
  { title: "Panel", url: "/", icon: LayoutDashboard, ws: "dashboard" },
  { title: "Agenda", url: "/agenda", icon: CalendarIcon, ws: "dashboard" },
  { title: "Tareas", url: "/tasks", icon: CheckSquare, ws: "dashboard" },
  { title: "Clientes", url: "/clients", icon: Users, ws: "clients" },
  { title: "Tasaciones", url: "/appraisals", icon: ClipboardList, ws: "appraisals" },
  { title: "Ventas", url: "/sales", icon: ShoppingCart, ws: "sales" },
  { title: "Stock", url: "/stock", icon: Car, ws: "stock" },
  { title: "Subastas", url: "/auctions", icon: Gavel, ws: "stock" },
  { title: "Taller", url: "/workshop", icon: Wrench, ws: "workshop" },
  { title: "Recambios", url: "/spare-parts", icon: Package, ws: "spare-parts" },
  { title: "Reclamaciones", url: "/claims", icon: Scale, ws: "claims" },
  { title: "Catálogo", url: "/catalog", icon: BookOpen, ws: "stock" },
  { title: "Informe ITV", url: "/itv-report", icon: Shield, ws: "dashboard" },
  { title: "Informes", url: "/reports", icon: FileText, ws: "reports" },
  { title: "Historial", url: "/history", icon: History, ws: "history" },
  { title: "Ajustes", url: "/settings", icon: Settings, ws: "settings" },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { canView, isInformatica } = usePermissions();
  const { unreadTotal } = useChatNotifications();
  const { canInstall, promptInstall } = useInstallPrompt();
  const visibleItems = items.filter((it) => it.ws === "dashboard" || canView(it.ws));

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="px-3 py-4">
        <div className="flex items-center gap-2 px-1">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-md bg-primary p-1 shadow-sm">
            <img src={logoMark} alt="LoeweCars" className="h-full w-full object-contain" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-sidebar-foreground">Loewe Cars</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Gestión Concesionario</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Espacio de trabajo</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleItems.map((item) => {
                const active =
                  item.url === "/"
                    ? location.pathname === "/"
                    : location.pathname.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={active}>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent"
                        activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
              {/* Chat — visible para todos */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location.pathname.startsWith("/chat")}>
                  <NavLink
                    to="/chat"
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent"
                    activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  >
                    <div className="relative">
                      <MessageSquare className="h-4 w-4 shrink-0" />
                      {unreadTotal > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-medium text-primary-foreground">
                          {unreadTotal > 9 ? "9+" : unreadTotal}
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <span className="flex-1 flex items-center justify-between">
                        <span>Chat</span>
                        {unreadTotal > 0 && (
                          <span className="rounded-full bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5">
                            {unreadTotal}
                          </span>
                        )}
                      </span>
                    )}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {isInformatica && (
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location.pathname.startsWith("/assistant")}>
                  <NavLink
                    to="/assistant"
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent"
                    activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Asistente IA</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}
              {isInformatica && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={location.pathname.startsWith("/email")}>
                    <NavLink
                      to="/email"
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent"
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    >
                      <Mail className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>Correo</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location.pathname.startsWith("/help")}>
                  <NavLink
                    to="/help"
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent"
                    activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  >
                    <HelpCircle className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Ayuda</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <NotificationSettings collapsed={collapsed} />
        <SidebarMenu>
          {canInstall && (
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => promptInstall()}
                title="Instalar la app en este dispositivo"
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-primary hover:bg-sidebar-accent"
              >
                <Download className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Instalar app</span>}
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {!collapsed && user?.email && (
            <div className="truncate px-2 py-1 text-[11px] text-muted-foreground" title={user.email}>
              {user.email}
            </div>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => signOut()} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent">
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Cerrar sesión</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}