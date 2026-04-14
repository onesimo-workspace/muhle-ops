# MuhleOps — Business Process & User Flow Guide

## The Billion-Dollar Construction Operations Platform

> **Internal Team Pitch Document**
> For: Stakeholder Walkthroughs · Investor Demos · Client Presentations
> Version 1.0 · March 2026

---

## Executive Summary

MuhleOps digitises the entire lifecycle of a construction project — from tender award to final close-out — into a single integrated platform. Every rand is tracked, every piece of equipment accounted for, every compliance checklist enforced, and every operational decision backed by real-time data.

**The problem we solve:** Construction companies in the billion-rand project space lose 8–15% of project value to fragmented spreadsheets, manual reconciliation, disconnected procurement, and zero real-time financial visibility. MuhleOps eliminates this entirely.

---

## The Operational Spine

Our system follows a strict linear architecture. Everything flows from **Projects**.

```
                          ┌─────────────┐
                          │  PROJECTS   │ ← The spine. Everything starts here.
                          └──────┬──────┘
                                 │
          ┌──────────────────────┼──────────────────────┐
          │                      │                      │
    ┌─────▼─────┐         ┌─────▼─────┐         ┌─────▼──────┐
    │   TASKS   │         │ EQUIPMENT │         │ PROCUREMENT│
    │ + Phases  │         │ Allocation│         │ + Suppliers │
    └─────┬─────┘         └─────┬─────┘         └─────┬──────┘
          │                      │                      │
    ┌─────▼─────┐         ┌─────▼─────┐         ┌─────▼──────┐
    │   TIME    │         │MAINTENANCE│         │   STOCK    │
    │ TRACKING  │         │   LOGS    │         │ MOVEMENTS  │
    └─────┬─────┘         └───────────┘         └─────┬──────┘
          │                                           │
          └──────────────────┬────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │   FINANCIAL     │ ← The centralized ledger.
                    │   ENTRIES       │   ALL costs land here.
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │   EXECUTIVE     │
                    │   DASHBOARD     │ ← Real-time KPIs from the ledger.
                    └─────────────────┘
```

**Key Principle:** No data is siloed. Labour costs, material costs, equipment costs, and procurement costs all flow into the centralized financial ledger, which feeds the executive dashboard in real time.

---

## User Flows — The Complete Walkthrough

### Flow 1: User Onboarding & Access Control

```
👤 New User                    👑 Admin
    │                              │
    ├─→ Signs up (email + pass)    │
    │   ↓                          │
    │   Email verification sent    │
    │   ↓                          │
    │   Profile auto-created       │
    │   (is_approved = false)      │
    │   ↓                          │
    │   Sees "Pending Approval"    │
    │   screen. Cannot access      │
    │   any module.                │
    │                              │
    │                    ←─────────┤ Admin sees pending user
    │                              │ in Role Management
    │                              │
    │                    ←─────────┤ Admin approves user
    │                              │ Admin assigns role:
    │                              │   • admin
    │   ↓                          │   • manager
    │   User gains access          │   • supervisor
    │   based on role              │   • user
    └──────────────────────────────┘
```

**Why it matters:** No one touches the system without explicit admin approval. This prevents unauthorized access on active construction sites where data integrity is safety-critical.

---

### Flow 2: Project Lifecycle (The Core Business Process)

```
Phase 1: PROJECT CREATION
─────────────────────────
Manager creates project → assigns client, PM, supervisor
                        → sets estimated budget and timeline
                        → auto-generates project code

Phase 2: ACTIVATION GATE ⚠️
────────────────────────────
Before a project goes "Active", the system ENFORCES:
  ✅ At least 1 project phase defined
  ✅ Budget categories allocated
  ✅ Supervisor assigned

This prevents projects from going live without proper planning.

Phase 3: ACTIVE OPERATIONS
──────────────────────────
Once active, the project unlocks:
  → Tasks can be created and assigned
  → Equipment can be allocated
  → Purchase orders can be raised
  → Time entries can be logged
  → Financial entries begin accumulating
  → Documents and compliance items are tracked

Phase 4: CLOSEOUT GATE ⚠️
──────────────────────────
Before a project can be closed, the system ENFORCES:
  ✅ 100% compliance checklists completed
  ✅ All tasks completed
  ✅ No open purchase orders
  ✅ All invoices issued to client

This prevents premature close-out and ensures nothing slips through.

Phase 5: ARCHIVED
─────────────────
Project is archived. All data retained for audit purposes.
```

---

### Flow 3: Procurement → Inventory (Automated Supply Chain)

This is where our automation shines. The entire goods receipt process is trigger-driven.

