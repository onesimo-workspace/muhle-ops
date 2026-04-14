/**
 * Database Connection Configuration
 * 
 * Supports:
 * 1. Supabase (Current - Phase 1)
 * 2. Azure SQL Database (Future - Phase 2)
 * 3. Azure PostgreSQL (Alternative - Phase 2)
 * 
 * This abstraction allows gradual migration without breaking application code.
 */

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

// ============================================================================
// Database Configuration Types
// ============================================================================

export type DatabaseProvider = "supabase" | "azure-sql" | "azure-postgres";

export interface DatabaseConfig {
  provider: DatabaseProvider;
  supabase?: {
    url: string;
    key: string;
  };
  azureSql?: {
    server: string;
    database: string;
    username: string;
    password: string;
    connectionString?: string;
  };
  azurePostgres?: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    connectionString?: string;
  };
}

// ============================================================================
// Get Database Configuration
// ============================================================================

function getDatabaseConfig(): DatabaseConfig {
  const provider =
    (import.meta.env.VITE_DATABASE_PROVIDER as DatabaseProvider) || "supabase";

  if (provider === "azure-sql") {
    return {
      provider,
      azureSql: {
        server: import.meta.env.VITE_AZURE_SQL_SERVER || "",
        database: import.meta.env.VITE_AZURE_SQL_DATABASE || "",
        username: import.meta.env.VITE_AZURE_SQL_USERNAME || "",
        password: import.meta.env.VITE_AZURE_SQL_PASSWORD || "",
        connectionString: import.meta.env.VITE_AZURE_SQL_CONNECTION_STRING,
      },
    };
  }

  if (provider === "azure-postgres") {
    return {
      provider,
      azurePostgres: {
        host: import.meta.env.VITE_AZURE_POSTGRES_HOST || "",
        port: parseInt(import.meta.env.VITE_AZURE_POSTGRES_PORT || "5432"),
        database: import.meta.env.VITE_AZURE_POSTGRES_DATABASE || "",
        username: import.meta.env.VITE_AZURE_POSTGRES_USERNAME || "",
        password: import.meta.env.VITE_AZURE_POSTGRES_PASSWORD || "",
        connectionString: import.meta.env.VITE_AZURE_POSTGRES_CONNECTION_STRING,
      },
    };
  }

  // Default to Supabase
  return {
    provider: "supabase",
    supabase: {
      url: import.meta.env.VITE_SUPABASE_URL || "",
      key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
    },
  };
}

// ============================================================================
// Supabase Client (Current Provider)
// ============================================================================

let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (supabaseClient) {
    return supabaseClient;
  }

  const config = getDatabaseConfig();
  if (config.provider !== "supabase" || !config.supabase) {
    throw new Error("Supabase configuration not available");
  }

  if (!config.supabase.url || !config.supabase.key) {
    throw new Error("Missing Supabase URL or Key");
  }

  supabaseClient = createClient(config.supabase.url, config.supabase.key);
  return supabaseClient;
}

// ============================================================================
// Database Connection Info
// ============================================================================

export function getDatabaseInfo(): {
  provider: DatabaseProvider;
  status: "configured" | "unconfigured" | "invalid";
  details: string;
} {
  const config = getDatabaseConfig();

  switch (config.provider) {
    case "supabase":
      if (config.supabase?.url && config.supabase?.key) {
        return {
          provider: "supabase",
          status: "configured",
          details: `Connected to Supabase project at ${config.supabase.url}`,
        };
      }
      return {
        provider: "supabase",
        status: "unconfigured",
        details: "Supabase URL or Key missing",
      };

    case "azure-sql":
      if (
        config.azureSql?.server &&
        config.azureSql?.database &&
        config.azureSql?.username
      ) {
        return {
          provider: "azure-sql",
          status: "configured",
          details: `Azure SQL Database: ${config.azureSql.server}/${config.azureSql.database}`,
        };
      }
      return {
        provider: "azure-sql",
        status: "unconfigured",
        details: "Azure SQL configuration incomplete",
      };

    case "azure-postgres":
      if (
        config.azurePostgres?.host &&
        config.azurePostgres?.database &&
        config.azurePostgres?.username
      ) {
        return {
          provider: "azure-postgres",
          status: "configured",
          details: `Azure PostgreSQL: ${config.azurePostgres.host}:${config.azurePostgres.port}/${config.azurePostgres.database}`,
        };
      }
      return {
        provider: "azure-postgres",
        status: "unconfigured",
        details: "Azure PostgreSQL configuration incomplete",
      };

    default:
      return {
        provider: "supabase",
        status: "invalid",
        details: "Unknown database provider",
      };
  }
}

