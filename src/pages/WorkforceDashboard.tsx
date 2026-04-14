import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard } from "@/components/KpiCard";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { Users, Clock, AlertTriangle, DollarSign, CalendarDays } from "lucide-react";
import { WorkforceCalendar } from "@/components/workforce/WorkforceCalendar";

type WorkforceRow = {
  employee_id: string;
  employee_name: string;
  position: string | null;
  hourly_rate: number | null;
  hours_today: number;
  hours_week: number;
  current_project: string | null;
  status: string;
};

type ProjectLabourRow = {
  project_id: string;
  project_name: string;
  workers_today: number;
  total_hours_today: number;
  labour_cost_today: number;
  total_labour_cost: number;
};

export default function WorkforceDashboard() {
  const [workforce, setWorkforce] = useState<WorkforceRow[]>([]);
  const [projectLabour, setProjectLabour] = useState<ProjectLabourRow[]>([]);
  const [dailyCost, setDailyCost] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [wfRes, plRes, dcRes] = await Promise.all([
        (supabase.from as any)("v_workforce_status").select("*"),
        (supabase.from as any)("v_project_labour_summary").select("*"),
        (supabase.from as any)("v_daily_labour_cost").select("*").single(),
      ]);
      setWorkforce((wfRes.data ?? []) as WorkforceRow[]);
      setProjectLabour((plRes.data ?? []) as ProjectLabourRow[]);
      setDailyCost(dcRes.data?.total_labour_cost_today ?? 0);
    } catch (err) {
      console.error("Workforce load error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const missingEntries = workforce.filter(w => w.status === "Missing Entry");
  const activeWorkers = workforce.filter(w => w.status === "Active").length;
  const totalHoursToday = workforce.reduce((sum, w) => sum + w.hours_today, 0);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Active":
        return <Badge className="bg-success/10 text-success border-success/20">Active</Badge>;
      case "Missing Entry":
        return <Badge className="bg-destructive/10 text-destructive border-destructive/20">Missing Entry</Badge>;
      default:
        return <Badge variant="secondary">Off Duty</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Workforce Monitoring" description="Daily workforce operations overview" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workforce Monitoring"
        description="Daily workforce operations overview"
        breadcrumbs={[{ label: "Workforce" }]}
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Active Workers Today" value={activeWorkers} icon={Users} />
        <KpiCard title="Total Hours Today" value={totalHoursToday.toFixed(1)} icon={Clock} />
        <KpiCard
          title="Missing Entries"
          value={missingEntries.length}
          icon={AlertTriangle}
          trend={missingEntries.length > 0 ? "down" : "neutral"}
        />
        <KpiCard title="Labour Cost Today" value={`R ${dailyCost.toLocaleString()}`} icon={DollarSign} />
      </div>

      {/* Missing Entries Alert */}
      {missingEntries.length > 0 && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Employees Missing Time Entries Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {missingEntries.map((e) => (
                <Badge key={e.employee_id} variant="outline" className="border-destructive/30 text-destructive">
                  {e.employee_name}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="status" className="space-y-4">
        <TabsList>
          <TabsTrigger value="status">
            <Users className="mr-2 h-4 w-4" /> Workforce Status
          </TabsTrigger>
          <TabsTrigger value="projects">
            <DollarSign className="mr-2 h-4 w-4" /> Project Labour
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarDays className="mr-2 h-4 w-4" /> Timeline
          </TabsTrigger>
        </TabsList>

        {/* Workforce Status Table */}
        <TabsContent value="status">
          <Card>
            <CardContent className="pt-6">
              <div className="rounded-lg border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Position</TableHead>
                      <TableHead className="text-right">Hours Today</TableHead>
                      <TableHead className="text-right">Hours This Week</TableHead>
                      <TableHead>Current Project</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workforce.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                          No employees found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      workforce.map((w) => (
                        <TableRow key={w.employee_id}>
                          <TableCell className="font-medium">{w.employee_name}</TableCell>
                          <TableCell className="text-muted-foreground">{w.position ?? "—"}</TableCell>
                          <TableCell className="text-right">{w.hours_today}</TableCell>
                          <TableCell className="text-right">{w.hours_week}</TableCell>
                          <TableCell>{w.current_project ?? "—"}</TableCell>
                          <TableCell>{getStatusBadge(w.status)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Project Labour Summary */}
        <TabsContent value="projects">
          <Card>
            <CardContent className="pt-6">
              <div className="rounded-lg border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead className="text-right">Workers Today</TableHead>
                      <TableHead className="text-right">Total Hours Today</TableHead>
                      <TableHead className="text-right">Labour Cost Today</TableHead>
                      <TableHead className="text-right">Total Labour Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projectLabour.filter(p => p.workers_today > 0 || p.total_labour_cost > 0).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                          No labour data yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      projectLabour
                        .filter(p => p.workers_today > 0 || p.total_labour_cost > 0)
                        .map((p) => (
                          <TableRow key={p.project_id}>
                            <TableCell className="font-medium">{p.project_name}</TableCell>
                            <TableCell className="text-right">{p.workers_today}</TableCell>
                            <TableCell className="text-right">{p.total_hours_today}</TableCell>
                            <TableCell className="text-right">R {p.labour_cost_today.toLocaleString()}</TableCell>
                            <TableCell className="text-right">R {p.total_labour_cost.toLocaleString()}</TableCell>
                          </TableRow>
                        ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Calendar Timeline */}
        <TabsContent value="calendar">
          <WorkforceCalendar />
        </TabsContent>
      </Tabs>
    </div>
  );
}
