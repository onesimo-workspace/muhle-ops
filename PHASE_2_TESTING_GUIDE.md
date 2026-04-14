# Phase 2 Testing Guide - Complete Checklist

**Status:** Ready for Testing & Deployment  
**Date:** April 2025  
**Version:** 1.0

---

## 🎯 Testing Objectives

Verify that:
1. ✅ All 3 database migrations apply successfully
2. ✅ Inquiry submission → admin approval workflow works end-to-end
3. ✅ Survey creation captures GPS coordinates correctly
4. ✅ BOQ cost calculations are accurate
5. ✅ Role-based access control enforces permissions
6. ✅ Protected routes redirect unauthorized users

---

## 📋 Part 1: Database Migration Validation

### Step 1.1: Verify Supabase CLI Installation

```bash
# Check if Supabase CLI is installed
supabase --version

# If not installed, install it via:
# Windows: choco install supabase-cli
# Mac: brew install supabase-cli
# Linux: curl -fsSL https://raw.githubusercontent.com/supabase/cli/main/install.sh | sh
```

### Step 1.2: Check Migration Files

All 3 migration files should exist:

```bash
cd muhle-ops
ls supabase/migrations/202604*

# Expected output:
# 20260401000001_add_inquiries_table.sql
# 20260401000002_add_site_surveys_table.sql
# 20260401000003_add_boq_tables.sql
```

### Step 1.3: Review Migration Contents

```bash
# Review UC01 Inquiries migration
cat supabase/migrations/20260401000001_add_inquiries_table.sql

# Review UC02 Surveys migration
cat supabase/migrations/20260401000002_add_site_surveys_table.sql

# Review UC03 BOQ migration
cat supabase/migrations/20260401000003_add_boq_tables.sql
```

**Expected Results:**
- 150 lines of SQL for inquiries
- 250 lines of SQL for surveys
- 280 lines of SQL for BOQ
- All include RLS policies and triggers

### Step 1.4: Apply Migrations via Supabase Web Console

**Recommended: Use Supabase Web Console (Easiest)**

1. Go to: https://app.supabase.com
2. Select project: `pxujfozyottnqberkulq`
3. Navigate: SQL Editor
4. Click: "New Query"
5. Copy-paste contents of first migration file
6. Click: "Run"
7. Verify: Table created (check Tables tab in left sidebar)
8. Repeat for migrations 2 and 3

**Alternative: Use Supabase CLI**

```bash
# Login to Supabase
supabase login

# Link to project
supabase link --project-ref pxujfozyottnqberkulq

# Apply migrations
supabase db pull  # If you want to sync from cloud

# Or manually run each migration
supabase db push  # Push local migrations to cloud
```

### Step 1.5: Verify Table Creation

After applying migrations, check tables exist:

**Via Supabase Web Console:**
1. Go to: Database → Tables
2. Verify these tables exist:
   - `inquiries`
   - `site_surveys`
   - `site_survey_photos`
   - `survey_observations`
   - `survey_risks`
   - `boq_headers`
   - `boq_line_items`
   - `supplier_quotes`
   - `boq_approvals`

**Via SQL Query:**

```sql
-- Check all new tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema='public' 
AND table_name IN (
  'inquiries', 'site_surveys', 'site_survey_photos',
  'survey_observations', 'survey_risks', 'boq_headers',
  'boq_line_items', 'supplier_quotes', 'boq_approvals'
);

-- Should return 9 rows
```

### Step 1.6: Verify RLS Policies

```sql
-- Check RLS is enabled on critical tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname='public'
AND tablename IN ('inquiries', 'site_surveys', 'boq_headers');

-- Should show rowsecurity = true for all
```

### Step 1.7: Verify Triggers

```sql
-- Check triggers are created
SELECT trigger_name, event_manipulation, event_object_table
FROM information_schema.triggers
WHERE trigger_schema='public';

-- Should see triggers like:
-- update_site_surveys_timestamp
-- calculate_boq_line_total
-- update_boq_totals_on_insert
```

