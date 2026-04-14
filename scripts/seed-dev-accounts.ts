#!/usr/bin/env node
/**
 * ⚠️  DEVELOPMENT ONLY - DO NOT USE IN PRODUCTION ⚠️
 *
 * Seed Script: Creates test user accounts with known credentials
 * Purpose: Quick local development and testing
 *
 * Usage:
 *   npx ts-node scripts/seed-dev-accounts.ts
 *
 * Created Accounts:
 *   - admin@muhleops.co.za (password: Admin@123Dev!)
 *   - manager@muhleops.co.za (password: Manager@123Dev!)
 *   - supervisor@muhleops.co.za (password: Supervisor@123Dev!)
 *   - user@muhleops.co.za (password: User@123Dev!)
 */

import { createClient } from "@supabase/supabase-js";

// ⚠️  DEVELOPMENT ONLY - WEAK CREDENTIALS FOR TESTING
const DEVELOPMENT_PASSWORD = "Dev@12345";

interface TestAccount {
  email: string;
  password: string;
  role: "admin" | "manager" | "supervisor" | "user";
  fullName: string;
}

const testAccounts: TestAccount[] = [
  {
    email: "admin@muhleops.co.za",
    password: DEVELOPMENT_PASSWORD,
    role: "admin",
    fullName: "Admin User",
  },
  {
    email: "manager@muhleops.co.za",
    password: DEVELOPMENT_PASSWORD,
    role: "manager",
    fullName: "Manager User",
  },
  {
    email: "supervisor@muhleops.co.za",
    password: DEVELOPMENT_PASSWORD,
    role: "supervisor",
    fullName: "Supervisor User",
  },
  {
    email: "user@muhleops.co.za",
    password: DEVELOPMENT_PASSWORD,
    role: "user",
    fullName: "Regular User",
  },
];

async function seedAccounts() {
  // Get Supabase credentials from environment
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error("❌ Error: Missing Supabase credentials");
    console.error("   Set VITE_SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables");
    process.exit(1);
  }

  // Create Supabase admin client (service role key)
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  console.log("🌱 Starting development account seeding...\n");

  for (const account of testAccounts) {
    try {
      // Check if user already exists
      console.log(`📝 Processing account: ${account.email}`);

      const { data: users, error: listError } = await supabase.auth.admin.listUsers();
      if (listError) throw listError;

      const existingUser = users.users.find(u => u.email === account.email);

      let userId: string;

      if (existingUser) {
        userId = existingUser.id;
        console.log(`   ⚠️  Account already exists, updating profile`);
      } else {
        // Create auth user
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: account.email,
          password: account.password,
          email_confirm: true, // Auto-confirm for development
          user_metadata: {
            full_name: account.fullName,
          },
        });

        if (authError) throw authError;

        userId = authData.user?.id!;
        if (!userId) throw new Error("Failed to get user ID");
      }

      // Assign role in user_roles table (upsert to handle existing)
      const { error: roleError } = await supabase.from("user_roles").upsert({
        user_id: userId,
        role: account.role,
      });

      if (roleError && !roleError.message.includes("duplicate")) {
        throw roleError;
      }

      // Set approval status in profiles table
      const { error: profileError } = await supabase.from("profiles").upsert({
        user_id: userId,
        is_approved: true,
        full_name: account.fullName,
      });

      if (profileError) {
        throw profileError;
      }

      console.log(`   ✅ Processed with role: ${account.role}\n`);
    } catch (error) {
      console.error(`   ❌ Error processing ${account.email}:`, error);
    }
  }

  console.log("✨ Development account seeding complete!\n");
  console.log("📋 TEST ACCOUNT CREDENTIALS (Development Only):");
  console.log("─".repeat(60));

  for (const account of testAccounts) {
    console.log(`\n📧 Email:    ${account.email}`);
    console.log(`🔐 Password: ${account.password}`);
    console.log(`👤 Role:     ${account.role}`);
  }

  console.log("\n" + "─".repeat(60));
  console.log("\n⚠️  IMPORTANT REMINDERS:");
  console.log("   • These are DEVELOPMENT ONLY accounts");
  console.log("   • DO NOT commit this password to production");
  console.log("   • DO NOT share these credentials in public repos");
  console.log("   • Change production passwords immediately");
  console.log("\n" + "─".repeat(60));
}

seedAccounts().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
