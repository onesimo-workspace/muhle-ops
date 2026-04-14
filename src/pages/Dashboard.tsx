import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { KpiCard } from "@/components/KpiCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import {
  FolderKanban,
  ListTodo,
  Users,
  DollarSign,
  Truck,
  AlertTriangle,
  FileWarning,
  TrendingDown,
  Briefcase,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";

type ExecutiveKpi = {
  active_projects: number;
  over_budget_projects: number;
  total_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  active_employees: number;
  total_equipment: number;
  outstanding_receivables: number;
  outstanding_payables: number;
  compliance_alerts: number;
};

type RecentProject = {
  id: string;
  name: string;
  project_code: string | null;
  status_name: string | null;
  status_color: string | null;
  client_name: string | null;
  budget_estimated: number | null;
};

export default function Dashboard() {
  const [kpi, setKpi] = useState<ExecutiveKpi | null>(null);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [dailyLabourCost, setDailyLabourCost] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const [kpiRes, projectsRes, labourRes] = await Promise.all([
          (supabase.from as any)("v_executive_kpi").select("*").single(),
          supabase.from("v_project_summary").select("*").limit(5),
          (supabase.from as any)("v_daily_labour_cost").select("*").single(),
        ]);

        if (kpiRes.data) {
          setKpi(kpiRes.data as ExecutiveKpi);
        }

        setDailyLabourCost(labourRes.data?.total_labour_cost_today ?? 0);

        setRecentProjects(
          (projectsRes.data ?? []).map((p: Record<string, unknown>) => ({
            id: p.id as string,
            name: p.name as string,
            project_code: p.project_code as string | null,
            status_name: p.status_name as string | null,
            status_color: p.status_color as string | null,
            client_name: p.client_name as string | null,
            budget_estimated: p.budget_estimated as number | null,
          }))
        );
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Overview of operations" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="MuhleOps — Executive Operations Overview" />

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard title="Active Projects" value={kpi?.active_projects ?? 0} icon={FolderKanban} />
        <KpiCard title="Total Tasks" value={kpi?.total_tasks ?? 0} icon={ListTodo} />
        <KpiCard
          title="Overdue Tasks"
          value={kpi?.overdue_tasks ?? 0}
          icon={AlertTriangle}
          trend={kpi?.overdue_tasks ? "down" : "neutral"}
        />
        <KpiCard title="Employees" value={kpi?.active_employees ?? 0} icon={Users} />
        <KpiCard title="Equipment" value={kpi?.total_equipment ?? 0} icon={Truck} />
      </div>

      {/* Financial & Risk KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Labour Cost Today"
          value={`R ${dailyLabourCost.toLocaleString()}`}
          icon={Briefcase}
        />
        <KpiCard
          title="Over Budget Projects"
          value={kpi?.over_budget_projects ?? 0}
          icon={TrendingDown}
          trend={kpi?.over_budget_projects ? "down" : "neutral"}
        />
        <KpiCard
          title="Outstanding Receivables"
          value={`R ${(kpi?.outstanding_receivables ?? 0).toLocaleString()}`}
          icon={DollarSign}
        />
        <KpiCard
          title="Outstanding Payables"
          value={`R ${(kpi?.outstanding_payables ?? 0).toLocaleString()}`}
          icon={DollarSign}
        />
        <KpiCard
          title="Compliance Alerts"
          value={kpi?.compliance_alerts ?? 0}
          icon={FileWarning}
          trend={kpi?.compliance_alerts ? "down" : "neutral"}
        />
      </div>

      {/* Bottom cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Projects</CardTitle>
          </CardHeader>
          <CardContent>
            {recentProjects.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No projects yet.</p>
            ) : (
              <div className="space-y-3">
                {recentProjects.map((p) => (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div>
                      <p className="font-medium text-sm">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.client_name ?? "No client"}</p>
                    </div>
                    {p.status_name && (
                      <StatusBadge label={p.status_name} color={p.status_color ?? undefined} />
                    )}
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "New Project", href: "/projects/new", icon: FolderKanban },
                { label: "New Task", href: "/tasks", icon: ListTodo },
                { label: "Log Time", href: "/time-tracking", icon: DollarSign },
                { label: "View Equipment", href: "/equipment", icon: Truck },
              ].map((action) => (
                <Link
                  key={action.href}
                  to={action.href}
                  className="flex flex-col items-center gap-2 rounded-lg border p-4 hover:bg-muted/50 transition-colors text-center"
                >
                  <action.icon className="h-5 w-5 text-primary" />
                  <span className="text-sm font-medium">{action.label}</span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