// ============================================================================
// Migration Guide & Connection String Examples
// ============================================================================

/**
 * DATABASE MIGRATION GUIDE
 * 
 * PHASE 1 (Current): Supabase
 * - Provider: supabase
 * - Environment variables:
 *   - VITE_SUPABASE_URL=https://pxujfozyottnqberkulq.supabase.co
 *   - VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGci...
 * 
 * PHASE 2: Azure PostgreSQL
 * - Provider: azure-postgres
 * - Environment variables:
 *   - VITE_DATABASE_PROVIDER=azure-postgres
 *   - VITE_AZURE_POSTGRES_HOST=muhle-ops-db.postgres.database.azure.com
 *   - VITE_AZURE_POSTGRES_PORT=5432
 *   - VITE_AZURE_POSTGRES_DATABASE=muhle-ops-prod
 *   - VITE_AZURE_POSTGRES_USERNAME=sqladmin@muhle-ops-db
 *   - VITE_AZURE_POSTGRES_PASSWORD=YourP@ssw0rd
 *   - VITE_AZURE_POSTGRES_CONNECTION_STRING=postgresql://user:pass@host:5432/dbname?sslmode=require
 * 
 * PHASE 2 (Alternative): Azure SQL Server
 * - Provider: azure-sql
 * - Environment variables:
 *   - VITE_DATABASE_PROVIDER=azure-sql
 *   - VITE_AZURE_SQL_SERVER=tcp:muhle-ops-db-server.database.windows.net,1433
 *   - VITE_AZURE_SQL_DATABASE=muhle-ops-prod
 *   - VITE_AZURE_SQL_USERNAME=sqladmin@muhle-ops-db-server
 *   - VITE_AZURE_SQL_PASSWORD=YourP@ssw0rd
 *   - VITE_AZURE_SQL_CONNECTION_STRING=Server=tcp:muhle-ops-db-server.database.windows.net,1433;Initial Catalog=muhle-ops-prod;User ID=sqladmin@muhle-ops-db-server;Password=YourP@ssw0rd;Encrypt=True;Connection Timeout=30;
 * 
 * MIGRATION STEPS:
 * 1. Create Azure Database (PostgreSQL or SQL Server)
 * 2. Execute all migration files from supabase/migrations/
 * 3. Update environment variables in Azure Key Vault
 * 4. Update .env file locally with new connection string
 * 5. Update VITE_DATABASE_PROVIDER to azure-postgres or azure-sql
 * 6. Deploy to staging environment
 * 7. Test all database operations
 * 8. Perform cutover to production
 */

// ============================================================================
// Health Check
// ============================================================================

export async function checkDatabaseConnection(): Promise<{
  healthy: boolean;
  error?: string;
}> {
  try {
    const config = getDatabaseConfig();

    if (config.provider === "supabase" && config.supabase) {
      const client = getSupabaseClient();
      const { error } = await client.from("profiles").select("id").limit(1);
      
      if (error) {
        return { healthy: false, error: error.message };
      }
      return { healthy: true };
    }

    // TODO: Implement health checks for Azure SQL and PostgreSQL
    return { healthy: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return { healthy: false, error: message };
  }
}

// ============================================================================
// Export current configuration
// ============================================================================

export const databaseConfig = getDatabaseConfig();