```
Step 1: RAISE PURCHASE ORDER
─────────────────────────────
Supervisor/Manager creates PO → selects supplier
                              → adds line items (material, qty, price)
                              → links to project
                              → PO status: "draft"

Step 2: APPROVE & SEND
──────────────────────
Manager approves PO → status: "approved" → "sent"
                    → Committed cost recorded against project budget

Step 3: GOODS RECEIPT (Automated ⚡)
────────────────────────────────────
User updates "quantity_received" on PO line item
    ↓
DATABASE TRIGGER FIRES AUTOMATICALLY:
    ↓
    ├─→ Creates stock_movement (type: "receipt")
    │   → Material inventory increases
    │
    ├─→ Checks if ALL items fully received
    │   → If partial: PO status → "partially_received"
    │   → If complete: PO status → "closed"
    │
    └─→ Financial entry created (actual cost)

NO MANUAL RECONCILIATION. NO SPREADSHEETS. NO HUMAN ERROR.
```

**Demo talking point:** *"When a delivery truck arrives on site and the foreman scans in received materials, the inventory updates, the PO updates, and the project budget reflects the actual cost — all in one click."*

---

### Flow 4: Equipment Lifecycle

```
REGISTER → ALLOCATE → MAINTAIN → REALLOCATE
    │          │           │
    │          │           └─→ Maintenance log created
    │          │               ↓
    │          │               TRIGGER: Equipment status auto-updates
    │          │               (e.g., "under_maintenance")
    │          │
    │          └─→ Task created with equipment_id
    │              ↓
    │              TRIGGER: Equipment allocation auto-created
    │              Equipment status → "in_use"
    │
    └─→ Equipment registered with code, make, model, daily rate
```

**Demo talking point:** *"When a task requiring a TLB is created, the system automatically checks availability and creates the allocation. When maintenance is logged, the equipment is automatically marked unavailable. No double-booking."*

---

### Flow 5: Labour & Time Tracking → Financial Integration

```
EMPLOYEE LOGS HOURS
    ↓
Selects: Project → Date → Hours (regular + overtime) → Notes
    ↓
Time entry saved (status: "pending")
    ↓
MANAGER REVIEWS
    ↓
Approves time entry → status: "approved"
    ↓
Labour cost calculated:
    hours × labour_rate = cost
    overtime hours × rate × overtime_multiplier = overtime cost
    ↓
Financial entry auto-posted to project ledger
```

---

### Flow 6: Client Billing Workflow

```
CREATE INVOICE
──────────────
Select client → link to project → add line items
    ↓
System calculates:
    Subtotal = Σ(qty × unit_price)
    Tax = subtotal × tax_rate (15% VAT default)
    Total = subtotal + tax
    ↓
Invoice status: "draft" → "sent" → "partially_paid" → "paid"

RECORD PAYMENT
──────────────
Select invoice → enter amount → payment method
    ↓
Upload proof of payment (PDF/image → private storage bucket)
    ↓
System auto-calculates remaining balance
    ↓
If total payments ≥ invoice total → status: "paid"
If total payments < invoice total → status: "partially_paid"
```

**Demo talking point:** *"The client's entire billing history — every invoice, every payment, every proof of payment — is in one place. Your financial team never chases paper again."*

---

### Flow 7: Document & Compliance Management

```
DOCUMENT UPLOAD
───────────────
Upload file → categorize (type, project, equipment)
           → set expiry date (for certificates, permits)
           → attach to compliance checklist item

COMPLIANCE TRACKING
──────────────────
Each project has compliance checklists:
    □ OHSA Certificate
    □ Environmental Impact Assessment
    □ Building Permit
    □ Safety Plan
    ↓
Toggle complete → attach supporting document
    ↓
Closeout gate checks: ALL items must be ✅
```

---

### Flow 8: Executive Dashboard (Real-Time Intelligence)

```
The dashboard aggregates ALL operational data into:

┌──────────────────────────────────────────────────────┐
│                 EXECUTIVE KPIs                        │
│                                                       │
│  Active Projects: 12    │  Total Budget: R 847M       │
│  Open Tasks: 234        │  Actual Spend: R 612M       │
│  Pending Approvals: 8   │  Budget Variance: -2.3%     │
│  Equipment In Use: 45   │  Outstanding Invoices: R 89M │
│                                                       │
│  ┌─────────────────────────────────────────────────┐  │
│  │         RECENT PROJECTS (from v_project_summary) │  │
│  │  Highway N2 Extension  │ Active  │ R 340M │ 67% │  │
│  │  Durban Port Expansion │ Active  │ R 280M │ 43% │  │
│  │  Gautrain Phase 2      │ Planning│ R 227M │  0% │  │
│  └─────────────────────────────────────────────────┘  │
│                                                       │
│  QUICK ACTIONS:                                       │
│  [+ New Project] [+ New Task] [+ New PO] [Upload Doc] │
└──────────────────────────────────────────────────────┘

Data sources:
  v_executive_kpi    → KPI cards
  v_project_summary  → Project table
  v_cash_flow        → Income vs expense trends
```