### Step 1.8: Verify Views

```sql
-- Check views exist
SELECT table_name
FROM information_schema.views
WHERE table_schema='public'
AND table_name LIKE 'v_%';

-- Should include:
-- v_inquiry_summary
-- v_site_survey_summary
-- v_survey_risks_matrix
-- v_boq_cost_breakdown
-- v_boq_category_summary
```

---

## 🧪 Part 2: Automated Test Suite

### Step 2.1: Install Test Dependencies

```bash
cd muhle-ops
npm install @testing-library/react @testing-library/user-event @vitest/ui --save-dev
```

### Step 2.2: Run Migration Validation Tests

```bash
# Run database migration tests
npm run test -- phase2_migrations.test.ts

# Expected: All 20+ tests pass
# Tests verify:
# - Tables exist
# - Columns are correct
# - Views exist
# - RLS policies enabled
```

**Sample Output:**
```
✓ phase2_migrations.test.ts (20)
  ✓ UC01: Inquiries Table (3)
    ✓ should have inquiries table
    ✓ should have required columns in inquiries table
    ✓ should have v_inquiry_summary view
  ✓ UC02: Site Surveys Tables (5)
    ✓ should have site_surveys table
    ... [more tests]
  ✓ UC03: BOQ Tables (6)
    ✓ should have boq_headers table
    ... [more tests]
  ✓ RLS Policies (3)
    ✓ should have RLS enabled on inquiries table
    ... [more tests]

Test Files: 1 passed (1)
Tests: 20 passed (20)
Start at: [timestamp]
Duration: 1.23s
```

### Step 2.3: Run UC01 Inquiry Workflow Tests

```bash
# Run inquiry workflow tests
npm run test -- uc01_inquiry_workflow.test.ts

# Expected: All inquiry tests pass
# Tests verify:
# - Form renders with all fields
# - Validation works
# - Submission succeeds
# - Admin can review/approve/reject
# - Authorization enforced
```

### Step 2.4: Run UC02 Survey GPS Tests

```bash
# Run survey GPS tests
npm run test -- uc02_survey_gps.test.ts

# Expected: All GPS capture tests pass
# Tests verify:
# - Geolocation permission requested
# - GPS coordinates captured
# - Manual coordinate entry works
# - Survey list displays correctly
# - GPS data stored with correct precision
```

### Step 2.5: Run UC03 BOQ Calculation Tests

```bash
# Run BOQ calculation tests
npm run test -- uc03_boq_calculations.test.ts

# Expected: All calculation tests pass
# Tests verify:
# - Line total calculated: quantity × rate
# - Subtotal calculated from line items
# - Contingency calculated: subtotal × %
# - Total calculated: subtotal + contingency
# - Currency formatted correctly
# - Various contingency percentages work
```

### Step 2.6: Run Authorization Tests

```bash
# Run authorization and RBAC tests
npm run test -- authorization_rbac.test.ts

# Expected: All authorization tests pass
# Tests verify:
# - Route protection working
# - Role-based access enforced
# - RLS policies prevent unauthorized queries
# - Permission denied shown for non-authorized users
# - Login prompt shown for unauthenticated users
```

### Step 2.7: Run All Tests Together

```bash
# Run all Phase 2 tests
npm run test -- phase2_*.test.ts uc0*.test.ts authorization*.test.ts

# Expected output: 80+ tests pass
# Summary should show:
# - 20-25 migration tests
# - 15-20 inquiry workflow tests
# - 15-20 survey GPS tests
# - 20-25 BOQ calculation tests
# - 20-25 authorization tests
```

### Step 2.8: Run Tests in Watch Mode

```bash
# For development - tests re-run on code changes
npm run test:watch -- phase2_

# Or use UI for interactive testing
npm run test -- --ui
```

