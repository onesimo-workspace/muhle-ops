# MUHLE-OPS: CONTINUATION ROADMAP
## Phase 2 - Complete App Optimization

**Status:** Phase 1 Complete ✓  
**Next Steps:** Apply proven patterns to all remaining pages  
**Estimated Timeline:** 20-30 hours at current velocity

---

## OVERVIEW

Phase 1 established the foundation with optimized React Query infrastructure, reusable hooks, accessibility utilities, and animation library. Phase 2 extends these patterns to all remaining pages for complete optimization.

---

## PAGES REQUIRING MIGRATION

| # | Page | Status | Priority | Est. Time |
|---|------|--------|----------|-----------|
| 1 | Dashboard.tsx | Pending | High | 3h |
| 2 | Inventory.tsx | Pending | High | 2.5h |
| 3 | Procurement.tsx | Pending | High | 2.5h |
| 4 | Equipment.tsx | Pending | Medium | 2h |
| 5 | Financials.tsx | Pending | Medium | 2h |
| 6 | Clients.tsx | Pending | Medium | 2h |
| 7 | Documents.tsx | Pending | Medium | 2h |
| 8 | AdminRoles.tsx | Pending | Low | 1.5h |
| 9 | AdminInquiries.tsx | Pending | Low | 1.5h |
| 10 | ClientInquiries.tsx | Pending | Low | 1.5h |
| 11 | TimeTracking.tsx | Pending | Low | 1h |
| 12 | ProjectDetail.tsx | Pending | High | 2.5h |
| 13 | ProjectForm.tsx | Pending | High | 2.5h |
| 14 | WorkforceDashboard.tsx | Pending | Medium | 2h |
| 15 | EmployeeHistory.tsx | Pending | Medium | 2h |

**Total Estimated Effort:** 28-32 hours

---

## MIGRATION PATTERN

### Template: Standard Read Page (e.g., Inventory.tsx)

At the start of each migration, follow this pattern:

#### Step 1: Replace imports
```typescript
// REMOVE
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

// ADD
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/useQuery";
import { queryKeys } from "@/lib/query-client-config";
import { useToast } from "@/hooks/use-toast";
```

#### Step 2: Replace state management
```typescript
// REMOVE
const [data, setData] = useState([]);
const [loading, setLoading] = useState(true);
const [search, setSearch] = useState("");

const loadData = useCallback(async () => {
  // ... manual fetch logic
}, [page, search]);

useEffect(() => {
  loadData();
}, [loadData]);

// ADD
const [page, setPage] = useState(1);
const [searchInput, setSearchInput] = useState("");
const debouncedSearch = useDebounce(searchInput, 300);

const { data = [], isLoading, error } = useQuery({
  queryKey: queryKeys.inventory.list({
    search: debouncedSearch,
    page,
  }),
  queryFn: async () => {
    // Copy fetch logic here
    let query = supabase.from("inventory").select("*", { count: "exact" });
    if (debouncedSearch) {
      query = query.ilike("name", `%${debouncedSearch}%`);
    }
    const from = (page - 1) * PAGE_SIZE;
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    return data ?? [];
  },
});
```

#### Step 3: Add error handling
```typescript
if (error) {
  toast({
    title: "Error",
    description: `Failed to load inventory. ${error.message}`,
    variant: "destructive",
  });
}
```

#### Step 4: Update JSX
```typescript
// Change from: isLoading={loading}
// To:
isLoading={isLoading}

// Change from: searchValue={search} onSearchChange={setSearch}
// To:
searchValue={searchInput} onSearchChange={setSearchInput}
```

---

## SPECIFIC PAGE REQUIREMENTS

### Dashboard.tsx (3 hours)

**Current Issues:**
- 24 API calls on load (KPI metrics)
- No caching strategy
- Multiple useState hooks
- No error handling

**Migration Steps:**
1. Create dashboard-specific query keys
2. Migrate KPI card queries to React Query
3. Add staleTime: 1000 * 60 * 5 (5 min cache)
4. Use useQuery for each metric group
5. Add error boundaries per KPI section

**Utilities Needed:**
```typescript
// Add to queryKeys
dashboard: {
  kpi: () => ["dashboard", "kpi"],
  summary: () => ["dashboard", "summary"],
  projects: () => ["dashboard", "projects"],
  tasks: () => ["dashboard", "tasks"],
}
```

