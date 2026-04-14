# 🔐 Supabase Setup Guide for MuhleOps Authentication & Database

## Overview

MuhleOps uses Supabase for authentication and database management. This guide provides a complete step-by-step plan to set up Supabase locally for development, including all necessary tables, authentication configuration, and test accounts.

## Prerequisites

- **Supabase CLI**: Install from [supabase.com/docs/guides/cli](https://supabase.com/docs/guides/cli)
- **Docker**: Running locally for Supabase containers
- **Node.js & npm**: For running seed scripts
- **Git**: For version control
- **ts-node**: For running TypeScript seed scripts (`npm install -D ts-node`)

## Architecture Overview

### Supabase Components Used

1. **Authentication (Auth)**
   - Built-in user management
   - JWT-based sessions
   - Email/password authentication
   - Auto-created `auth.users` table

2. **Database (PostgreSQL)**
   - Custom application tables
   - Row Level Security (RLS) policies
   - Foreign key relationships
   - Audit logging

3. **Storage** (Optional)
   - File uploads for documents
   - "documents" bucket

### Key Tables Created

| Table | Purpose | Auth Dependency |
|-------|---------|----------------|
| `auth.users` | User accounts (auto-created) | N/A |
| `user_roles` | Role assignments | References `auth.users(id)` |
| `clients` | Client information | References `auth.users(id)` |
| `inquiries` | Project inquiries | References `auth.users(id)` |
| `audit_logs` | Change tracking | References `auth.users(id)` |
| `compliance_checklists` | Compliance items | References `auth.users(id)` |
| `equipment` | Equipment tracking | References `auth.users(id)` |
| `inventory` | Stock management | References `auth.users(id)` |
| `financials` | Financial records | References `auth.users(id)` |
| `workforce` | Employee data | References `auth.users(id)` |
| `documents` | File metadata | References `auth.users(id)` |

## Step-by-Step Setup Plan

### Phase 1: Environment Preparation

#### Step 1.1: Install Dependencies
```bash
# Install ts-node for running seed scripts
npm install -D ts-node

# Verify all prerequisites
supabase --version
docker --version
node --version
npm --version
```

#### Step 1.2: Navigate to Project Directory
```bash
cd /path/to/muhle-ops/muhle-ops
```

#### Step 1.3: Verify Project Structure
```bash
# Confirm these files exist
ls supabase/config.toml
ls supabase/migrations/20260405000001_create_all_tables.sql
ls scripts/seed-dev-accounts.ts
ls .env.local
```

### Phase 2: Start Supabase Locally

#### Step 2.1: Initialize/Start Supabase
```bash
# If first time or need to reset
supabase start

# Or if already initialized
supabase start
```

**Expected Output:**
```
Started supabase local development setup.
API URL: http://127.0.0.1:54321
DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Studio URL: http://127.0.0.1:54323
Inbucket URL: http://127.0.0.1:54324
```

#### Step 2.2: Verify Supabase Status
```bash
supabase status
```

**Expected Output:**
```
supabase local development setup is running.

API URL: http://127.0.0.1:54321
DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Studio URL: http://127.0.0.1:54323
anon key: sb_publishable_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
service_role key: sb_service_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

#### Step 2.3: Update Environment Variables
Update `.env.local` with the keys from `supabase status`:

```bash
# Copy the anon key to .env.local as publishable key
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX

# Note the service_role key for seeding (don't put in .env.local)
```

### Phase 3: Database Setup

#### Step 3.1: Apply Database Migrations
```bash
# Apply all migrations (creates tables, policies, indexes)
supabase db reset
```

**What this does:**
- Creates all application tables
- Enables Row Level Security (RLS)
- Creates security policies
- Sets up database indexes
- Resets the database (safe for development)

#### Step 3.2: Verify Tables Created
```bash
# Check in Supabase Studio at http://127.0.0.1:54323
# Or use psql if available
supabase db psql -c "\dt public.*"
```

**Expected tables:**
- user_roles
- clients
- inquiries
- audit_logs
- compliance_checklists
- equipment
- inventory
- financials
- workforce
- documents

### Phase 4: Authentication Setup

#### Step 4.1: Configure Auth Settings
In Supabase Studio (http://127.0.0.1:54323):
1. Go to Authentication → Settings
2. Configure:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: `http://localhost:5173/auth/callback`
   - **Enable email confirmations**: Disabled (for development)
   - **Enable email change confirmations**: Disabled

#### Step 4.2: Create Test User Accounts
```bash
# Set the service role key from supabase status
export SUPABASE_SERVICE_KEY="sb_service_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"

# Run the seed script
npm run seed:dev-accounts
```

**What the seed script does:**
- Creates 4 test users using Supabase Admin API
- Auto-confirms email addresses
- Assigns roles in `user_roles` table
- Uses weak passwords for development

#### Step 4.3: Verify User Creation
```bash
# Check users in Supabase Studio
# Or query the database
supabase db psql -c "SELECT id, email FROM auth.users;"
supabase db psql -c "SELECT user_id, role FROM public.user_roles;"
```

### Phase 5: Test Authentication

#### Step 5.1: Start Development Server
```bash
npm run dev
```

#### Step 5.2: Test Login with Test Accounts

**Test Credentials:**
```
Admin Account:
Email: admin@muhleops.co.za
Password: Dev@12345

Manager Account:
Email: manager@muhleops.co.za
Password: Dev@12345

Supervisor Account:
Email: supervisor@muhleops.co.za
Password: Dev@12345

User Account:
Email: user@muhleops.co.za
Password: Dev@12345
```

#### Step 5.3: Verify Role-Based Access
- **Admin**: Can access all features, user management
- **Manager**: Can manage projects, approvals
- **Supervisor**: Can manage operations
- **User**: Basic access only

## Troubleshooting

### Issue: "Invalid Credentials"
**Cause:** Test accounts not created
**Solution:**
```bash
# Re-run seed script
export SUPABASE_SERVICE_KEY="your_service_key"
npm run seed:dev-accounts
```

### Issue: "Table doesn't exist"
**Cause:** Migrations not applied
**Solution:**
```bash
supabase db reset
```

### Issue: "RLS policy violation"
**Cause:** User not authenticated or role not assigned
**Solution:** Check user_roles table and ensure user is logged in

### Issue: "Connection refused"
**Cause:** Supabase not running
**Solution:**
```bash
supabase status
supabase start
```

### Issue: "Service key not working"
**Cause:** Wrong key or expired
**Solution:**
```bash
supabase status  # Get fresh keys
```

## Security Considerations

### Development vs Production

**Development:**
- Weak passwords allowed
- Email confirmation disabled
- All policies permissive
- Test data included

**Production:**
- Strong passwords required
- Email confirmation enabled
- Strict RLS policies
- No test data

### Environment Variables

**Never commit:**
- `.env.local`
- Service role keys
- Test credentials

**Safe to commit:**
- `.env.example` (template)
- Anon/public keys (after project setup)

## Next Steps

After completing setup:

1. **Test all user roles** - Login with each test account
2. **Verify RLS policies** - Ensure proper access control
3. **Test CRUD operations** - Create, read, update, delete records
4. **Check audit logging** - Verify changes are tracked
5. **Test file uploads** - If using document features

## Maintenance

### Regular Tasks
- **Update migrations**: When schema changes
- **Refresh test data**: `npm run seed:dev-accounts`
- **Reset database**: `supabase db reset` (development only)

### Backup/Restore
```bash
# Backup local database
supabase db dump > backup.sql

# Restore (if needed)
supabase db reset
supabase db push
```

---

**Status:** Ready for implementation
**Estimated Time:** 15-30 minutes
**Difficulty:** Beginner to Intermediate</content>
<parameter name="filePath">c:\Users\Onesimo\OneDrive\Desktop\muhle-ops\muhle-ops\SUPABASE_SETUP_GUIDE.md