import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { TimeEntryDialog } from "@/components/workforce/TimeEntryDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type TimeRow = {
  id: string;
  date_logged: string;
  hours_worked: number;
  overtime_hours: number;
  employee_name: string | null;
  project_name: string | null;
  task_title: string | null;
  status: string;
  notes: string | null;
};

const PAGE_SIZE = 10;

export default function TimeTracking() {
  const { toast } = useToast();
  const { isSupervisor } = useRole();
  const { user } = useAuth();
  const [data, setData] = useState<TimeRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("time_entries")
        .select(`id, date_logged, hours_worked, overtime_hours, status, notes,
          employees!inner(first_name, last_name),
          projects!inner(name),
          tasks(title)`, { count: "exact" })
        .eq("is_archived", false);

      if (statusFilter !== "all") query = query.eq("status", statusFilter);
      if (search) query = query.or(`notes.ilike.%${search}%`);

      const from = (page - 1) * PAGE_SIZE;
      const { data: rows, count, error } = await query
        .range(from, from + PAGE_SIZE - 1)
        .order("date_logged", { ascending: false });
      if (error) throw error;

      setData((rows ?? []).map((r: Record<string, unknown>) => {
        const emp = r.employees as Record<string, unknown> | null;
        const proj = r.projects as Record<string, unknown> | null;
        const task = r.tasks as Record<string, unknown> | null;
        return {
          id: r.id as string,
          date_logged: r.date_logged as string,
          hours_worked: r.hours_worked as number,
          overtime_hours: (r.overtime_hours as number) ?? 0,
          employee_name: emp ? `${emp.first_name} ${emp.last_name}` : null,
          project_name: proj?.name as string | null,
          task_title: task?.title as string | null,
          status: (r.status as string) ?? "pending",
          notes: r.notes as string | null,
        };
      }));
      setTotalCount(count ?? 0);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { loadData(); }, [loadData]);

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("time_entries")
      .update({ status, updated_by: user?.id })
      .eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Correction requested" }); loadData(); }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-success/10 text-success border-success/20">Approved</Badge>;
      case "rejected":
        return <Badge className="bg-destructive/10 text-destructive border-destructive/20">Rejected</Badge>;
      case "correction_requested":
        return <Badge className="bg-warning/10 text-warning border-warning/20">Correction</Badge>;
      default:
        return <Badge className="bg-primary/10 text-primary border-primary/20">Pending</Badge>;
    }
  };

  const columns: Column<TimeRow>[] = [
    { key: "date_logged", label: "Date", sortable: true },
    { key: "employee_name", label: "Employee" },
    { key: "project_name", label: "Project" },
    { key: "task_title", label: "Task" },
    { key: "hours_worked", label: "Hours" },
    { key: "overtime_hours", label: "OT Hours" },
    {
      key: "status", label: "Status",
      render: (row) => (
        <div className="flex items-center gap-2">
          {getStatusBadge(row.status)}
          {isSupervisor && row.status === "pending" && (
            <div className="flex gap-1">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); updateStatus(row.id, "approved"); }}>
                Approve
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs text-destructive" onClick={(e) => { e.stopPropagation(); updateStatus(row.id, "rejected"); }}>
                Reject
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs text-warning" onClick={(e) => { e.stopPropagation(); updateStatus(row.id, "correction_requested"); }}>
                Correct
              </Button>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Time Tracking" description="Log and manage employee time entries"
        breadcrumbs={[{ label: "Time Tracking" }]}
        actions={
          <TimeEntryDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onSuccess={loadData}
          />
        }
      />

      <Tabs value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="correction_requested">Corrections</TabsTrigger>
        </TabsList>
      </Tabs>

      <DataTable columns={columns} data={data} totalCount={totalCount} page={page} pageSize={PAGE_SIZE}
        onPageChange={setPage} searchValue={search} onSearchChange={v => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search time entries..." isLoading={loading} />
    </div>
  );
}
