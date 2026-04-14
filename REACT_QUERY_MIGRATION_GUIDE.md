# REACT QUERY MIGRATION TEMPLATES

## Copy-Paste Ready Templates for Data Migration

---

## TEMPLATE 1: Simple List Page (Projects, Clients, Equipment)

### BEFORE (Current Pattern)
```typescript
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DataTable } from "@/components/DataTable";

type Row = {
  id: string;
  name: string;
  // ... other fields
};

const PAGE_SIZE = 10;

export default function ListPage() {
  const [data, setData] = useState<Row[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("table_name").select("*", { count: "exact" });
      
      if (search) {
        query = query.ilike("name", `%${search}%`);
      }

      const from = (page - 1) * PAGE_SIZE;
      const { data: rows, count, error } = await query
        .range(from, from + PAGE_SIZE - 1)
        .order("name");

      if (error) throw error;
      setData(rows ?? []);
      setTotalCount(count ?? 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <DataTable
      columns={columns}
      data={data}
      totalCount={totalCount}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={setPage}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      isLoading={loading}
    />
  );
}
```

### AFTER (React Query Pattern)
```typescript
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DataTable } from "@/components/DataTable";
import { useDebounce } from "@/hooks/useDebounce";
import { reportError } from "@/lib/error-reporting";

type Row = {
  id: string;
  name: string;
  // ... other fields
};

const PAGE_SIZE = 10;

export default function ListPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, error } = useQuery({
    queryKey: ["rows", page, debouncedSearch],
    queryFn: async () => {
      try {
        let query = supabase.from("table_name").select("*", { count: "exact" });
        
        if (debouncedSearch) {
          query = query.ilike("name", `%${debouncedSearch}%`);
        }

        const from = (page - 1) * PAGE_SIZE;
        const { data: rows, count, error } = await query
          .range(from, from + PAGE_SIZE - 1)
          .order("name");

        if (error) throw error;
        return { data: rows ?? [], count: count ?? 0 };
      } catch (err) {
        reportError(err instanceof Error ? err : new Error(String(err)), {
          action: "fetch_rows",
          page,
          search: debouncedSearch,
        });
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });

  return (
    <DataTable
      columns={columns}
      data={data?.data ?? []}
      totalCount={data?.count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={setPage}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1); // Reset to page 1 on search change
      }}
      isLoading={isLoading}
    />
  );
}
```

### Key Changes:
- ✅ Removed 8 lines of state management
- ✅ Added debounce for search (prevents 10x requests)
- ✅ Automatic caching (5 min)
- ✅ Error reporting integrated
- ✅ Automatic refetch on dependency change
- ✅ Built-in error handling

---

## TEMPLATE 2: Forms with Lookups (Tasks, Inventory)

### BEFORE
```typescript
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function FormPage() {
  const [form, setForm] = useState({
    title: "",
    project_id: "",
    status_id: "",
    assigned_to: "",
  });

  const [projects, setProjects] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLookups = useCallback(async () => {
    const [p, s, pr] = await Promise.all([
      supabase.from("projects").select("id, name").eq("is_archived", false).order("name"),
      supabase.from("task_status").select("id, name").order("sort_order"),
      supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    ]);

    setProjects(p.data ?? []);
    setStatuses(s.data ?? []);
    setProfiles(pr.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("tasks").insert({
      title: form.title,
      project_id: form.project_id,
      status_id: form.status_id,
      assigned_to: form.assigned_to,
    });

    if (error) {
      console.error(error);
      // No user feedback
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* Form with dropdowns populated from lookups */}
    </form>
  );
}
```

### AFTER
```typescript
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useLookups } from "@/hooks/useLookups";
import { reportError } from "@/lib/error-reporting";

export default function FormPage() {
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: "",
    project_id: "",
    status_id: "",
    assigned_to: "",
  });

  // Single hook call - handles all lookups with caching
  const { projects, statuses, profiles } = useLookups();
  const lookupsLoading = projects.isLoading || statuses.isLoading || profiles.isLoading;

  const addTaskMutation = useMutation({
    mutationFn: async (formData: typeof form) => {
      if (!formData.title || !formData.project_id) {
        throw new Error("Title and project are required");
      }

      const { data, error } = await supabase.from("tasks").insert({
        title: formData.title,
        project_id: formData.project_id,
        status_id: formData.status_id || null,
        assigned_to: formData.assigned_to || null,
      }).select().single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({ title: "Task created successfully" });
      setForm({ title: "", project_id: "", status_id: "", assigned_to: "" });
    },
    onError: (error) => {
      const errorMessage = error instanceof Error ? error.message : "Failed to create task";
      reportError(error instanceof Error ? error : new Error(errorMessage), {
        action: "create_task",
        form,
      });
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await addTaskMutation.mutateAsync(form);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        disabled={addTaskMutation.isPending}
      />

      <select
        value={form.project_id}
        onChange={(e) => setForm({ ...form, project_id: e.target.value })}
        disabled={projects.isLoading || addTaskMutation.isPending}
      >
        <option value="">Loading...</option>
        {projects.data?.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>

      <select
        value={form.status_id}
        onChange={(e) => setForm({ ...form, status_id: e.target.value })}
        disabled={statuses.isLoading || addTaskMutation.isPending}
      >
        <option value="">Select status...</option>
        {statuses.data?.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      <button
        type="submit"
        disabled={addTaskMutation.isPending || lookupsLoading}
      >
        {addTaskMutation.isPending ? "Creating..." : "Create Task"}
      </button>
    </form>
  );
}
```