---

## 🧑‍💼 Part 3: Manual Workflow Testing

### Step 3.1: Test UC01 - Inquiry Submission → Approval

**Prerequisites:**
- App running locally: `npm run dev`
- Browser: http://localhost:5173
- Test accounts needed: 1 client, 1 admin

**Test Steps:**

1. **Client Account - Submit Inquiry**
   - [ ] Log out if needed
   - [ ] Navigate to: `/inquiries`
   - [ ] Fill form:
     - Project Name: "Test Construction Project"
     - Scope: "Complete building renovation including structural work"
     - Location: "Durban, KZN"
     - Contact Email: (auto-filled with logged-in email)
     - Budget Min: 250000
     - Budget Max: 500000
   - [ ] Click "Submit Inquiry"
   - [ ] Verify: Success message appears
   - [ ] Verify: Form resets

2. **Admin Account - Review Inquiry**
   - [ ] Log in as admin
   - [ ] Navigate to: `/admin/inquiries`
   - [ ] Filter: Click "Submitted" tab
   - [ ] Should see: "Test Construction Project" in list
   - [ ] Click: "Review" button
   - [ ] In modal:
     - [ ] Verify: All project details display correctly
     - [ ] Add note: "Approved - within budget limits"
     - [ ] Click: "Approve" button
     - [ ] Confirm: Approval dialog appears
     - [ ] Click: "Approve" to confirm
   - [ ] Verify: Success message "Inquiry approved successfully"
   - [ ] Verify: Inquiry status changed to "approved"

3. **Test Rejection**
   - [ ] Submit another inquiry
   - [ ] As admin, review it
   - [ ] Add note: "Budget exceeds our capacity"
   - [ ] Click: "Reject"
   - [ ] Confirm: Rejection dialog
   - [ ] Verify: Status changed to "rejected"

**Expected Results:**
- ✅ Form validates required fields
- ✅ Submission stores data in database
- ✅ Admin can view all inquiries
- ✅ Approval/rejection workflow works
- ✅ Status updates correctly
- ✅ Review notes are saved

---

### Step 3.2: Test UC02 - Survey Creation with GPS

**Prerequisites:**
- App running locally
- Test accounts: 1 engineer, 1 manager
- Browser geolocation permission enabled

**Test Steps:**

