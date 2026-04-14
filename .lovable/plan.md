

# MuhleOps -- Billion-Dollar Audit: Bugs, Gaps, and Production Readiness

After reading every page, component, hook, trigger, RLS policy, and database function in the system, here is the complete analysis organized by severity.

---

## SECTION A: CRITICAL BUGS (will break in production)

### A1. Database Triggers Not Deployed
The migration created trigger functions (`handle_po_goods_receipt`, `handle_task_equipment_allocation`, `handle_maintenance_equipment_status`) but the `<db-triggers>` section shows **"There are no triggers in the database."** The functions exist but are never attached to tables via `CREATE TRIGGER`. All Phase 3/4 automation (equipment allocation, goods receipt, maintenance status) is **completely inert**.

**Fix:** Migration to create the actual triggers:
```sql
CREATE TRIGGER trg_po_goods_receipt AFTER UPDATE ON purchase_order_items
  FOR EACH ROW EXECUTE FUNCTION handle_po_goods_receipt();

CREATE TRIGGER trg_task_equipment_allocation AFTER INSERT OR UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION handle_task_equipment_allocation();

CREATE TRIGGER trg_maintenance_equipment_status AFTER INSERT OR UPDATE ON maintenance_logs
  FOR EACH ROW EXECUTE FUNCTION handle_maintenance_equipment_status();
```

### A2. RLS Policies Are RESTRICTIVE, Not PERMISSIVE
Every single RLS policy across all tables is set as `Permissive: No` (i.e., RESTRICTIVE). In PostgreSQL, RESTRICTIVE policies are AND-ed together -- meaning if a user matches one but not another, access is denied. For example, on `user_roles`, both "Users can view own roles" and "Admins can manage all roles" are RESTRICTIVE. An admin who is NOT the `user_id` on a row would fail the first policy and be blocked, even though the second should grant access. This likely breaks admin visibility across the entire system. Every table with multiple policies has this same structural flaw.

**Fix:** Migration to drop and recreate all policies as PERMISSIVE (default). This is a sweeping change across ~25 tables.

### A3. Dashboard Views Missing From Schema
`Dashboard.tsx` queries `v_executive_kpi` and `v_project_summary` -- these database views are not listed in the schema/tables section. If they weren't created in a migration, the Dashboard shows nothing (blank KPIs, no recent projects). The Projects page also queries `v_project_summary`.

**Fix:** Create both views via migration or verify they exist. If missing:
```sql
CREATE OR REPLACE VIEW v_executive_kpi AS ...
CREATE OR REPLACE VIEW v_project_summary AS ...
```

### A4. Financials Page Queries Non-Existent View
`Financials.tsx` line 96 queries `v_cash_flow` via `(supabase.from as any)("v_cash_flow")`. If this view doesn't exist, the cash flow KPIs silently fail and show nothing.

**Fix:** Create `v_cash_flow` view or replace with a direct aggregate query.

### A5. Quick Action "New Task" Links to `/tasks/new` -- Route Doesn't Exist
Dashboard line 178 links to `/tasks/new` but there is no route for this in `App.tsx`. Users clicking it will hit the 404 NotFound page.

**Fix:** Either remove the quick action or add a route for `/tasks/new`.

### A6. Auth Flow: Signup Navigates to `/` Before Approval
In `Auth.tsx`, after signup, the user gets a toast about email verification, but there's no redirect prevention. If auto-confirm is enabled, the `onAuthStateChange` in `AuthProvider` will immediately set the user, and `AuthRoute` will redirect to `/`. The `ProtectedRoute` then checks `is_approved`, but there's a flash/race condition where the approval status hasn't loaded yet (it's `null`), showing a spinner indefinitely until the profile record is created by the trigger.

**Fix:** Add error handling for the case where the profile doesn't exist yet (trigger hasn't fired). Add a small retry/delay, or check for the profile before redirecting.

### A7. Payments Join on `documents` Will Fail
`Clients.tsx` line 112 queries `payments` with `documents(file_path)` -- but `payments.proof_document_id` references `documents.id`. The Supabase PostgREST join syntax requires the FK to be defined. If the FK wasn't created in a migration, this join returns null/errors. Even if it exists, the join should be `documents!proof_document_id(file_path)` to be explicit.

---

## SECTION B: LOGIC FLAWS

### B1. No Negative Inventory Prevention
The memory states "negative inventory is prevented" but there is no check constraint, trigger, or application-level validation to prevent issuing more stock than available. A user can record a stock movement of type "issue" for 10000 units of a material that only has 5 in stock.

### B2. No Overlapping Time Entry Prevention
Memory states "overlapping time entries for employees are rejected" but there is no constraint or trigger to enforce this. An employee can have two time entries for the same date.