### Key Improvements:
- ✅ Lookups cached for 24 hours (shared across app)
- ✅ Form mutation separate from queries
- ✅ Automatic loading states for button
- ✅ User feedback on success/error
- ✅ Error reporting integrated
- ✅ Proper disabled states during submission

---

## TEMPLATE 3: Dashboard with Multiple Metrics

### BEFORE
```typescript
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function Dashboard() {
  const [kpi, setKpi] = useState(null);
  const [projects, setProjects] = useState([]);
  const [labour, setLabour] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [kpiRes, projectsRes, labourRes] = await Promise.all([
          (supabase.from as any)("v_executive_kpi").select("*").single(),
          supabase.from("v_project_summary").select("*").limit(5),
          (supabase.from as any)("v_daily_labour_cost").select("*").single(),
        ]);

        setKpi(kpiRes.data);
        setProjects(projectsRes.data ?? []);
        setLabour(labourRes.data?.total_labour_cost_today ?? 0);
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <KpiCard title="Active Projects" value={kpi?.active_projects} />
      <KpiCard title="Daily Labour Cost" value={labour} />
      {/* ... */}
    </div>
  );
}
```

### AFTER
```typescript
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { reportError } from "@/lib/error-reporting";

export default function Dashboard() {
  const { user } = useAuth();

  const { data: kpi, isLoading: kpiLoading } = useQuery({
    queryKey: ["dashboard:kpi"],
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("v_executive_kpi")
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ["dashboard:projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("v_project_summary")
        .select("*")
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  const { data: labour, isLoading: labourLoading } = useQuery({
    queryKey: ["dashboard:labour"],
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("v_daily_labour_cost")
        .select("*")
        .single();
      if (error) throw error;
      return data?.total_labour_cost_today ?? 0;
    },
    enabled: !!user,
    staleTime: 60 * 60 * 1000, // 1 hour for labour cost
  });

  const anyLoading = kpiLoading || projectsLoading || labourLoading;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {kpiLoading ? (
          <>
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </>
        ) : (
          <>
            <KpiCard title="Active Projects" value={kpi?.active_projects ?? 0} />
            <KpiCard title="Daily Labour Cost" value={labour ?? 0} />
            <KpiCard title="Overdue Tasks" value={kpi?.overdue_tasks ?? 0} />
            {/* ... */}
          </>
        )}
      </div>

      <RecentProjectsList
        projects={projects ?? []}
        isLoading={projectsLoading}
      />
    </div>
  );
}
```

### Benefits:
- ✅ Separate queries = progressive loading
- ✅ Each metric cached independently
- ✅ Granular loading states per section
- ✅ Don't wait for slowest query
- ✅ FCP (First Contentful Paint) much faster

---

## TEMPLATE 4: The `useLookups` Hook

