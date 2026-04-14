import { supabase } from "@/integrations/supabase/client";

export type PaginationParams = {
  page: number;
  pageSize: number;
};

export type SortParams = {
  column: string;
  ascending: boolean;
};

export async function fetchPaginated<T>(
  table: string,
  {
    pagination,
    sort,
    filters,
    select = "*",
  }: {
    pagination?: PaginationParams;
    sort?: SortParams;
    filters?: Record<string, unknown>;
    select?: string;
  } = {}
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (supabase.from as any)(table).select(select, { count: "exact" });

  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        if (typeof value === "string") {
          query = query.ilike(key, `%${value}%`);
        } else {
          query = query.eq(key, value);
        }
      }
    });
  }

  query = query.eq("is_archived", false);

  if (sort) {
    query = query.order(sort.column, { ascending: sort.ascending });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  if (pagination) {
    const from = (pagination.page - 1) * pagination.pageSize;
    const to = from + pagination.pageSize - 1;
    query = query.range(from, to);
  }

  const { data, error, count } = await query;
  if (error) throw error;
  return { data: data as T[], count: count ?? 0 };
}

export async function fetchById<T>(table: string, id: string, select = "*") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from as any)(table)
    .select(select)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as T;
}

export async function insertRecord<T>(table: string, record: Partial<T>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from as any)(table)
    .insert(record)
    .select()
    .single();
  if (error) throw error;
  return data as T;
}

export async function updateRecord<T>(table: string, id: string, updates: Partial<T>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from as any)(table)
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as T;
}

export async function softDelete(table: string, id: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from as any)(table)
    .update({ is_archived: true })
    .eq("id", id);
  if (error) throw error;
}

export async function fetchAll<T>(table: string, select = "*", orderBy = "name") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from as any)(table)
    .select(select)
    .order(orderBy, { ascending: true });
  if (error) throw error;
  return data as T[];
}
