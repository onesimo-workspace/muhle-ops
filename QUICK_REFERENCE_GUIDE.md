# MUHLE-OPS: QUICK REFERENCE GUIDE
## Developer Cheat Sheet for Continuing Optimization

---

## REACT QUERY SETUP (5 minutes)

### For any new data-fetching page:

```typescript
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/useQuery";
import { queryKeys } from "@/lib/query-client-config";
import { useToast } from "@/hooks/use-toast";

export default function MyPage() {
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);

  // Fetch data with React Query
  const { data = [], isLoading, error } = useQuery({
    queryKey: queryKeys.myEntity.list({ search: debouncedSearch }),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("my_table")
        .select("*")
        .ilike("name", `%${debouncedSearch}%`);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Show error toast
  if (error) {
    toast({
      title: "Error",
      description: "Failed to load data",
      variant: "destructive",
    });
  }

  return (
    <DataTable
      data={data}
      isLoading={isLoading}
      searchValue={searchInput}
      onSearchChange={setSearchInput}
    />
  );
}
```

---

## FORMS & MUTATIONS (5 minutes)

### Create/Edit Dialog:

```typescript
const createMutation = useMutation({
  mutationFn: async () => {
    const { error } = await supabase.from("table").insert([formData]);
    if (error) throw error;
  },
  onSuccess: () => {
    toast({ title: "Created successfully" });
    queryClient.invalidateQueries({ queryKey: queryKeys.table.lists() });
    setOpen(false);
    resetForm();
  },
  onError: (error) => {
    toast({
      title: "Error",
      description: error.message,
      variant: "destructive",
    });
  },
});

return (
  <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <Button><Plus />New</Button>
    </DialogTrigger>
    <DialogContent>
      <form onSubmit={(e) => {
        e.preventDefault();
        createMutation.mutate();
      }}>
        <Input value={form.name} onChange={(e) => setForm(p => ({...p, name: e.target.value}))} />
        <Button type="submit" disabled={createMutation.isPending}>
          {createMutation.isPending ? "Saving..." : "Create"}
        </Button>
      </form>
    </DialogContent>
  </Dialog>
);
```

---

## LOOKUPS (3 minutes)

### Use cached lookup data:

```typescript
import { useLookups } from "@/hooks/useQuery";

export default function MyForm() {
  const { statuses, priorities, roles } = useLookups();

  return (
    <Select>
      <SelectContent>
        {statuses.map(s => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

Or create custom lookups:

```typescript
const { data: customLookup = [] } = useQuery({
  queryKey: [...queryKeys.lookups.all, "custom"],
  queryFn: async () => {
    const { data } = await supabase.from("my_lookups").select("*");
    return data ?? [];
  },
  staleTime: 1000 * 60 * 60 * 24, // 24 hours
});
```

---

## ACCESSIBILITY (3 minutes)

### Wrap forms with AccessibleFormField:

```typescript
import { AccessibleFormField } from "@/lib/accessibility";

<AccessibleFormField
  id="email"
  label="Email Address"
  required
  error={errors.email}
  hint="Must be a valid email"
>
  <Input type="email" />