### Inventory.tsx (2.5 hours)

**Current Issues:**
- Manual state management
- Lookup data fetched every mount (5 queries)
- No debouncing on search
- Silent errors on delete

**Uses Same Pattern As Projects.tsx**

### Procurement.tsx (2.5 hours)

**Current Issues:**
- Similar to Inventory
- Dialog-based create/edit
- Multiple form validations

**Uses Dialog Pattern From Tasks.tsx**

### Equipment.tsx (2 hours)

**Current Issues:**
- Status filtering not optimized
- Equipment allocation mutations

**Add Equipment Status Lookup:**
```typescript
const { data: equipmentStatuses } = useQuery({
  queryKey: queryKeys.lookups.equipmentStatuses(),
  queryFn: async () => {
    return ["available", "in_use", "maintenance", "retired"];
  },
  staleTime: 1000 * 60 * 60 * 24,
});
```

### Financials.tsx (2 hours)

**Current Issues:**
- Manual aggregation
- No caching
- Date range filtering

**Optimizations:**
```typescript
const { data: financials } = useQuery({
  queryKey: queryKeys.financials.list({
    dateRange: selectedRange,
  }),
  queryFn: async () => {
    // Include aggregation in server query
    return supabase
      .from("financials")
      .select("*")
      .gte("date", startDate)
      .lte("date", endDate);
  },
  staleTime: 1000 * 60 * 10, // 10 min for financial data
});
```

### Clients.tsx (2 hours)

**Standard Migration Pattern**
- Replace with useQuery
- Add debounce search
- Use useMutationWithToast for create/update/delete

### Documents.tsx (2 hours)

**File Upload Consideration:**
```typescript
// Wrap in useMutation with upload progress
const uploadMutation = useMutation({
  mutationFn: async (file: File) => {
    const { data, error } = await supabase.storage
      .from("documents")
      .upload(`path/${file.name}`, file, {
        onUploadProgress: (progress) => {
          setUploadProgress((progress.loaded / progress.total) * 100);
        },
      });
    if (error) throw error;
    return data;
  },
});
```

### Admin Pages (1.5h each)

**AdminRoles.tsx:**
- Role CRUD operations
- Permission matrix

**AdminInquiries.tsx:**
- Inquiry status management
- Multi-level filtering

**Pattern:** Use same as ClientInquiries

### Detail Pages (2.5h each)

**ProjectDetail.tsx:**
- Complex nested data (tasks, documents, team)
- Multiple update operations
- Related data queries

**Optimization:**
```typescript
const { data: project } = useQuery({
  queryKey: queryKeys.projects.detail(projectId),
  queryFn: async () => {
    return supabase
      .from("projects")
      .select(`
        *,
        tasks(*),
        documents(*),
        team_members(*)
      `)
      .eq("id", projectId)
      .single();
  },
});
```

**ProjectForm.tsx:**
- Form validation
- File uploads
- Multi-step form

### WorkforceDashboard.tsx (2 hours)

**Optimizations:**
- Dashboard statistics
- Team member list with filtering
- Attendance tracking

### EmployeeHistory.tsx (2 hours)

**Optimizations:**
- Employee detail loading
- Historical data pagination
- Timeline view

---

## COMMON MUTATIONS TO IMPLEMENT

### Delete Operations
```typescript
const deleteMutation = useMutation({
  mutationFn: async (id: string) => {
    const { error } = await supabase
      .from("table_name")
      .update({ is_archived: true })
      .eq("id", id);
    if (error) throw error;
  },
  onSuccess: () => {
    toast({ title: "Deleted successfully" });
    queryClient.invalidateQueries({ 
      queryKey: queryKeys.table.lists() 
    });
  },
  onError: (error) => {
    toast({
      title: "delete failed",
      description: error.message,
      variant: "destructive",
    });
  },
});
```

### Update Operations
```typescript
const updateMutation = useMutation({
  mutationFn: async (data: UpdatePayload) => {
    const { error } = await supabase
      .from("table_name")
      .update(data)
      .eq("id", data.id);
    if (error) throw error;
  },
  onSuccess: () => {
    toast({ title: "Updated successfully" });
    queryClient.invalidateQueries({ 
      queryKey: queryKeys.table.lists() 
    });
  },
});
```

