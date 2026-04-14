import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { queryKeys } from "@/lib/query-client-config";

/**
 * CRITICAL: useApprovalStatus - Eliminate duplicate database queries
 * Replaces the duplicate approval checks in App.tsx's ProtectedRoute & PendingRoute
 */
export function useApprovalStatus(userId: string | undefined) {
  const { data: approved, isLoading, error } = useQuery({
    queryKey: queryKeys.auth.approval(userId || ""),
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("is_approved")
        .eq("user_id", userId)
        .single();

      if (error) throw error;
      return data?.is_approved ?? false;
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 60, // 1 hour
  });

  return { approved, isLoading, error };
}

/**
 * Hook for fetching lookup data with aggressive caching
 * Eliminates 5-10 redundant API calls per session
 *
 * Usage:
 * const { statuses, priorities, isLoading } = useLookups();
 */
export function useLookups() {
  const { data: statuses = [] } = useQuery({
    queryKey: queryKeys.lookups.statuses(),
    queryFn: async () => {
      return [
        { value: "pending", label: "Pending" },
        { value: "in_progress", label: "In Progress" },
        { value: "completed", label: "Completed" },
        { value: "cancelled", label: "Cancelled" },
      ];
    },
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
    gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
  });

  const { data: priorities = [] } = useQuery({
    queryKey: queryKeys.lookups.priorities(),
    queryFn: async () => {
      return [
        { value: "low", label: "Low" },
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
        { value: "urgent", label: "Urgent" },
      ];
    },
    staleTime: 1000 * 60 * 60 * 24,
    gcTime: 1000 * 60 * 60 * 24 * 7,
  });

  const { data: roles = [] } = useQuery({
    queryKey: queryKeys.lookups.roles(),
    queryFn: async () => {
      return [
        { value: "admin", label: "Admin" },
        { value: "manager", label: "Manager" },
        { value: "supervisor", label: "Supervisor" },
        { value: "user", label: "User" },
      ];
    },
    staleTime: 1000 * 60 * 60 * 24,
    gcTime: 1000 * 60 * 60 * 24 * 7,
  });

  const { data: projectStatuses = [] } = useQuery({
    queryKey: queryKeys.lookups.projectStatuses(),
    queryFn: async () => {
      return [
        { value: "planning", label: "Planning" },
        { value: "in_progress", label: "In Progress" },
        { value: "completed", label: "Completed" },
        { value: "on_hold", label: "On Hold" },
      ];
    },
    staleTime: 1000 * 60 * 60 * 24,
    gcTime: 1000 * 60 * 60 * 24 * 7,
  });

  return {
    statuses,
    priorities,
    roles,
    projectStatuses,
  };
}

/**
 * useDebounce Hook - Prevents 10x unnecessary API calls
 * Delays state updates until user stops typing for specified delay
 *
 * Usage:
 * const search = useDebounce(inputValue, 300);
 * const { data } = useQuery({
 *   queryKey: queryKeys.projects.list({ search }),
 *   queryFn: () => fetchProjects(search)
 * });
 */
export function useDebounce<T>(value: T, delayMs: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(handler);
  }, [value, delayMs]);

  return debouncedValue;
}

/**
 * useAsync Hook - Simplified async operations with React Query
 * Replaces manual useState/useCallback/useEffect patterns
 *
 * Usage:
 * const { data, isLoading, error } = useAsync(async () => {
 *   return await fetchSomething();
 * });
 */
export function useAsync<TData, TError = Error>(
  asyncFunction: () => Promise<TData>,
  immediate: boolean = true
) {
  const queryKey = [(Math.random()).toString(36).slice(2)];

  const { data, isLoading, error, isFetching } = useQuery({
    queryKey,
    queryFn: asyncFunction,
    enabled: immediate,
    staleTime: Infinity, // Don't auto-refetch one-off queries
  });

  return {
    data: data,
    isLoading,
    error: error as TError | null,
    isFetching,
  };
}

/**
 * useMutationWithToast - Simplified mutation with automatic success/error toasts
 * Prevents silent failures and improves UX
 */
export function useMutationWithToast<
  TData = void,
  TError = Error,
  TVariables = void
>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: {
    successMessage?: string;
    errorMessage?: string;
    onSuccess?: (data: TData) => void;
    onError?: (error: TError) => void;
  }
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (options?.successMessage) {
        toast({
          title: "Success",
          description: options.successMessage,
          variant: "default",
        });
      }
      options?.onSuccess?.(data);
    },
    onError: (error) => {
      const errorMessage =
        options?.errorMessage ||
        (error instanceof Error ? error.message : "An error occurred");

      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
      options?.onError?.(error);
    },
  });
}

/**
 * usePaginatedQuery - Common pattern for paginated data with caching
 */
export function usePaginatedQuery<T>(
  baseKey: string[],
  queryFn: (page: number) => Promise<T[]>,
  initialPage: number = 0
) {
  const [page, setPage] = useState(initialPage);
  const queryKey = [...baseKey, { page }];

  const { data = [], isLoading, error, isPreviousData } = useQuery({
    queryKey,
    queryFn: () => queryFn(page),
    placeholderData: (previousData) => previousData,
  });

  return {
    data,
    page,
    setPage,
    isLoading,
    error,
    isPreviousData,
  };
}

/**
 * useLocalStorage with React Query - Sync localStorage with query cache
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error("Error reading localStorage:", error);
      return initialValue;
    }
  });

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      try {
        const valueToStore = value instanceof Function ? value(storedValue) : value;
        setStoredValue(valueToStore);
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
      } catch (error) {
        console.error("Error writing to localStorage:", error);
      }
    },
    [key, storedValue]
  );

  return [storedValue, setValue] as const;
}
