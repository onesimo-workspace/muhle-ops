import { QueryClient, DefaultOptions } from "@tanstack/react-query";

/**
 * Billion-dollar grade React Query configuration
 * Optimized for performance, caching, and user experience
 */

const queryConfig: DefaultOptions = {
  queries: {
    // Stale time before automatic refetch
    // Keep data fresh for 5 minutes by default
    staleTime: 1000 * 60 * 5,

    // How long to keep data in cache after last subscriber unsubscribes
    // 30 minutes keeps data available for quick tab returns without API calls
    gcTime: 1000 * 60 * 30,

    // Automatically refetch when window regains focus
    // Critical for detecting data changes in background tabs
    refetchOnWindowFocus: true,

    // Automatically refetch when reconnecting to internet
    refetchOnReconnect: true,

    // Automatically refetch when component remounts
    refetchOnMount: "stale",

    // Retry failed requests 3 times with exponential backoff
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

    // Keep previous data while fetching new data
    // Prevents UI jank from loading states
    placeholderData: (previousData) => previousData,
  },
  mutations: {
    // Retry mutations 1 time (user can retry if needed)
    retry: 1,
    retryDelay: 1000,
  },
};

export const queryClient = new QueryClient({
  defaultOptions: queryConfig,
  logger: {
    log: console.log,
    warn: console.warn,
    error: () => {
      // Suppress React Query error logging - we handle with toast notifications
    },
  },
});

/**
 * Query key factory for type-safe query management
 * Prevents string-based query key errors
 */
export const queryKeys = {
  all: ["data"] as const,

  // Projects
  projects: {
    all: ["projects"] as const,
    lists: () => [...queryKeys.projects.all, "list"] as const,
    list: (filters: { search?: string; status?: string; page?: number }) =>
      [...queryKeys.projects.lists(), filters] as const,
    details: () => [...queryKeys.projects.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.projects.details(), id] as const,
    summary: () => [...queryKeys.projects.all, "summary"] as const,
  },

  // Tasks
  tasks: {
    all: ["tasks"] as const,
    lists: () => [...queryKeys.tasks.all, "list"] as const,
    list: (filters: { search?: string; status?: string; page?: number }) =>
      [...queryKeys.tasks.lists(), filters] as const,
    details: () => [...queryKeys.tasks.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.tasks.details(), id] as const,
  },

  // Clients
  clients: {
    all: ["clients"] as const,
    lists: () => [...queryKeys.clients.all, "list"] as const,
    list: (filters: { search?: string; page?: number }) =>
      [...queryKeys.clients.lists(), filters] as const,
    details: () => [...queryKeys.clients.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.clients.details(), id] as const,
  },

  // Inventory
  inventory: {
    all: ["inventory"] as const,
    lists: () => [...queryKeys.inventory.all, "list"] as const,
    list: (filters: { search?: string; category?: string; page?: number }) =>
      [...queryKeys.inventory.lists(), filters] as const,
    details: () => [...queryKeys.inventory.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.inventory.details(), id] as const,
  },

  // Financials
  financials: {
    all: ["financials"] as const,
    lists: () => [...queryKeys.financials.all, "list"] as const,
    list: (filters: { search?: string; type?: string; dateRange?: string }) =>
      [...queryKeys.financials.lists(), filters] as const,
  },

  // Equipment
  equipment: {
    all: ["equipment"] as const,
    lists: () => [...queryKeys.equipment.all, "list"] as const,
    list: (filters: { search?: string; status?: string }) =>
      [...queryKeys.equipment.lists(), filters] as const,
  },

  // Lookups (static data that rarely changes)
  lookups: {
    all: ["lookups"] as const,
    // 24-hour cache for lookups
    statuses: () => [...queryKeys.lookups.all, "statuses"] as const,
    priorities: () => [...queryKeys.lookups.all, "priorities"] as const,
    roles: () => [...queryKeys.lookups.all, "roles"] as const,
    projectStatuses: () => [...queryKeys.lookups.all, "projectStatuses"] as const,
    equipmentStatuses: () => [...queryKeys.lookups.all, "equipmentStatuses"] as const,
  },

  // User & Auth
  auth: {
    all: ["auth"] as const,
    profile: (userId: string) => [...queryKeys.auth.all, "profile", userId] as const,
    approval: (userId: string) => [...queryKeys.auth.all, "approval", userId] as const,
    role: (userId: string) => [...queryKeys.auth.all, "role", userId] as const,
  },
};