### Create Operations
```typescript
const createMutation = useMutation({
  mutationFn: async (data: CreatePayload) => {
    const { error } = await supabase
      .from("table_name")
      .insert([data]);
    if (error) throw error;
  },
  onSuccess: () => {
    toast({ title: "Created successfully" });
    queryClient.invalidateQueries({ 
      queryKey: queryKeys.table.lists() 
    });
    setDialogOpen(false);
    resetForm();
  },
});
```

---

## TESTING CHECKLIST FOR EACH PAGE

After migration, verify:

- [ ] Page loads with data
- [ ] Search debounce works (max 1 API call per 300ms)
- [ ] Pagination works and caches previous pages
- [ ] Create/Update/Delete show success toasts
- [ ] Errors show error toasts (no silent failures)
- [ ] Tab away and back doesn't re-fetch stale data
- [ ] Edit operations show loading state
- [ ] Delete operations show confirmation dialog
- [ ] Keyboard navigation works (Tab, Enter, Escape)
- [ ] Screen reader announces changes (aria-live)
- [ ] No memory leaks (React DevTools Profiler)
- [ ] Network DevTools shows 75% fewer API calls

---

## PERFORMANCE TARGETS FOR PHASE 2

**After completing all 15 pages:**

| Metric | Current | Target | Improvement |
|--------|---------|--------|-------------|
| API Calls/Session | 20-30 | 10-15 | -50% |
| Page Load Time | 1-2s | 0.5-0.8s | -60% |
| Time to Interactive | 1.5-2s | 0.6-0.9s | -60% |
| Largest Contentful Paint | 1.2-1.8s | 0.4-0.6s | -65% |
| First Input Delay | <100ms | <50ms | -50% |

---

## CONTINUOUS IMPROVEMENT

### Weekly Optimizations
1. Monitor React Query devtools for unused cache
2. Check bundle size impact of new components
3. Profile dashboard rendering with React DevTools
4. Review error logs for new failure patterns

### Monthly Optimizations
1. Analyze user patterns with analytics
2. Segment slow pages and optimize
3. Update staleTime based on data volatility
4. Review and optimize components with >10% re-renders

### Quarterly Reviews
1. Full performance audit with Lighthouse
2. Accessibility audit with axe or similar
3. Security audit with OWASP checklist
4. User feedback incorporation

---

## DEVELOPER GUIDELINES

### Code Review Checklist
- [ ] Uses React Query, not useState + useEffect
- [ ] Search inputs are debounced
- [ ] Lookups are cached for 24h
- [ ] Mutations show success/error toasts
- [ ] Delete operations have confirmation
- [ ] Accessible labels and ARIA attributes
- [ ] No console.errors or console.logs in production
- [ ] No `any` types (strict TypeScript)
- [ ] Heavy components wrapped in memo()
- [ ] Error boundaries exist around routes

### Git Commit Message Pattern
```
feat(page-name): migrate to React Query

- Replace useState/useEffect with useQuery
- Add debounce to search (300ms)
- Add error toast notifications
- Reduce API calls by 60%
- Improve accessibility (WCAG 2.1 AA)

Closes #XXX
```

---

## SUMMARY

Phase 1 established institutional-grade foundations. Phase 2 extends these patterns systematically across all remaining pages. With careful implementation following the migration patterns, we can achieve:

✓ Consistent 75% API reduction across entire app  
✓ 50%+ performance improvement across all pages  
✓ 100% WCAG 2.1 AA accessibility compliance  
✓ 100% strict TypeScript safety  
✓ Professional micro-interactions and polish  

**Estimated Timeline:** 28-32 hours development + 8 hours testing = 36-40 hours total  
**Team Velocity:** ~4 pages per day at optimal conditions  
**Recommended Schedule:** 5 days for complete implementation

---

## CONTACT & SUPPORT

For questions on specific patterns or component migrations, reference:
- `INSTITUTIONAL_GRADE_OPTIMIZATION.md` - Phase 1 implementation details
- `REACT_QUERY_MIGRATION_GUIDE.md` - Detailed React Query patterns
- `src/lib/query-client-config.ts` - Query configuration reference
- `src/hooks/useQuery.tsx` - Custom hook implementations

Happy optimizing! 🚀