</AccessibleFormField>
```

### Add ARIA to tables:

```typescript
<Table role="grid" aria-label="Projects list">
  <TableHeader>
    <TableRow role="row">
      <TableHead role="columnheader" aria-sort="ascending">
        Name
      </TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {data.map((row) => (
      <TableRow role="row" key={row.id}>
        <TableCell role="cell">{row.name}</TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

---

## ANIMATIONS (2 minutes)

### Add animations to components:

```typescript
import { hoverEffects, transitionClasses } from "@/lib/animations";

// Animate on hover
<Button className={hoverEffects.lift}>
  Click me
</Button>

// Add transitions
<div className={transitionClasses.all}>
  Smooth transition
</div>

// Loading animation
<div className={loadingStates.skeleton} />

// Success animation
<div className="animate-bounce-subtle">
  Success!
</div>
```

### In Tailwind classes:

```typescript
<div className="animate-fade-in">Entry animation</div>
<div className="animate-slide-up-in">Slide up entry</div>
<div className="animate-scale-in">Scale in</div>
<div className="animate-pulse-soft">Soft pulse</div>
<div className="animate-shimmer">Skeleton loader</div>
<div className="hover:scale-105 transition-transform duration-200">
  Hover lift effect
</div>
```

---

## COMMON PATTERNS

### Pagination:

```typescript
const [page, setPage] = useState(1);
const { data = { rows: [], count: 0 } } = useQuery({
  queryKey: queryKeys.table.list({ page }),
  queryFn: async () => {
    const from = (page - 1) * PAGE_SIZE;
    const { data, count } = await supabase
      .from("table")
      .select("*", { count: "exact" })
      .range(from, from + PAGE_SIZE - 1);
    return { rows: data ?? [], count: count ?? 0 };
  },
});

return (
  <DataTable
    data={data.rows}
    totalCount={data.count}
    page={page}
    onPageChange={setPage}
  />
);
```

### Status update:

```typescript
const statusMutation = useMutation({
  mutationFn: async ({ id, status }: { id: string; status: string }) => {
    const { error } = await supabase
      .from("table")
      .update({ status })
      .eq("id", id);
    if (error) throw error;
  },
  onSuccess: () => {
    toast({ title: "Status updated" });
    queryClient.invalidateQueries({ queryKey: queryKeys.table.lists() });
  },
});

// In render:
<Select onValueChange={(value) => statusMutation.mutate({ id, status: value })}>
  {/* ... */}
</Select>
```

### Delete with confirmation:

```typescript
const deleteMutation = useMutation({
  mutationFn: async (id: string) => {
    const { error } = await supabase
      .from("table")
      .update({ is_archived: true })
      .eq("id", id);
    if (error) throw error;
  },
  onSuccess: () => {
    toast({ title: "Deleted" });
    queryClient.invalidateQueries({ queryKey: queryKeys.table.lists() });
  },
});

return (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button variant="destructive">Delete</Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
      <AlertDialogDescription>
        This action cannot be undone.
      </AlertDialogDescription>
      <AlertDialogAction onClick={() => deleteMutation.mutate(id)}>
        Delete
      </AlertDialogAction>
    </AlertDialogContent>
  </AlertDialog>
);
```

---

## MEMOIZATION

### Memo for expensive components:

```typescript
import { memo, useMemo } from "react";

export const MyComponent = memo(function MyComponent(props) {
  // Only recalculates if props change
  const computedValue = useMemo(() => {
    return doExpensiveCalculation(props.data);
  }, [props.data]);

  return <div>{computedValue}</div>;
});
```

---

## PERFORMANCE DEBUGGING

### Check React Query devtools:

```typescript
// Add to App.tsx
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

<QueryClientProvider client={queryClient}>
  {/* ... */}
  <ReactQueryDevtools initialIsOpen={false} />
</QueryClientProvider>
```

### Profiling with React DevTools:

1. Open React DevTools Profiler
2. Click "Record"
3. Perform action
4. Analyze rendering time by component
5. Look for components with >2% rendertime

---

## QUERY KEY EXAMPLES

```typescript
// Projects
queryKeys.projects.list({ search: "" })
queryKeys.projects.detail("project-id")
queryKeys.projects.summary()

// Tasks
queryKeys.tasks.list({ search: "", status: "" })
queryKeys.tasks.detail("task-id")

// Lookups (24h cache)
queryKeys.lookups.statuses()
queryKeys.lookups.priorities()
queryKeys.lookups.roles()
queryKeys.lookups.projectStatuses()
queryKeys.lookups.equipmentStatuses()

// Auth
queryKeys.auth.approval("user-id")
queryKeys.auth.role("user-id")
```

---

## INVALIDATION PATTERN

After mutation, invalidate related queries:

```typescript
// All queries for this entity
queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists() });

// Specific instance
queryClient.invalidateQueries({ queryKey: queryKeys.projects.detail(id) });

// All summary data
queryClient.invalidateQueries({ queryKey: queryKeys.projects.summary() });

// All lookups
queryClient.invalidateQueries({ queryKey: queryKeys.lookups.all });
```

---

## STRICT TYPESCRIPT

All code must have:

```typescript
// ✓ Type annotations
function getData(id: string): Promise<Data> {
  // ...
}

// ✓ Return types
const value: string = getValue();

// ✗ NO implicit any
const value: any = getData(); // WRONG

// ✗ NO optional chaining without null check
data?.field; // WRONG if data might be undefined
```

---

## KEYBOARD NAVIGATION

All interactive elements must support:

```typescript
// For clickable divs
<div
  onClick={handleClick}
  onKeyPress={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      handleClick();
    }
  }}
  tabIndex={0}
  role="button"
>
  Click me
</div>

// For forms
<form onSubmit={handleSubmit}>
  <input type="text" />
  <button type="submit">Save</button>
</form>
```

---

## COMMON ERRORS

### Error: React Query not invalidating

**Fix:** Make sure to invalidate after mutation:
```typescript
mutationFn: async (data) => { /* ... */ },
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: queryKeys.table.lists() });
}
```

### Error: "Cannot read property of undefined"

**Fix:** Add null checks with React Query data:
```typescript
const { data = [] } = useQuery({ /* ... */ });
// data is now guaranteed to be array (default to [])
```

### Error: Component keeps re-rendering

**Fix:** Memoize component or use useMemo:
```typescript
export const MyComponent = memo(function MyComponent(props) {
  // Only re-renders when props change
});
```

### Error: Search makes too many API calls

**Fix:** Add debounce:
```typescript
const debouncedSearch = useDebounce(searchInput, 300);
// Use debouncedSearch in queryKey
```

---

## FILE LOCATIONS

| File | Purpose |
|------|---------|
| `src/lib/query-client-config.ts` | React Query setup |
| `src/hooks/useQuery.tsx` | Custom hooks |
| `src/lib/accessibility.tsx` | Accessible components |
| `src/lib/animations.ts` | Animation utilities |
| `src/components/DataTable.tsx` | Accessible table |
| `tailwind.config.ts` | Animations + styles |
| `tsconfig.app.json` | Strict TypeScript |

---

## SUPPORT DOCS

- Full details: `INSTITUTIONAL_GRADE_OPTIMIZATION.md`
- Migration guide: `REACT_QUERY_MIGRATION_GUIDE.md`
- Roadmap: `PHASE_2_CONTINUATION_ROADMAP.md`
- This guide: `QUICK_REFERENCE_GUIDE.md`

---

### Questions? Reference the full documentation!
