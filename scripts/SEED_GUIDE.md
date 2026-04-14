  # 🌱 Development Seed Scripts Guide

  > ⚠️ **DEVELOPMENT ONLY** - These scripts are for local development and testing ONLY.  
  > DO NOT use in production environments.

  ## Overview

  This guide explains how to use the development seed scripts to create test user accounts with known credentials for testing MuhleOps locally.

  ## Quick Start

  ### 1. Prerequisites

  Ensure you have:
  - Supabase CLI installed
  - Local Supabase instance running
  - Environment variables configured

  ### 2. Get Your Service Key

  ```bash
  # If running locally with Supabase
  supabase status

  # Copy the anon key and service_role key
  # Service role key is needed for seeding
  ```

  ### 3. Run the Seed Script

  **On macOS/Linux:**
  ```bash
  export SUPABASE_SERVICE_KEY="your_service_role_key"
  ./scripts/seed-dev.sh
  ```

  **On Windows (PowerShell):**
  ```powershell
  $env:SUPABASE_SERVICE_KEY="your_service_role_key"
  npx ts-node scripts/seed-dev-accounts.ts
  ```

  **Using npm script (recommended):**
  ```bash
  npm run seed:dev-accounts
  ```

  ## Created Test Accounts

  After running the seed script, these test accounts will be created:

  | Email | Password | Role | Access Level |
  |-------|----------|------|--------------|
  | `admin@muhleops.co.za` | `Dev@12345` | admin | Full system access |
  | `manager@muhleops.co.za` | `Dev@12345` | manager | Projects & reviews |
  | `supervisor@muhleops.co.za` | `Dev@12345` | supervisor | Operational access |
  | `user@muhleops.co.za` | `Dev@12345` | user | Basic user access |

  ## Usage Steps

  ### Step 1: Set Up Local Database

  ```bash
  cd muhle-ops

  # Start Supabase locally
  supabase start

  # Note the service_role_key from output
  ```

  ### Step 2: Configure Environment

  Create `.env.local` (if not already created):
  ```
  VITE_SUPABASE_URL=http://localhost:54321
  VITE_SUPABASE_ANON_KEY=your_anon_key
  ```

  ### Step 3: Run Seed Script

  ```bash
  # Set service key
  export SUPABASE_SERVICE_KEY="your_service_role_key"

  # Run via npm (add to package.json first)
  npm run seed:dev-accounts

  # Or run directly
  npx ts-node scripts/seed-dev-accounts.ts
  ```

  ### Step 4: Start Development Server

  ```bash
  npm run dev

  # Navigate to http://localhost:5173
  ```

  ### Step 5: Log In

  Use any of the test credentials above to log in.

  ## Testing Each Role

  ### Admin User
  ```
  Email: admin@muhleops.co.za
  Password: Dev@12345
  ```
  - Sees all modules
  - Can manage users
  - Can approve workflows
  - Full system access

  ### Manager User
  ```
  Email: manager@muhleops.co.za
  Password: Dev@12345
  ```
  - Can review inquiries
  - Can approve surveys
  - Can manage BOQs
  - Can view reports

  ### Supervisor User
  ```
  Email: supervisor@muhleops.co.za
  Password: Dev@12345
  ```
  - Can create surveys
  - Can track resources
  - Can view assignments
  - Operational access

  ### Regular User
  ```
  Email: user@muhleops.co.za
  Password: Dev@12345
  ```
  - Can submit inquiries
  - Can view own projects
  - Can upload documents
  - Basic access

  ## Troubleshooting

  ### "Account already exists"
  **Solution:** The accounts were already created. You can:
  1. Delete them from Supabase dashboard
  2. Use the existing credentials to log in
  3. Run seeding again (it will skip existing accounts)

  ### "SUPABASE_SERVICE_KEY not set"
  **Solution:** Make sure to export the environment variable:
  ```bash
  export SUPABASE_SERVICE_KEY="your_key"
  ```

  ### "VITE_SUPABASE_URL not found"
  **Solution:** Create `.env.local` with:
  ```
  VITE_SUPABASE_URL=http://localhost:54321
  ```

  ### Localhost Connection Refused
  **Solution:** Start Supabase:
  ```bash
  supabase start
  ```

  ## Adding npm Scripts

  Add these to `package.json`:

  ```json
  {
    "scripts": {
      "seed:dev-accounts": "export SUPABASE_SERVICE_KEY=$(supabase status --json | jq -r '.services[0].config.jwt_secret') && npx ts-node scripts/seed-dev-accounts.ts",
      "seed:dev-accounts:win": "FOR /f \"tokens=*\" %i IN ('supabase status --json ^| jq -r \".services[0].config.jwt_secret\"') DO set SUPABASE_SERVICE_KEY=%i && npx ts-node scripts/seed-dev-accounts.ts"
    }
  }
  ```

  ## ⚠️ Security Warnings

  1. **NEVER commit credentials** - These passwords are hardcoded for development only
  2. **NEVER use in production** - This script uses weak, known passwords
  3. **NEVER share these credentials** - Even in development, treat as internal only
  4. **Change production passwords** - Always use strong, unique passwords for production
  5. **Rotate service keys** - Regularly rotate Supabase service keys in production

  ## Production Deployment

  For production, you should:

  1. **Use strong passwords** - Generate with `openssl rand -base64 32`
  2. **Use admin provisioning** - Manually create accounts with strong credentials
  3. **Implement SSO** - Use enterprise authentication (Google, Azure AD, etc.)
  4. **Enable email verification** - Verify all new accounts via email
  5. **Set up role management** - Use proper RBAC configuration
  6. **Monitor access** - Log all authentication events

  ## Resetting Data

  To delete all test accounts:

  ```sql
  -- Run in Supabase SQL editor
  DELETE FROM auth.users WHERE email LIKE '%@muhleops.co.za';
  ```

  Or use the Supabase dashboard:
  - Go to Authentication > Users
  - Select each test user and click "Delete"

  ## Advanced: Custom Roles

  To add additional test accounts, edit `scripts/seed-dev-accounts.ts`:

  ```typescript
  const testAccounts: TestAccount[] = [
    // Add new account here
    {
      email: "client@muhleops.co.za",
      password: DEVELOPMENT_PASSWORD,
      role: "user",
      fullName: "Client User",
    },
    // ... existing accounts
  ];
  ```

  Then re-run the seed script.

  ## Support

  For issues with seeding:
  1. Check that Supabase is running: `supabase status`
  2. Verify service key is set: `echo $SUPABASE_SERVICE_KEY`
  3. Check env variables: `cat .env.local`
  4. View Supabase logs: `supabase logs --local --tail`

  ---

  **Last Updated:** April 4, 2026  
  **Status:** Development Only 🚫 Production  
  **Version:** 1.0.0