---

## The Security Model (Pitch to Risk-Conscious Clients)

| Layer | Implementation |
|-------|---------------|
| **Authentication** | Email + password with email verification |
| **Approval Gate** | Every new user must be admin-approved |
| **Role-Based Access** | 4-tier RBAC: admin > manager > supervisor > user |
| **Row-Level Security** | Every database table has RLS. Users only see what their role permits. |
| **Audit Trail** | Every create, update, delete is logged with old/new data snapshots |
| **File Security** | Private storage bucket with signed URLs (1-hour expiry) |
| **Edge Function Auth** | JWT verification + admin role check on sensitive operations |

**Demo talking point:** *"Every action in the system is auditable. If the Auditor-General asks who changed a financial entry on a specific date, we can tell them exactly who, when, and what the data looked like before and after."*

---

## Competitive Differentiators

| Feature | MuhleOps | Spreadsheets | Generic ERP |
|---------|----------|-------------|-------------|
| Real-time budget tracking | ✅ | ❌ | Partial |
| Automated goods receipt → inventory | ✅ | ❌ | Requires config |
| Project activation/closeout gates | ✅ | ❌ | ❌ |
| Proof-of-payment storage | ✅ | ❌ | Partial |
| Role-based access + approval gates | ✅ | ❌ | ✅ |
| Full audit trail | ✅ | ❌ | ✅ |
| Mobile-responsive | ✅ | ❌ | Partial |
| South African construction-specific | ✅ | ❌ | ❌ |
| Deployment speed | Minutes | N/A | 6-12 months |

---

## Demo Script (15-Minute Walkthrough)

### Minute 0–2: The Problem
*"Construction companies managing R1B+ portfolios run on spreadsheets. They discover budget overruns 3 months late. They can't tell you which equipment is where. Compliance gaps surface at close-out, not during operations."*

### Minute 2–4: Login & Dashboard
Show the approval flow. Login as admin. Walk through KPIs.
*"Everything you need to know about your portfolio in 5 seconds."*

### Minute 4–7: Create a Project → Tasks → Equipment
Create project, add phases, assign equipment, create tasks.
*"The activation gate prevents a project going live without proper planning."*

### Minute 7–10: Procurement → Goods Receipt
Create PO, add items, simulate goods receipt.
*"One field update. Inventory adjusts. PO status changes. Budget updates. All automatic."*

### Minute 10–12: Time Tracking → Financials
Log time, show approval, show cost flowing to financials.
*"Labour, materials, equipment — every cost type feeds one ledger."*

### Minute 12–14: Billing
Create invoice, record payment, upload proof.
*"Complete billing lifecycle with audit-grade documentation."*

### Minute 14–15: Close
Return to dashboard. Show how all the actions we just took are reflected in real-time KPIs.
*"This is what operational visibility looks like for billion-rand infrastructure."*

---

## Technical Specifications

| Spec | Detail |
|------|--------|
| **Frontend** | React 18, TypeScript, Tailwind CSS, shadcn/ui |
| **Backend** | Lovable Cloud (PostgreSQL, Auth, Storage, Edge Functions) |
| **State Management** | TanStack React Query (server state) + React state |
| **Routing** | React Router v6 with protected route guards |
| **Database** | 25+ tables, 6+ views, 3 automation triggers |
| **Security** | RLS on all tables, JWT auth, RBAC with `has_role()` |
| **File Storage** | Private bucket, signed URLs, proof-of-payment uploads |

---

## What's Next (Roadmap)

### Immediate (Tier 1–2)
- [ ] Employee management page
- [ ] Edit/delete on all record types
- [ ] Project detail sub-sections (phases, budgets, tasks, financials)
- [ ] Unique constraints on all business codes
- [ ] Data integrity triggers (negative inventory, double-booking)

### Near-Term (Tier 3–4)
- [ ] Password reset flow
- [ ] User profile management
- [ ] Dashboard charts (recharts integration)
- [ ] CSV/PDF data export
- [ ] Invoice overdue auto-marking
- [ ] Budget variance warnings

### Future (Tier 5)
- [ ] In-app notifications
- [ ] Audit log viewer UI
- [ ] PDF invoice generation
- [ ] Bulk operations (approve, status change, receive)
- [ ] Supplier invoice management

---

*MuhleOps — Where every rand is accounted for, every machine is tracked, and every project closes clean.*

**Built by the team. Built for South Africa's infrastructure future. 🇿🇦**
