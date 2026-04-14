#!/usr/bin/env node
/**
 * ⚠️  DEVELOPMENT ONLY - DO NOT USE IN PRODUCTION ⚠️
 *
 * Development Account Setup Helper
 * 
 * This interactive script helps set up development test accounts.
 * It guides you through the setup process step by step.
 */

import readline from "readline";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (prompt: string): Promise<string> => {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
};

async function main() {
  console.log("\n🌱 MuhleOps Development Account Setup Helper\n");
  console.log("⚠️  This creates TEST accounts for LOCAL development only.\n");

  console.log("📋 What you need before starting:");
  console.log("   1. Supabase local instance running (supabase start)");
  console.log("   2. SUPABASE_SERVICE_KEY from: supabase status");
  console.log("   3. .env.local file with VITE_SUPABASE_URL\n");

  const ready = await question("Ready to continue? (yes/no): ");

  if (ready.toLowerCase() !== "yes") {
    console.log("❌ Setup cancelled");
    rl.close();
    return;
  }

  console.log("\n📝 Getting credentials...");
  const serviceKey = await question("SUPABASE_SERVICE_KEY (paste): ");

  if (!serviceKey) {
    console.log("❌ Service key required");
    rl.close();
    return;
  }

  console.log("\n✅ Credentials received");
  console.log("\n📝 Running seed script...");

  // Set env var
  process.env.SUPABASE_SERVICE_KEY = serviceKey;

  // Check if VITE_SUPABASE_URL exists
  if (!process.env.VITE_SUPABASE_URL) {
    console.log("\n⚠️  VITE_SUPABASE_URL not in environment");
    const url = await question("Enter VITE_SUPABASE_URL (usually http://localhost:54321): ");
    process.env.VITE_SUPABASE_URL = url;
  }

  // Run the actual seed script
  console.log("\n🚀 Starting account creation...");
  console.log(
    'Run: export SUPABASE_SERVICE_KEY="' +
      serviceKey +
      '" && npm run seed:dev-accounts\n'
  );

  console.log("📋 Test Accounts That Will Be Created:");
  console.log("─".repeat(50));
  console.log("Email: admin@muhleops.co.za");
  console.log("Password: Dev@12345");
  console.log("Role: Admin\n");

  console.log("Email: manager@muhleops.co.za");
  console.log("Password: Dev@12345");
  console.log("Role: Manager\n");

  console.log("Email: supervisor@muhleops.co.za");
  console.log("Password: Dev@12345");
  console.log("Role: Supervisor\n");

  console.log("Email: user@muhleops.co.za");
  console.log("Password: Dev@12345");
  console.log("Role: User\n");

  console.log("─".repeat(50));

  rl.close();
}

main().catch(console.error);