1. **Engineer Account - Create Survey with GPS**
   - [ ] Log in as engineer
   - [ ] Allow browser geolocation permission (when prompted)
   - [ ] Navigate to: `/surveys`
   - [ ] Should see: Message "Location captured" with GPS coordinates
   - [ ] Click: "New Survey"
   - [ ] In dialog:
     - [ ] Select Project: (from dropdown)
     - [ ] Title: "Foundation Assessment"
     - [ ] Date: (today's date)
     - [ ] Address: "123 Construction Site"
     - [ ] Click: "Use Current Location" button
     - [ ] Verify: Coordinates populated with current location
     - [ ] Click: "Create Survey"
   - [ ] Verify: "Survey created successfully" message

2. **Verify Survey Appears in List**
   - [ ] On main surveys page
   - [ ] Should see: "Foundation Assessment" in list
   - [ ] Should show: GPS icon with address
   - [ ] Should show: Photo count (initially 0)
   - [ ] Should show: Risk count (initially 0)
   - [ ] Click: "View Details"
   - [ ] Verify: GPS coordinates display correctly

3. **Test Manual GPS Entry**
   - [ ] Create another survey
   - [ ] Don't use "Use Current Location"
   - [ ] Manually enter:
     - Latitude: -29.8587
     - Longitude: 31.0277
   - [ ] Create survey
   - [ ] Verify: Coordinates saved correctly

**Expected Results:**
- ✅ Geolocation permission request appears
- ✅ Current location captured automatically
- ✅ Manual GPS entry works
- ✅ GPS coordinates stored with precision
- ✅ Surveys display in list with location info
- ✅ Survey details show GPS coordinates

**Common Issues:**
- GPS not working: Check browser security settings (requires HTTPS for production)
- Permission denied: Grant permission or test with manual entry

---

### Step 3.3: Test UC03 - BOQ Creation & Cost Calculations

**Prerequisites:**
- App running locally
- Test account: 1 QS/manager
- Test project should exist

**Test Steps:**

1. **Create BOQ**
   - [ ] Log in as QS
   - [ ] Navigate to: `/boq`
   - [ ] Click: "New BOQ"
   - [ ] In dialog:
     - [ ] Project: Select test project
     - [ ] Title: "Main Building - Detailed Estimate"
     - [ ] Date: (today's date)
     - [ ] Reference: "BOQ-2025-001"
     - [ ] Contingency: 10 (default)
     - [ ] Click: "Create BOQ"
   - [ ] Verify: "BOQ created successfully"

2. **Verify BOQ in List**
   - [ ] BOQ should appear in table
   - [ ] Status: "draft" (gray badge)
   - [ ] Total Amount: R 0 (no line items yet)
   - [ ] Total with Contingency: R 0

3. **Test Cost Calculations (Conceptual)**
   - [ ] In database, manually add line items:
     ```sql
     INSERT INTO boq_line_items (boq_id, category, item_number, description, quantity, unit_rate, unit_of_measure)
     VALUES ('boq-id', 'Structural', 1, 'Concrete slab', 100, 500, 'm2');
     ```
   - [ ] Expected calculations:
     - Line Total: 100 × 500 = 50,000
     - Subtotal: 50,000
     - Contingency (10%): 5,000
     - Total: 55,000
   - [ ] Refresh BOQ list
   - [ ] Verify: Amounts display correctly

4. **Test Contingency Percentage**
   - [ ] Change contingency to 15% (if edit enabled)
   - [ ] Should recalculate:
     - Contingency: 50,000 × 0.15 = 7,500
     - Total: 57,500
   - [ ] Verify: Formatting shows "R 57,500.00"

5. **Test Currency Formatting**
   - [ ] All amounts should show:
     - Currency symbol: "R"
     - Thousands separator: ","
     - 2 decimal places: ".00"
   - [ ] Example: "R 1,234,567.89"

**Expected Results:**
- ✅ BOQ creates successfully
- ✅ Default contingency is 10%
- ✅ Line items calculate correctly
- ✅ Subtotal auto-calculates
- ✅ Contingency amount calculates
- ✅ Total with contingency calculates
- ✅ Currency formatting is correct
- ✅ Draft BOQ can be edited/deleted
- ✅ Approved BOQ is locked

---

## 🔐 Part 4: Authorization & Permission Testing

### Step 4.1: Test Route Protection

**Test Access Control:**

| Route | Anonymous | User | Engineer | Manager | Admin | Supervisor | QS |
|-------|-----------|------|----------|---------|-------|-----------|-----|
| `/` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/inquiries` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/admin/inquiries` | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| `/surveys` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `/boq` | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ |

**Test Steps:**

1. **Test Anonymous Access**
   - [ ] Log out
   - [ ] Try to access `/inquiries`
   - [ ] Verify: Redirected to `/auth`
   - [ ] Try to access `/admin/inquiries`
   - [ ] Verify: Redirected to `/auth`

2. **Test Role-Based Access**
   - [ ] Log in as `user` (non-privileged)
   - [ ] Navigate to `/admin/inquiries`
   - [ ] Verify: Permission denied message
   - [ ] Navigate to `/surveys`
   - [ ] Verify: Permission denied message
   - [ ] Navigate to `/boq`
   - [ ] Verify: Permission denied message

3. **Test Engineer Access**
   - [ ] Log in as `engineer`
   - [ ] Navigate to `/surveys`
   - [ ] Verify: Access granted
   - [ ] Navigate to `/boq`
   - [ ] Verify: Permission denied

4. **Test Admin Access**
   - [ ] Log in as `admin`
   - [ ] Navigate to `/admin/inquiries`
   - [ ] Verify: Access granted
   - [ ] Navigate to `/surveys`
   - [ ] Verify: Access granted
   - [ ] Navigate to `/boq`
   - [ ] Verify: Access granted

### Step 4.2: Test Data-Level Authorization (RLS)

**UC01 - Verify Client Can't See Other Inquiries**

```sql
-- Login as client-1
-- Query their inquiries
SELECT * FROM inquiries WHERE submitted_by = auth.uid();
-- Should return only their own inquiries

-- Try to query another client's inquiries (should fail/return 0)
SELECT * FROM inquiries WHERE submitted_by = 'other-client-id';
-- RLS policy should prevent this
```

**UC02 - Verify Engineer Can't See All Surveys**

```sql
-- Login as engineer-1
-- Query should only return surveys for assigned projects
SELECT * FROM site_surveys;
-- Should only return surveys where engineer is in project_team
```

**UC03 - Verify QS Can't Edit Approved BOQs**

```sql
-- Login as QS
-- Try to update approved BOQ
UPDATE boq_headers SET title = 'Modified' WHERE id = 'approved-boq-id';
-- RLS policy should prevent this (only draft/rejected can be updated)
```

### Step 4.3: Test Permission Denied Messaging

**Verify UI Messages:**

- [ ] Anonymous at `/inquiries` → "Sign in to submit inquiry"
- [ ] Non-admin at `/admin/inquiries` → "You don't have permission"
- [ ] Non-engineer at `/surveys` → "You don't have permission"
- [ ] Non-QS at `/boq` → "You don't have permission"

---

## 📊 Part 5: Data Validation Testing

### Step 5.1: Form Validation - UC01 Inquiries

```bash
# Test required fields
- [ ] Submit empty form → "Please fill in all required fields"
- [ ] Missing project name → "Project name is required"
- [ ] Missing scope → "Scope of work is required"
- [ ] Missing location → "Project location is required"
- [ ] Missing email → "Email is required"

# Test special validation
- [ ] Budget min > max → "Minimum budget must be less than maximum"
- [ ] Invalid email format → Email validation error
- [ ] Empty phone (optional) → Should accept
```

### Step 5.2: Budget Range Validation

```bash
- [ ] Valid range: min=100,000, max=500,000 → Accept
- [ ] Equal values: min=500,000, max=500,000 → Accept
- [ ] Invalid range: min=500,000, max=100,000 → Reject
- [ ] Negative values → Reject or handle
- [ ] Zero values → Accept (for optional field)
```

### Step 5.3: GPS Coordinate Validation

```bash
- [ ] Valid latitude: -29.8587 → Accept
- [ ] Valid longitude: 31.0277 → Accept
- [ ] Invalid latitude > 90 → Reject or handle
- [ ] Invalid longitude > 180 → Reject or handle
- [ ] High precision: -29.85937645 → Accept (8 decimal places)
```

### Step 5.4: BOQ Calculation Validation

```bash
- [ ] Quantity × Unit Rate = Line Total
  - 100 × 500 = 50,000 ✓
  - 123.45 × 678.90 = 83,783.01 ✓

- [ ] Sum of Line Totals = Subtotal
  - [50k, 60k, 50k] = 160k ✓

- [ ] Subtotal × Contingency % = Contingency Amount
  - 500,000 × 10% = 50,000 ✓
  - 500,000 × 15% = 75,000 ✓

- [ ] Subtotal + Contingency = Total
  - 500,000 + 50,000 = 550,000 ✓
```

---

## ✅ Test Completion Checklist

### Database Tests
- [ ] All 3 migrations applied successfully
- [ ] 9 new tables created
- [ ] 6 views created
- [ ] RLS policies enabled on all tables
- [ ] Triggers verified for auto-calculations

### UC01 Inquiry Tests
- [ ] Client can submit inquiry form
- [ ] Form validation works correctly
- [ ] Inquiry status progresses through workflow
- [ ] Admin can view all inquiries
- [ ] Admin can approve inquiries
- [ ] Admin can reject inquiries with notes
- [ ] Approved status displays in dashboard

### UC02 Survey Tests
- [ ] GPS permission requested
- [ ] Current location captured
- [ ] Manual GPS entry works
- [ ] Surveys display in list
- [ ] Survey details show locations
- [ ] Photo/risk/observation counts display
- [ ] High-precision coordinates stored

### UC03 BOQ Tests
- [ ] BOQ creates successfully
- [ ] Default contingency is 10%
- [ ] Line items calculate correctly
- [ ] Subtotal auto-calculates from items
- [ ] Contingency amount calculates
- [ ] Total with contingency calculates
- [ ] Currency formatting correct
- [ ] Draft BOQs are editable
- [ ] Approved BOQs are locked

### Authorization Tests
- [ ] Unauthenticated users redirected
- [ ] Non-admin blocked from `/admin/inquiries`
- [ ] Non-engineer blocked from `/surveys`
- [ ] Non-QS blocked from `/boq`
- [ ] RLS policies prevent unauthorized queries
- [ ] Permission denied messages display
- [ ] Data filtering works by user/role

### All Tests Pass
- [ ] npm run test passes 80+ tests
- [ ] No console errors
- [ ] No TypeScript errors
- [ ] App builds successfully
- [ ] No performance issues

---

## 🚀 Deployment Readiness

### Pre-Deployment Checklist

- [ ] All database migrations applied
- [ ] All test suites passing (80+ tests)
- [ ] Manual workflows tested completely
- [ ] Authorization verified for all roles
- [ ] No console warnings or errors
- [ ] App builds without errors
- [ ] Code reviewed by another developer

### Deployment Steps

```bash
# 1. Commit all code
git add .
git commit -m "Phase 2: UC01-UC03 implementation - all tests passing"

# 2. Push to develop (automatic staging deployment)
git push origin develop

# 3. Test in staging environment
# Navigate to: https://staging.muhleops.app
# Run manual smoke tests
# Verify: No errors in browser console

# 4. Push to main (automatic production deployment)
git push origin main

# 5. Monitor production
# Check application insights/logs
# Verify: No errors in production
```

---

## 📞 Troubleshooting

### Issue: Migrations fail to apply

```
Error: Relation "inquiries" already exists
Solution: Drop all Phase 2 tables and reapply
```

### Issue: GPS not working

```
Error: Geolocation not available
Causes:
- HTTPS required (configure for local via ngrok)
- User denied permission (reset in browser settings)
- Browser not supporting Geolocation API

Solution: Test with manual GPS entry
```

### Issue: Tests failing with auth errors

```
Error: User not authenticated in tests
Solution: Ensure auth mocks configured correctly in test files
```

### Issue: RLS policies blocking queries

```
Error: Row-level security prevents access
Causes:
- User lacks proper role
- User not in project_team
- Trying to access another user's data

Solution: Verify role and project assignment
```

---

## 📈 Success Metrics

Once all tests pass:

✅ **Functionality:**
- 3 complete use cases implemented
- End-to-end workflows functional
- Cost calculations accurate
- GPS coordinates captured

✅ **Security:**
- Role-based access enforced
- Unauthorized access prevented
- Data isolation working
- RLS policies active

✅ **Reliability:**
- 80+ automated tests passing
- Manual workflows verified
- Permission denied messaging working
- Error handling in place

✅ **Deployment:**
- No console errors
- No TypeScript errors
- Builds successfully
- Ready for production

---

**Next Steps:** Deploy to staging, conduct final tests, deploy to production!