### Create: `src/hooks/useLookups.ts`
```typescript
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Define types for lookups
export interface ProjectLookup {
  id: string;
  name: string;
}

export interface TaskStatusLookup {
  id: string;
  name: string;
}

export interface TaskPriorityLookup {
  id: string;
  name: string;
}

export interface ProfileLookup {
  id: string;
  full_name: string;
}

export interface EquipmentLookup {
  id: string;
  name: string;
}

export interface MaterialLookup {
  id: string;
  name: string;
  sku: string | null;
}

export interface ClientLookup {
  id: string;
  name: string;
}

// All lookups cached for 24 hours - they rarely change
const LOOKUP_STALE_TIME = 24 * 60 * 60 * 1000;

export function useLookups() {
  const projectsQuery = useQuery({
    queryKey: ["lookups:projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id, name")
        .eq("is_archived", false)
        .order("name");
      if (error) throw error;
      return (data ?? []) as ProjectLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  const statusesQuery = useQuery({
    queryKey: ["lookups:task_status"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_status")
        .select("id, name")
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as TaskStatusLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  const prioritiesQuery = useQuery({
    queryKey: ["lookups:task_priority"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_priority")
        .select("id, name")
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as TaskPriorityLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  const profilesQuery = useQuery({
    queryKey: ["lookups:profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("is_active", true)
        .order("full_name");
      if (error) throw error;
      return (data ?? []) as ProfileLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  const equipmentQuery = useQuery({
    queryKey: ["lookups:equipment"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("equipment")
        .select("id, name")
        .eq("is_archived", false)
        .in("status", ["available"])
        .order("name");
      if (error) throw error;
      return (data ?? []) as EquipmentLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  const materialsQuery = useQuery({
    queryKey: ["lookups:materials"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materials")
        .select("id, name, sku")
        .eq("is_archived", false)
        .order("name");
      if (error) throw error;
      return (data ?? []) as MaterialLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  const clientsQuery = useQuery({
    queryKey: ["lookups:clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, name")
        .eq("is_archived", false)
        .order("name");
      if (error) throw error;
      return (data ?? []) as ClientLookup[];
    },
    staleTime: LOOKUP_STALE_TIME,
  });

  return {
    projects: projectsQuery,
    statuses: statusesQuery,
    priorities: prioritiesQuery,
    profiles: profilesQuery,
    equipment: equipmentQuery,
    materials: materialsQuery,
    clients: clientsQuery,
  };
}
```

### Usage in Any Component:
```typescript
import { useLookups } from "@/hooks/useLookups";

function MyComponent() {
  const { projects, statuses, profiles } = useLookups();

  return (
    <Select>
      <SelectContent>
        {projects.data?.map(p => (
          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

---

## TEMPLATE 5: Error Reporting Integration

### Create: `src/lib/error-reporting.ts`
```typescript
interface ErrorContext {
  action: string;
  [key: string]: any;
}

export function reportError(error: Error, context?: ErrorContext) {
  // Development: Always log
  if (process.env.NODE_ENV === "development") {
    console.error("Error:", error.message);
    console.error("Context:", context);
    console.error("Stack:", error.stack);
  }

  // Production: Send to monitoring service
  if (process.env.NODE_ENV === "production") {
    // Option 1: Sentry
    // Sentry.captureException(error, { contexts: { app: context } });

    // Option 2: LogRocket
    // LogRocket.captureException(error);

    // Option 3: Custom endpoint
    // fetch("/api/errors", {
    //   method: "POST",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify({
    //     message: error.message,
    //     stack: error.stack,
    //     context,
    //     timestamp: new Date().toISOString(),
    //   }),
    // }).catch(() => {}); // Ignore fetch errors
  }
}

export function createErrorHandler(defaultContext: string) {
  return (error: unknown, additionalContext?: ErrorContext) => {
    const err = error instanceof Error ? error : new Error(String(error));
    reportError(err, {
      action: defaultContext,
      ...additionalContext,
    });
  };
}
```

### Usage:
```typescript
const handleAddTask = async (e: React.FormEvent) => {
  try {
    await supabase.from("tasks").insert({...});
  } catch (error) {
    reportError(error instanceof Error ? error : new Error(String(error)), {
      action: "add_task",
      form: form,
      timestamp: new Date().toISOString(),
    });
    toast({ title: "Error", description: "Failed to create task", variant: "destructive" });
  }
};
```

---

## TEMPLATE 6: The `useDebounce` Hook

### Create: `src/hooks/useDebounce.ts`
```typescript
import { useState, useEffect } from "react";

/**
 * Debounce a value with a delay
 * Useful for search inputs to avoid excessive API calls
 *
 * @param value - The value to debounce
 * @param delayMs - The debounce delay in milliseconds (default: 300)
 * @returns The debounced value
 *
 * @example
 * const search = "hello";
 * const debouncedSearch = useDebounce(search, 300);
 *
 * // debouncedSearch will only update 300ms after user stops typing
 */
export function useDebounce<T>(value: T, delayMs: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    // Set up timeout to update debounced value
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    // Clean up timeout if value changes before delay expires
    return () => clearTimeout(handler);
  }, [value, delayMs]);

  return debouncedValue;
}
```

### Usage:
```typescript
import { useDebounce } from "@/hooks/useDebounce";

export default function SearchPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ["items", debouncedSearch],
    queryFn: async () => {
      // Query only fires 300ms after user stops typing
      const { data } = await supabase.from("items")
        .select("*")
        .ilike("name", `%${debouncedSearch}%`);
      return data;
    },
  });

  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)} // Immediate UI update
        placeholder="Search..."
      />
      {isLoading && <spinner />}
      {/* Results update 300ms after typing stops */}
    </div>
  );
}
```

---

## TEMPLATE 7: Migration Checklist

```typescript
// ✅ MIGRATION CHECKLIST FOR: [PageName].tsx

