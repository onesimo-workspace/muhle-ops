import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useDebounce } from "@/hooks/useQuery";
import { queryKeys } from "@/lib/query-client-config";
import { useToast } from "@/hooks/use-toast";

type ProjectRow = {
  id: string;
  name: string;
  project_code: string | null;
  status_name: string | null;
  status_color: string | null;
  client_name: string | null;
  project_manager_name: string | null;
  budget_estimated: number | null;
  start_date: string | null;
  end_date: string | null;
  task_count: number;
  completed_tasks: number;
};

const PAGE_SIZE = 10;

export default function Projects() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);

  // Single query with React Query - eliminates manual state management
  const { data = { rows: [], count: 0 }, isLoading, error } = useQuery({
    queryKey: queryKeys.projects.list({
      search: debouncedSearch,
      page,
    }),
    queryFn: async () => {
      let query = supabase.from("v_project_summary").select("*", { count: "exact" });

      if (debouncedSearch) {
        query = query.or(
          `name.ilike.%${debouncedSearch}%,project_code.ilike.%${debouncedSearch}%`
        );
      }

      const from = (page - 1) * PAGE_SIZE;
      const { data: rows, count, error } = await query
        .range(from, from + PAGE_SIZE - 1)
        .order("name");

      if (error) throw error;

      return {
        rows: (rows ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          name: r.name as string,
          project_code: r.project_code as string | null,
          status_name: r.status_name as string | null,
          status_color: r.status_color as string | null,
          client_name: r.client_name as string | null,
          project_manager_name: r.project_manager_name as string | null,
          budget_estimated: r.budget_estimated as number | null,
          start_date: r.start_date as string | null,
          end_date: r.end_date as string | null,
          task_count: (r.task_count as number) ?? 0,
          completed_tasks: (r.completed_tasks as number) ?? 0,
        })),
        count: count ?? 0,
      };
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  // Show error toast on query failure
  if (error) {
    toast({
      title: "Error",
      description: "Failed to load projects. Please try again.",
      variant: "destructive",
    });
  }

  const columns: Column<ProjectRow>[] = [
    { key: "project_code", label: "Code", sortable: true },
    { key: "name", label: "Project Name", sortable: true },
    {
      key: "status_name",
      label: "Status",
      render: (row) =>
        row.status_name ? (
          <StatusBadge label={row.status_name} color={row.status_color ?? undefined} />
        ) : (
          "—"
        ),
    },
    { key: "client_name", label: "Client" },
    { key: "project_manager_name", label: "PM" },
    {
      key: "budget_estimated",
      label: "Budget",
      render: (row) =>
        row.budget_estimated
          ? `R ${row.budget_estimated.toLocaleString()}`
          : "—",
    },
    {
      key: "task_count",
      label: "Tasks",
      render: (row) => `${row.completed_tasks}/${row.task_count}`,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Manage construction projects"
        breadcrumbs={[{ label: "Projects" }]}
        actions={
          <Button onClick={() => navigate("/projects/new")}>
            <Plus className="mr-2 h-4 w-4" />
            New Project
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={data.rows}
        totalCount={data.count}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search projects..."
        isLoading={isLoading}
        onRowClick={(row) => navigate(`/projects/${row.id}`)}
      />
    </div>
  );
}
