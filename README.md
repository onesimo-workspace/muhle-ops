# MuhleOps — Construction Management Platform

## System Owner's Technical Manual

> **Version:** 1.0 · **Last Updated:** March 2026
> **Stack:** React 18 · TypeScript · Vite · Tailwind CSS · Lovable Cloud (Supabase) · Edge Functions

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture](#architecture)
3. [Authentication & Authorization](#authentication--authorization)
4. [Module Reference](#module-reference)
5. [Database Schema](#database-schema)
6. [Automation & Triggers](#automation--triggers)
7. [Security Model](#security-model)
8. [File Storage](#file-storage)
9. [Deployment & Environment](#deployment--environment)
10. [Maintenance & Operations](#maintenance--operations)

---

## System Overview

MuhleOps is an enterprise-grade construction operations management platform designed for companies managing billion-rand infrastructure projects. It integrates **10 operational domains** into a single real-time system:

| Domain | Route | Purpose |
|--------|-------|---------|
| Executive Dashboard | `/` | KPIs, project summaries, quick actions |
| Project Management | `/projects` | Full project lifecycle with activation/closeout gates |
| Task Management | `/tasks` | Task assignment, status tracking, dependencies |
| Labour & Time Tracking | `/time-tracking` | Employee hours, approval workflows, labour costing |
| Inventory Management | `/inventory` | Materials, stock movements, location tracking |
| Procurement & Suppliers | `/procurement` | Purchase orders, supplier management, goods receipt |
| Equipment Management | `/equipment` | Fleet tracking, allocations, maintenance logs |
| Financial Monitoring | `/financials` | Centralized ledger, cost categories, quarterly reporting |
| Client & Billing | `/clients` | Client CRM, invoicing, payment tracking with proof uploads |
| Document & Compliance | `/documents` | Document storage, compliance checklists, expiry tracking |

**Admin Module** (`/admin/roles`) — Role-based access control management (admin-only).

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (SPA)                           │
│  React 18 + TypeScript + Vite + Tailwind + shadcn/ui           │
│                                                                 │
│  src/pages/         → Page-level components (1 per route)       │
│  src/components/    → Shared UI (DataTable, FileUpload, etc.)   │
│  src/hooks/         → useAuth, useRole, useMobile               │
│  src/lib/           → Utilities (storage, supabase-service)     │
│  src/integrations/  → Auto-generated Supabase client + types    │
└──────────────────────────┬──────────────────────────────────────┘
                           │ Supabase JS SDK
┌──────────────────────────▼──────────────────────────────────────┐
│                     LOVABLE CLOUD (Backend)                      │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │  PostgreSQL   │  │  Auth        │  │  Edge Functions       │  │
│  │  ~25 tables   │  │  JWT-based   │  │  reject-user          │  │
│  │  6 views      │  │  Email/pass  │  │  seed-admin           │  │
│  │  3 triggers   │  │  RLS on all  │  │  seed-data            │  │
│  │  Audit logs   │  │  tables      │  │                       │  │
│  └──────────────┘  └──────────────┘  └───────────────────────┘  │
│                                                                  │
│  ┌──────────────┐                                               │
│  │  Storage      │                                               │
│  │  "documents"  │                                               │
│  │  bucket       │                                               │
│  └──────────────┘                                               │
└──────────────────────────────────────────────────────────────────┘
```

### Key Files

| File | Purpose |
|------|---------|
| `src/App.tsx` | Route definitions, auth guards, approval gates |
| `src/hooks/useAuth.tsx` | Auth context provider (session, user, signOut) |
| `src/hooks/useRole.tsx` | RBAC hook — queries `user_roles` table |
| `src/components/AppSidebar.tsx` | Navigation structure with role-gated admin section |
| `src/components/DataTable.tsx` | Reusable paginated, searchable table |
| `src/components/FileUpload.tsx` | Drag-and-drop file upload to storage |
| `src/lib/storage.ts` | Signed URL generation, file upload utilities |
| `src/lib/project-lifecycle.ts` | Activation/closeout gate validation logic |

---

## Authentication & Authorization

### Auth Flow

```
User signs up → Email verification → Profile created (trigger) → 
Admin approves → User gains access → Role assigned
```

1. **Signup** (`/auth`): Email + password. Confirmation email sent.
2. **Profile Creation**: Database trigger auto-creates a `profiles` row on signup.
3. **Approval Gate**: `is_approved` on `profiles` must be `true`. Unapproved users see `/pending-approval`.
4. **Role Assignment**: Admins assign roles via `/admin/roles`.

### Role Hierarchy

| Role | Access Level |
|------|-------------|
| `admin` | Full system access, user management, role assignment |
| `manager` | Project oversight, financial approvals, time entry approval |
| `supervisor` | Site-level operations, task management |
| `user` | Basic read/write within assigned scope |

Roles are stored in `user_roles` table (separate from `profiles`). The `has_role()` database function is used in RLS policies to avoid recursive lookups.

### RLS (Row-Level Security)

Every table has RLS enabled with **PERMISSIVE** policies (OR logic). Standard pattern:
- **Authenticated users** can read all non-archived records
- **Record creators** can update their own records
- **Admins/Managers** can perform all CRUD operations

---

## Module Reference

### 1. Projects (`/projects`)

- **List View**: Paginated table from `v_project_summary` view (joins project status, client, PM, task counts)
- **Create/Edit**: Form at `/projects/new` and `/projects/:id/edit`
- **Detail**: `/projects/:id` — overview with status, budget, timeline
- **Activation Gate**: Requires budget categories, supervisor, and ≥1 project phase
- **Closeout Gate**: 100% compliance, all tasks done, no open POs, all invoices issued

### 2. Tasks (`/tasks`)

- Filterable by project, status, priority
- Inline status changes
- Links to project phases, assigned users, equipment

### 3. Time Tracking (`/time-tracking`)

- Employee time entries with project association
- Manager/admin approval workflow
- Labour rate integration for cost calculations

### 4. Inventory (`/inventory`)

- **Materials**: SKU, unit cost, minimum stock levels
- **Stock Movements**: Receipt, issue, transfer, adjustment
- **Locations**: Multi-location inventory tracking

### 5. Procurement (`/procurement`)

- **Purchase Orders**: Create POs linked to projects and suppliers
- **Line Items**: Material-linked with quantity and pricing
- **Goods Receipt**: Updating `quantity_received` triggers automatic stock movements

### 6. Equipment (`/equipment`)

- Fleet register with make, model, serial, daily rate
- **Allocations**: Equipment assigned to projects with date ranges
- **Maintenance Logs**: Scheduled and reactive maintenance tracking

### 7. Financials (`/financials`)

- Centralized financial ledger (`financial_entries`)
- Filters: Project, year, quarter (Q1–Q4), entry type (income/expense)
- Cost categories for budget tracking
- Cash flow view via `v_cash_flow` database view

### 8. Clients & Billing (`/clients`)

Three tabs:
- **Clients**: CRM with contact details
- **Invoices**: Create invoices with line items, VAT calculation, status tracking
- **Payments**: Record payments with proof-of-payment upload, auto-updates invoice status

### 9. Documents (`/documents`)

- File upload to private storage bucket
- Document types, project association, expiry dates
- Compliance checklist attachment

### 10. Admin / Roles (`/admin/roles`)

- View all users and their roles
- Assign/remove roles
- Approve pending users
- Reject users (calls `reject-user` edge function)

---

## Database Schema

### Core Tables (25)

**Project Domain:** `projects`, `project_status`, `project_phases`, `project_budgets`
**Task Domain:** `tasks`, `task_status`, `task_priority`, `task_comments`
**People:** `profiles`, `user_roles`, `employees`
**Inventory:** `materials`, `stock_movements`, `inventory_locations`
**Procurement:** `purchase_orders`, `purchase_order_items`, `suppliers`, `supplier_invoices`
**Equipment:** `equipment`, `equipment_allocations`, `maintenance_logs`
**Finance:** `financial_entries`, `cost_categories`
**Billing:** `clients`, `invoices`, `invoice_items`, `payments`
**Documents:** `documents`, `document_types`, `compliance_checklists`
**System:** `audit_logs`, `labour_rates`

### Database Views (6)

| View | Purpose |
|------|---------|
| `v_project_summary` | Projects with status, client, PM, task counts |
| `v_executive_kpi` | Dashboard KPI aggregates |
| `v_cash_flow` | Income vs expense by month |
| `v_budget_variance` | Budget vs actual by project |
| `v_cost_by_category` | Spend breakdown by cost category |
| `v_task_completion` | Task completion rates by project |
| `v_equipment_utilization` | Equipment usage metrics |
| `v_compliance_alerts` | Expiring documents and overdue checklists |

---

## Automation & Triggers

### Active Database Triggers

| Trigger | Table | Function |
|---------|-------|----------|
| `trg_po_goods_receipt` | `purchase_order_items` | On `quantity_received` update → creates stock movement, adjusts PO status |
| `trg_task_equipment_allocation` | `tasks` | On task with `equipment_id` → creates/updates equipment allocation |
| `trg_maintenance_equipment_status` | `maintenance_logs` | On maintenance log → updates equipment status |

### Edge Functions

| Function | Auth | Purpose |
|----------|------|---------|
| `reject-user` | JWT + admin role | Deletes a user from auth and cascades profile removal |
| `seed-admin` | Public | One-time admin account creation |
| `seed-data` | Public | Development data seeding |

---

## Security Model

1. **All tables** have RLS enabled with permissive policies
2. **JWT verification** on edge functions (except seed utilities)
3. **Role checks** use `has_role()` security-definer function (avoids RLS recursion)
4. **Storage policies**: Authenticated upload/read, manager-only delete
5. **User approval gate**: New signups require admin approval before system access
6. **Audit trail**: `audit_logs` table captures all data mutations with old/new data snapshots

---

## File Storage

- **Bucket**: `documents` (private)
- **Upload**: Via `FileUpload` component → `storage.ts` utility
- **Access**: Signed URLs with 1-hour expiry
- **Policies**: Authenticated users can upload/read; managers can delete

---

## Deployment & Environment

### Environment Variables (auto-configured)

| Variable | Purpose |
|----------|---------|
| `VITE_SUPABASE_URL` | Backend API endpoint |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client-side anon key |
| `VITE_SUPABASE_PROJECT_ID` | Project identifier |

### Build & Run

```bash
npm install          # Install dependencies
npm run dev          # Start dev server (Vite)
npm run build        # Production build
npm run preview      # Preview production build
```

### Tech Stack Versions

- React 18.3, React Router 6.30, TypeScript
- Tailwind CSS + tailwindcss-animate
- shadcn/ui component library
- Recharts (charting), date-fns (dates)
- @tanstack/react-query (server state)

---

## Maintenance & Operations

### Adding a New Module

1. Create page in `src/pages/`
2. Add route in `src/App.tsx` wrapped with `<ProtectedRoute>`
3. Add nav item in `src/components/AppSidebar.tsx`
4. Create database table via migration tool
5. Add RLS policies (use `has_role()` for role-based access)

### Database Migrations

All schema changes go through `supabase/migrations/`. Migrations are immutable once deployed.

### Monitoring

- **Audit Logs**: All CRUD operations logged to `audit_logs` table
- **Console**: Browser dev tools for frontend errors
- **Edge Function Logs**: Available through Lovable Cloud

---

*MuhleOps — Built for the scale of South African infrastructure.*