// TODO: Import React Query
import { useQuery, useMutation } from "@tanstack/react-query";

// TODO: Remove these imports
// (were only needed for manual state management)
// - useState for data, loading, error
// - useCallback
// - Don't remove useEffect yet (may need for setup)

// TODO: Replace state:
// BEFORE:
// const [data, setData] = useState<T[]>([]);
// const [loading, setLoading] = useState(true);
// const [error, setError] = useState<Error | null>(null);
// const [page, setPage] = useState(1);
// const [search, setSearch] = useState("");

// AFTER:
// const [page, setPage] = useState(1);
// const [search, setSearch] = useState("");
// const debouncedSearch = useDebounce(search, 300);
// const { data, isLoading, error } = useQuery({...});

// TODO: Remove useCallback for data loading
// const loadData = useCallback(...) // DELETE THIS
// useEffect(() => { loadData(); }, [loadData]); // DELETE THIS

// TODO: Add useQuery instead
// const { data, isLoading, error } = useQuery({
//   queryKey: ["items", page, debouncedSearch],
//   queryFn: async () => { ... },
//   staleTime: 5 * 60 * 1000,
// });

// TODO: Replace mutation functions
// const addItemMutation = useMutation({
//   mutationFn: async (formData) => { ... },
//   onSuccess: () => { toast(...); },
//   onError: (error) => { toast(...); },
// });

// TODO: Update JSX:
// - isLoading → data={data || []} (null coalescing)
// - error → Show toast in onError callback instead
// - loading state → Use isLoading prop on components
// - onRowClick, onPageChange, etc. → Same as before

// TODO: Test:
// - [ ] Data loads on mount
// - [ ] Search works (with 300ms debounce)
// - [ ] Pagination works
// - [ ] Form submission works
// - [ ] Error notifications appear
// - [ ] Loading states display correctly
// - [ ] No console errors with strict mode

// TODO: Verify:
// - [ ] No more manual useState for lists
// - [ ] No more useCallback for data loading
// - [ ] queryKey includes all dependencies
// - [ ] staleTime appropriate for data type
// - [ ] Error handling via onError callback
```

---

## REFERENCE: Common staleTime Values

```typescript
// How long data stays fresh in cache before background refetch

useQuery({
  queryKey: [...],
  queryFn: ...,
  staleTime: 0, // Always stale - refetch every time (rarely needed)
});

useQuery({
  queryKey: [...],
  queryFn: ...,
  staleTime: 30 * 1000, // 30 seconds - real-time data (dashboards, charts)
});

useQuery({
  queryKey: [...],
  queryFn: ...,
  staleTime: 5 * 60 * 1000, // 5 minutes - lists, detail pages
});

useQuery({
  queryKey: [...],
  queryFn: ...,
  staleTime: 60 * 60 * 1000, // 1 hour - slowly-changing data
});

useQuery({
  queryKey: [...],
  queryFn: ...,
  staleTime: 24 * 60 * 60 * 1000, // 24 hours - lookups, config, reference data
});
```

---

## QUICK TROUBLESHOOTING

### Problem: Component still re-fetching when it shouldn't
```typescript
// ❌ Wrong: Infinite refetch
const { data } = useQuery({
  queryKey: ["items", items], // items is unstable!
  queryFn: ...,
});

// ✅ Correct:
const { data } = useQuery({
  queryKey: ["items", page, search], // Stable primitives
  queryFn: ...,
});
```

### Problem: Form still showing old results after mutation
```typescript
// ❌ Wrong: No cache invalidation
const addMutation = useMutation({
  mutationFn: async (data) => { ... },
  // Missing cache update!
});

// ✅ Correct:
const addMutation = useMutation({
  mutationFn: async (data) => { ... },
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["items"] });
    // Now the list will refetch with new item
  },
});
```

### Problem: Lookup dropdowns empty while loading
```typescript
// ❌ Wrong: No placeholder options
<Select>
  <SelectContent>
    {projects.data?.map(...)} {/* If data is undefined, empty list */}
  </SelectContent>
</Select>

// ✅ Correct:
<Select disabled={projects.isLoading}>
  <SelectContent>
    {projects.isLoading ? (
      <SelectItem value="">Loading...</SelectItem>
    ) : (
      projects.data?.map(...)
    )}
  </SelectContent>
</Select>
```

---

**Next Steps:** Copy templates into your files and replace old patterns systematically. Start with highest-traffic pages (Projects, Dashboard, Tasks).
