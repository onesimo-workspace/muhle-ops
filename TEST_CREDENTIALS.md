# 🔐 MuhleOps Development Test Credentials

> ⚠️ **DEVELOPMENT ONLY** - These credentials are for LOCAL testing only.  
> Never use in production or share in public repositories.

## 🚀 Quick Start

```bash
# 1. Set service key
export SUPABASE_SERVICE_KEY="your_service_role_key"

# 2. Create test accounts
npm run seed:dev-accounts

# 3. Start dev server
npm run dev

# 4. Log in at http://localhost:5173
```

## 📧 Test Account Credentials

All test accounts use the same password for easy memory during development.

### Admin Account (Full Access)
```
Email:    admin@muhleops.co.za
Password: Dev@12345
Role:     Admin
```
**Access:** All modules, user management, system settings

### Manager Account (Projects & Approvals)
```
Email:    manager@muhleops.co.za
Password: Dev@12345
Role:     Manager
```
**Access:** Project reviews, inquiry approvals, BOQ management

### Supervisor Account (Operations)
```
Email:    supervisor@muhleops.co.za
Password: Dev@12345
Role:     Supervisor
```
**Access:** Survey creation, resource management, crew assignments

### User Account (Basic Access)
```
Email:    user@muhleops.co.za
Password: Dev@12345
Role:     User
```
**Access:** Inquiry submission, document upload, project viewing

## 🔄 Testing Workflows

### Test UC01: Inquiry Management
```bash
# Login as: user@muhleops.co.za
# 1. Submit inquiry from client portal
# 2. Logout, login as: manager@muhleops.co.za
# 3. Review and approve/reject inquiry
```

### Test UC02: Site Surveys
```bash
# Login as: supervisor@muhleops.co.za
# 1. Create survey with GPS location
# 2. Add risk assessment
# 3. Upload survey photos
```

### Test UC03: BOQ Management
```bash
# Login as: manager@muhleops.co.za
# 1. Create BOQ for project
# 2. Add line items
# 3. Verify auto-calculations
```

### Test UC04: Resource Management
```bash
# Login as: supervisor@muhleops.co.za
# 1. Register crew availability
# 2. Create assignments
# 3. Track resource allocation
```

### Test UC05: Service Agreements
```bash
# Login as: manager@muhleops.co.za
# 1. Create agreement
# 2. Add milestones
# 3. Record payments
```

## 🛠 Common Tasks

### Change Password (After Logging In)
```
Settings > Account > Change Password
```

### Reset All Accounts
```bash
# Delete all dev accounts
supabase db push --reset

# Or delete specific account in Supabase Dashboard:
# Authentication > Users > Select > Delete
```

### Add New Test Role

Edit `scripts/seed-dev-accounts.ts`:
```typescript
testAccounts.push({
  email: "client@muhleops.co.za",
  password: DEVELOPMENT_PASSWORD,
  role: "user",
  fullName: "Client User",
});
```

Then run: `npm run seed:dev-accounts`

### Verify Accounts Created
```bash
# Check Supabase
supabase status

# Or check Supabase Dashboard > Authentication > Users
```

## 📊 Role Permissions Reference

| Feature | Admin | Manager | Supervisor | User |
|---------|-------|---------|------------|------|
| Submit Inquiry | ✅ | ✅ | ✅ | ✅ |
| Review Inquiry | ✅ | ✅ | ❌ | ❌ |
| Create Survey | ✅ | ✅ | ✅ | ❌ |
| Create BOQ | ✅ | ✅ | ❌ | ❌ |
| Register Crew | ✅ | ✅ | ✅ | ❌ |
| Assign Resources | ✅ | ✅ | ✅ | ❌ |
| Create Agreement | ✅ | ✅ | ❌ | ❌ |
| Record Payment | ✅ | ✅ | ❌ | ❌ |
| System Settings | ✅ | ❌ | ❌ | ❌ |
| Manage Users | ✅ | ❌ | ❌ | ❌ |

## ⚠️ Important Notes

1. **These passwords are WEAK and known** - For development only
2. **All accounts are pre-confirmed** - No email verification needed
3. **Auto-login for testing** - Remove in production setup
4. **Same password for all accounts** - Easier to remember, never do this in production
5. **Monitor email pattern** - `<role>@muhleops.co.za` for consistency
6. **Database records included** - Accounts are in auth AND user_roles table
7. **Rerun script safely** - It skips existing accounts, won't create duplicates

## 🔍 Troubleshooting

### "Account already exists"
```bash
# Delete and recreate
supabase db push --reset
npm run seed:dev-accounts
```

### Can't log in
1. Check email spelling: `role@muhleops.co.za`
2. Check password: `Dev@12345`
3. Check browser console for errors
4. Verify `.env.local` has correct SUPABASE_URL

### Wrong role assigned
1. Check Supabase Dashboard > user_roles table
2. Manually update role if needed
3. Refresh app to reload permissions

## 🚀 Next Steps

1. **Log in** with any test account above
2. **Explore** different views based on role
3. **Test workflows** using the workflow tests
4. **Read code** in responsible areas
5. **Ask questions** when stuck

## 📚 Related Documentation

- [SEED_GUIDE.md](./SEED_GUIDE.md) - Detailed seeding guide
- [../../FINAL_DEPLOYMENT_COMPLETE.md](../../FINAL_DEPLOYMENT_COMPLETE.md) - Production deployment
- [../../START_HERE.md](../../START_HERE.md) - Getting started

---

**Last Updated:** April 4, 2026  
**Status:** ✅ Development Ready  
**For Help:** Check SEED_GUIDE.md for troubleshooting
