import {
  LayoutDashboard,
  FolderKanban,
  ListTodo,
  Clock,
  Package,
  ShoppingCart,
  Truck,
  DollarSign,
  Users,
  FileText,
  LogOut,
  HardHat,
  Shield,
  SendIcon,
  MapPin,
  BarChart3,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/hooks/useAuth";
import { useRole } from "@/hooks/useRole";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const mainNav = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: FolderKanban },
  { title: "Tasks", url: "/tasks", icon: ListTodo },
  { title: "Time Tracking", url: "/time-tracking", icon: Clock },
  { title: "Workforce", url: "/workforce", icon: Users },
];

const operationsNav = [
  { title: "Inventory", url: "/inventory", icon: Package },
  { title: "Procurement", url: "/procurement", icon: ShoppingCart },
  { title: "Equipment", url: "/equipment", icon: Truck },
  { title: "Site Surveys", url: "/surveys", icon: MapPin },
  { title: "BOQ Manager", url: "/boq", icon: BarChart3 },
];

const financeNav = [
  { title: "Financials", url: "/financials", icon: DollarSign },
  { title: "Clients & Billing", url: "/clients", icon: Users },
  { title: "Documents", url: "/documents", icon: FileText },
  { title: "Submit Inquiry", url: "/inquiries", icon: SendIcon },
];

const adminNav = [
  { title: "Inquiry Management", url: "/admin/inquiries", icon: SendIcon },
  { title: "Role Management", url: "/admin/roles", icon: Shield },
];

function NavSection({ label, items }: { label: string; items: typeof mainNav }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <SidebarGroup>
      {!collapsed && <SidebarGroupLabel className="text-sidebar-muted text-xs uppercase tracking-wider">{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild>
                <NavLink
                  to={item.url}
                  end={item.url === "/"}
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                  activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.title}</span>}
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const { signOut } = useAuth();
  const { isAdmin } = useRole();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary">
          <HardHat className="h-5 w-5 text-sidebar-primary-foreground" />
        </div>
        {!collapsed && (
          <div>
            <h2 className="text-sm font-bold text-sidebar-foreground">MuhleOps</h2>
            <p className="text-xs text-sidebar-muted">Construction Mgmt</p>
          </div>
        )}
      </div>

      <SidebarContent className="px-2 py-2">
        <NavSection label="Overview" items={mainNav} />
        <NavSection label="Operations" items={operationsNav} />
        <NavSection label="Finance & Docs" items={financeNav} />
        {isAdmin && <NavSection label="Admin" items={adminNav} />}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={signOut}
        >
          <LogOut className="mr-2 h-4 w-4" />
          {!collapsed && "Sign Out"}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
