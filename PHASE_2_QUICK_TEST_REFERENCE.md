# Phase 2 Quick Reference - Test Execution Commands

**Fast Path to Validation:**

## 🚀 Execute All Tests (5 minutes)

```bash
cd muhle-ops

# 1. Run all Phase 2 tests
npm run test -- src/test/phase2_*.test.ts src/test/uc0*.test.ts src/test/authorization*.test.ts

# Expected: ✅ 80+ tests pass
# Duration: ~2-3 minutes
```

## 📋 Run Individual Test Suites

```bash
# Database migration validation (200+ lines, 20+ tests)
npm run test -- src/test/phase2_migrations.test.ts

# UC01 Inquiry workflow (350+ lines, 15+ tests)
npm run test -- src/test/uc01_inquiry_workflow.test.ts

# UC02 Survey GPS (400+ lines, 15+ tests)
npm run test -- src/test/uc02_survey_gps.test.ts

# UC03 BOQ Calculations (450+ lines, 20+ tests)
npm run test -- src/test/uc03_boq_calculations.test.ts

# Authorization & RBAC (500+ lines, 20+ tests)
npm run test -- src/test/authorization_rbac.test.ts
```

## 📊 Test Summary by Coverage Area

| Test File | Lines | Tests | What It Validates |
|-----------|-------|-------|-------------------|
| `phase2_migrations.test.ts` | 200+ | 20+ | Database tables, columns, views, RLS, triggers |
| `uc01_inquiry_workflow.test.ts` | 350+ | 15+ | Inquiry form, validation, workflow, authorization |
| `uc02_survey_gps.test.ts` | 400+ | 15+ | GPS capture, permissions, survey CRUD, metadata |
| `uc03_boq_calculations.test.ts` | 450+ | 20+ | Cost math, contingency, currency, approvals |
| `authorization_rbac.test.ts` | 500+ | 20+ | Routes, roles, RLS policies, edge cases |
| **TOTAL** | **1,900+** | **80+** | **All Phase 2 UC01-UC03 features** |

## 💾 Apply Database Migrations

### Option 1: Supabase Web Console (Recommended)

1. Navigate to: https://app.supabase.com
2. Select project: `pxujfozyottnqberkulq`
3. Go to: SQL Editor → New Query
4. Copy-paste each migration file:
   - `supabase/migrations/20260401000001_add_inquiries_table.sql`
   - `supabase/migrations/20260401000002_add_site_surveys_table.sql`
   - `supabase/migrations/20260401000003_add_boq_tables.sql`
5. Run each query
6. Check: Tables appear in Database → Tables

### Option 2: Supabase CLI

```bash
# Login
supabase login

# Link project
supabase link --project-ref pxujfozyottnqberkulq

# Apply migrations
supabase db push
```

## ✅ Verify Migrations Applied

```sql
-- Check tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema='public' 
AND table_name IN (
  'inquiries', 'site_surveys', 'site_survey_photos',
  'survey_observations', 'survey_risks', 'boq_headers',
  'boq_line_items', 'supplier_quotes', 'boq_approvals'
);

-- Result: Should return 9 rows

-- Check RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname='public'
AND tablename IN ('inquiries', 'site_surveys', 'boq_headers');

-- Result: All should show rowsecurity = true

-- Check views exist
SELECT table_name FROM information_schema.views
WHERE table_schema='public' AND table_name LIKE 'v_%';

-- Result: Should include v_inquiry_summary, v_site_survey_summary, etc.
```

## 🧪 Manual Testing Workflow

```bash
# 1. Start dev server
npm run dev

# Browser: http://localhost:5173

# 2. Test UC01: Inquiry submission → approval
# - Log in as client → Submit inquiry
# - Log in as admin → Approve inquiry
# - Status should progress through workflow

# 3. Test UC02: Survey GPS capture
# - Log in as engineer → Create survey
# - Allow GPS permission → Captures current location
# - Should see coordinates in list

# 4. Test UC03: BOQ calculations
# - Log in as QS → Create BOQ
# - Add line items
# - Verify: Line total, subtotal, contingency, total auto-calculate
# - Verify: Currency formatted as "R 1,234,567.89"

# 5. Test Authorization
# - Try accessing routes with different roles
# - Verify: Non-authorized users see "Permission denied"
# - Verify: Unauthenticated users redirected to login
```

## 📈 Expected Test Results

```
✓ phase2_migrations.test.ts (20 tests)
✓ uc01_inquiry_workflow.test.ts (15 tests)
✓ uc02_survey_gps.test.ts (15 tests)
✓ uc03_boq_calculations.test.ts (20 tests)
✓ authorization_rbac.test.ts (20 tests)

Test Files: 5 passed (5)
Total Tests: 80+ passed (80+)
Success Rate: 100%
Duration: ~2-3 minutes
```

## 🐛 Debugging Failed Tests

```bash
# Run tests with verbose output
npm run test -- --reporter=verbose src/test/phase2_*.test.ts

# Run specific test
npm run test -- -t "should calculate line total"

# Run tests in watch mode (tests re-run on code changes)
npm run test:watch

# Run tests with UI (interactive)
npm run test -- --ui
```

## 📝 Test File Locations

All test files in `src/test/`:

```
src/test/
├── phase2_migrations.test.ts      (Database schema validation)
├── uc01_inquiry_workflow.test.ts   (Inquiry submission & approval)
├── uc02_survey_gps.test.ts         (GPS capture & surveys)
├── uc03_boq_calculations.test.ts   (Cost calculations)
├── authorization_rbac.test.ts      (Role-based access control)
├── example.test.ts                 (Example test)
└── setup.ts                        (Test configuration)
```

## 🔍 Test Coverage Details

### Database Tests (phase2_migrations.test.ts)
- ✅ Inquiries table + columns
- ✅ Site surveys table + GPS columns
- ✅ BOQ tables + calculation columns
- ✅ Views for data aggregation
- ✅ RLS policies enabled
- ✅ Triggers for auto-calculations

### Workflow Tests (uc01-03_*.test.ts)
- ✅ Form validation (required fields, ranges)
- ✅ Data submission
- ✅ Status progression
- ✅ Cost calculations (manual verification in tests)
- ✅ Approval workflows
- ✅ UI state updates

### Authorization Tests (authorization_rbac.test.ts)
- ✅ Route protection (authenticated+approved users only)
- ✅ Role-based access (engineer/manager/QS/admin)
- ✅ RLS policies (users see own data only)
- ✅ Permission denied messaging
- ✅ Redirect on unauthorized access
- ✅ Edge cases (deleted users, role transitions)

## 🎯 Success Criteria

All of the following must be true:

- [ ] 80+ tests pass
- [ ] No console errors
- [ ] No TypeScript errors
- [ ] `npm run build` succeeds
- [ ] Manual workflows test successfully
- [ ] All roles can access appropriate routes
- [ ] Non-authorized users blocked correctly
- [ ] Cost calculations are accurate
- [ ] GPS coordinates captured with correct precision
- [ ] Inquiry workflow completes end-to-end

## 🚀 Next Steps

1. **Run tests:** `npm run test`
2. **Apply migrations:** Use Supabase Web Console or CLI
3. **Manual testing:** `npm run dev` and test workflows
4. **Deploy:** Push to production when all tests pass

## 📞 Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| Tests fail with "table not found" | Apply migrations to database |
| GPS tests fail | In tests, geolocation is mocked correctly |
| Auth tests fail | Verify auth hooks are mocked |
| Permission tests fail | Check role assignments in test data |
| Calculations off | Verify formulas: qty×rate, sum, subtotal×%, etc |

---

**Save this file for quick reference during testing!**
