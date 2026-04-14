import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/KpiCard";
import { supabase } from "@/integrations/supabase/client";
import { Clock, DollarSign, FolderKanban, TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { format, startOfWeek, endOfWeek, subWeeks, addWeeks, eachWeekOfInterval } from "date-fns";

type EmployeeProfile = {
  employee_id: string;
  employee_name: string;
  hourly_rate: number;
  hours_this_month: number;
  overtime_this_month: number;
  projects_count: number;
  total_labour_cost: number;
};

type WeeklyData = { week: string; hours: number; overtime: number };

export default function EmployeeHistory() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyData[]>([]);
  const [projects, setProjects] = useState<{ name: string; hours: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: histData } = await (supabase.from as any)("v_employee_work_history")
        .select("*")
        .eq("employee_id", id)
        .single();

      if (histData) setProfile(histData as EmployeeProfile);

      // Weekly hours for last 8 weeks
      const now = new Date();
      const eightWeeksAgo = subWeeks(now, 8);
      const { data: entries } = await supabase
        .from("time_entries")
        .select("date_logged, hours_worked, overtime_hours")
        .eq("employee_id", id)
        .gte("date_logged", format(eightWeeksAgo, "yyyy-MM-dd"))
        .eq("is_archived", false);

      if (entries) {
        const weeks = eachWeekOfInterval(
          { start: eightWeeksAgo, end: now },
          { weekStartsOn: 1 }
        );
        const weeklyMap: WeeklyData[] = weeks.map((ws) => {
          const we = endOfWeek(ws, { weekStartsOn: 1 });
          const weekEntries = entries.filter((e) => {
            const d = new Date(e.date_logged);
            return d >= ws && d <= we;
          });
          return {
            week: format(ws, "dd MMM"),
            hours: weekEntries.reduce((s, e) => s + (e.hours_worked as number), 0),
            overtime: weekEntries.reduce((s, e) => s + ((e.overtime_hours as number) ?? 0), 0),
          };
        });
        setWeeklyData(weeklyMap);
      }

      // Projects worked on
      const { data: projData } = await supabase
        .from("time_entries")
        .select("projects!inner(name), hours_worked")
        .eq("employee_id", id)
        .eq("is_archived", false);

      if (projData) {
        const projMap = new Map<string, number>();
        projData.forEach((r: Record<string, unknown>) => {
          const proj = r.projects as Record<string, unknown>;
          const name = proj.name as string;
          projMap.set(name, (projMap.get(name) ?? 0) + (r.hours_worked as number));
        });
        setProjects(Array.from(projMap, ([name, hours]) => ({ name, hours })));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Employee History" description="Loading..." />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6">
        <PageHeader title="Employee Not Found" description="" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={profile.employee_name}
        description="Work history and labour metrics"
        breadcrumbs={[
          { label: "Workforce", href: "/workforce" },
          { label: profile.employee_name },
        ]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Hours This Month" value={profile.hours_this_month} icon={Clock} />
        <KpiCard title="Overtime This Month" value={profile.overtime_this_month} icon={TrendingUp} />
        <KpiCard title="Projects Worked On" value={profile.projects_count} icon={FolderKanban} />
        <KpiCard title="Total Labour Cost" value={`R ${profile.total_labour_cost.toLocaleString()}`} icon={DollarSign} />
      </div>

      {/* Weekly Hours Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Weekly Hours (Last 8 Weeks)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="week" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Bar dataKey="hours" name="Regular Hours" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overtime" name="Overtime" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Projects Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Projects Worked On</CardTitle>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No project data yet.</p>
          ) : (
            <div className="space-y-3">
              {projects.map((p) => (
                <div key={p.name} className="flex items-center justify-between rounded-lg border p-3">
                  <span className="font-medium text-sm">{p.name}</span>
                  <span className="text-sm text-muted-foreground">{p.hours.toFixed(1)} hours</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