### B3. No Equipment Double-Booking Prevention
Memory states "equipment cannot be double-booked across date ranges" but the `handle_task_equipment_allocation` function doesn't check if the equipment is already allocated to a *different* project for overlapping dates -- it only checks if there's an existing allocation for the *same* project.

### B4. PO Total Calculation Race Condition
In `Procurement.tsx` line 183, after adding a line item, the new total is calculated client-side from `poItems` state (which doesn't yet include the new item). The calculation `poItems.reduce(...)` uses stale state. The total will always be one item behind.

### B5. Invoice Status Never Set to "overdue"
The invoice status color map includes "overdue" but nothing in the system ever sets an invoice to "overdue" status when `due_date` passes. There's no cron job, trigger, or check.

### B6. Financial Entry → Invoice Auto-Creation Not Implemented
The plan from Phase 1+2 mentioned "auto-invoicing: financial entries will auto-generate invoice line items" but this was never built. Financial entries and invoices are completely disconnected.

### B7. No Budget Variance Warning System
Memory states "built-in warning and override system for entries exceeding budget category limits" but no such check exists. Financial entries are inserted without any budget comparison.

---

## SECTION C: UI/UX ISSUES

### C1. No Edit/Delete Capability on Most Records
- **Tasks:** No edit dialog, no delete button. Users can only change status inline.
- **Equipment:** No edit, no archive.
- **Materials:** No edit, no archive.
- **Suppliers:** No edit, no archive.
- **Documents:** No edit, no delete.
- **Compliance Checklists:** No create UI for new checklists (only toggle and attach docs).
- **Financial Entries:** No edit, no delete.
- **Time Entries:** No edit, no delete (only approve).
- **Clients:** No edit, no delete.
- **Invoices:** No edit, no cancel/void.
- **Employees:** No CRUD page exists at all.

### C2. No Employee Management Page
The system has an `employees` table used in Time Tracking, but there is no page to add, view, or manage employees. The seeded data created employees, but new ones can never be added through the UI.

### C3. ProjectDetail Has No Sub-Sections
The project detail page shows status, client, budget, timeline, and description, but has no tabs for:
- Project phases (required for activation gate)
- Project budgets (required for activation gate)
- Tasks filtered to this project
- Equipment allocated to this project
- Financial entries for this project
- Documents for this project
- Compliance checklists for this project

This means the activation/closeout gates are visible but the user can't fix the issues from the project page.

### C4. No Confirmation Dialogs on Destructive Actions
- Removing a role from a user has no confirmation
- Rejecting a pending user has no confirmation
- Approving time entries has no confirmation

### C5. Select Components Cannot Be Cleared
Every `<Select>` in the system (filters, forms) has no "clear" or "none" option. Once a filter is set, the only way to reset it is the "Clear filters" button (only on Financials). Other pages have no reset mechanism.

### C6. No Loading/Error States on Edge Function Calls
`AdminRoles.tsx` calls `supabase.functions.invoke("reject-user")` but doesn't handle the case where the edge function isn't deployed or returns a non-200 response gracefully.

### C7. Sidebar Missing Active State for Nested Routes
`NavLink` uses `end={item.url === "/"}` which means `/projects/123` won't highlight "Projects" in the sidebar since the link is `/projects` with no `end` prop... actually looking again, only Dashboard has `end`. The other links should match sub-routes correctly. This is fine.

### C8. No Responsive Mobile Handling for Tables
`DataTable` renders full HTML tables which will overflow on mobile. No horizontal scroll wrapper exists.

### C9. Search on Time Tracking Only Searches Notes
`TimeTracking.tsx` line 79: `query.or('notes.ilike.%${search}%')`. Searching by employee name or project name doesn't work.

---

## SECTION D: SECURITY ISSUES

### D1. RESTRICTIVE RLS Compound Failure (Critical -- see A2)
Already covered, but this is the #1 security concern. Multiple RESTRICTIVE policies on the same table will AND together and deny access incorrectly.

### D2. No Rate Limiting on Auth
No rate limiting on login attempts. Standard Supabase auth has some built-in protection, but the UI doesn't show lockout feedback.

### D3. `reject-user` Edge Function Auth Check
The `reject-user` edge function has `verify_jwt = false` in config.toml. This means anyone with the URL can delete users without authentication. It should verify JWT and check admin role.

### D4. Profiles Table Has `role` Column (Vestigial)
The `profiles` table has a `role` text column (default `'user'`), which conflicts with the proper `user_roles` RBAC table. If any code reads `profiles.role` instead of `user_roles`, it creates a privilege escalation vector. This column should be dropped.

---

## SECTION E: DATA INTEGRITY GAPS

### E1. No Foreign Key Constraints Shown
The schema dump shows all FK sections as empty. If FKs don't actually exist, referential integrity is completely absent -- deleting a project won't cascade to tasks, financial entries, equipment allocations, etc.

### E2. `invoice_items.total_price` Calculated Client-Side
The total_price on invoice items is calculated in the browser and stored. If the frontend has a bug, the stored value is wrong. Should use a generated column: `total_price numeric GENERATED ALWAYS AS (quantity * unit_price) STORED`.

### E3. No Unique Constraints on Business Keys
- `projects.project_code` should be unique but likely isn't
- `invoices.invoice_number` should be unique
- `purchase_orders.po_number` should be unique
- `materials.sku` should be unique
- `equipment.equipment_code` should be unique
- `employees.employee_code` should be unique

### E4. No `updated_by` Ever Set
Every table has `updated_by` column but no page ever passes `updated_by: user?.id` on updates. The audit trail for who modified a record is always null.

---

## SECTION F: MISSING FEATURES FOR PRODUCTION

### F1. No Password Reset Flow
No "Forgot Password" link on the Auth page.

### F2. No Profile Management
Users can't update their name, phone, or avatar.

### F3. No Notification System
No in-app notifications for: pending approvals, overdue tasks, expiring documents, low stock alerts, PO status changes.

### F4. No Data Export
No CSV/PDF export for any table (financial reports, time sheets, inventory reports).

### F5. No Audit Log Viewer
Audit logs are written by triggers but there's no UI to view them.

### F6. No Dashboard Charts
The Dashboard has KPI cards but no trend charts, budget burn-down, or project timeline visualizations (recharts is installed but unused).

### F7. No Print/PDF Invoice Generation
Invoices can be created but not printed or exported as PDF for sending to clients.

### F8. No Bulk Operations
No bulk approve (time entries), bulk status change (tasks), bulk receive (PO items).

### F9. No Project Phases/Budgets CRUD
The activation gate requires phases and budgets, but there's no UI to create them. Users would need to create them directly in the database.

### F10. No Supplier Invoice Management UI
The `supplier_invoices` table exists but no page manages it.

---

## PRIORITY IMPLEMENTATION ORDER

**Tier 0 -- Deploy-Blocking (must fix before any user touches this):**
1. Create actual database triggers (A1)
2. Fix all RLS policies from RESTRICTIVE to PERMISSIVE (A2)
3. Verify/create database views (A3, A4)
4. Fix `reject-user` edge function JWT verification (D3)
5. Drop vestigial `profiles.role` column (D4)

**Tier 1 -- Core Functionality Gaps:**
6. Employee management page (C2)
7. Edit/delete on all record types (C1)
8. Project detail sub-sections: phases, budgets, tasks, financials (C3, F9)
9. Compliance checklist creation UI
10. Fix dead `/tasks/new` route (A5)

**Tier 2 -- Data Integrity:**
11. Unique constraints on business keys (E3)
12. Negative inventory prevention trigger (B1)
13. Time entry overlap prevention (B2)
14. Equipment double-booking prevention (B3)
15. Fix PO total race condition (B4)
16. Set `updated_by` on all updates (E4)

**Tier 3 -- User Experience:**
17. Password reset flow (F1)
18. Profile management (F2)
19. Mobile-responsive tables (C8)
20. Confirmation dialogs on destructive actions (C4)
21. Select clear/reset on all filters (C5)

**Tier 4 -- Business Logic:**
22. Invoice overdue auto-marking (B5)
23. Budget variance warnings (B7)
24. Dashboard charts with recharts (F6)
25. Data export (CSV) (F4)

**Tier 5 -- Polish:**
26. Notifications (F3)
27. Audit log viewer (F5)
28. PDF invoice generation (F7)
29. Bulk operations (F8)
30. Supplier invoice UI (F10)

---

## ESTIMATED EFFORT

- **Tier 0:** 1-2 implementation rounds (migration + edge function fix)
- **Tier 1:** 3-4 rounds (CRUD pages, project detail overhaul)
- **Tier 2:** 1-2 rounds (mostly migration + minor frontend)
- **Tier 3:** 2-3 rounds
- **Tier 4:** 2-3 rounds
- **Tier 5:** 3-4 rounds

**Total to production-grade handoff: ~12-18 implementation rounds.**

The system's architecture is sound -- the schema design, RBAC model, trigger-based automation strategy, and module separation are all correct in concept. The gaps are in execution: triggers not wired, policies misconfigured, and CRUD completeness at roughly 40% across modules.

