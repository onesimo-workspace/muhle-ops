import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useDebounce, useMutationWithToast } from "@/hooks/useQuery";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type MaterialRow = {
  id: string; name: string; sku: string | null; category: string | null;
  unit: string; unit_cost: number; minimum_stock: number; on_order: number; current_stock: number;
};

type MovementRow = {
  id: string; material_name: string | null; movement_type: string;
  quantity: number; project_name: string | null; created_at: string; reference_number: string | null;
};

const PAGE_SIZE = 10;

export default function Inventory() {
  const { toast } = useToast();
  const { isSupervisor } = useRole();
  const { user } = useAuth();

  const queryClient = useQueryClient();
  const [matPage, setMatPage] = useState(1);
  const [matSearch, setMatSearch] = useState("");
  const [movPage, setMovPage] = useState(1);
  const [matDialogOpen, setMatDialogOpen] = useState(false);
  const [movDialogOpen, setMovDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [matForm, setMatForm] = useState({ name: "", sku: "", category: "", unit: "each", unit_cost: "", minimum_stock: "0", description: "" });
  const [movForm, setMovForm] = useState({ material_id: "", movement_type: "purchase", quantity: "", project_id: "", reference_number: "", notes: "" });

  const debouncedMatSearch = useDebounce(matSearch, 300);

  const { data: materialsQuery = { rows: [], count: 0 }, isLoading: matLoading } = useQuery({
    queryKey: ["materials", { search: debouncedMatSearch, page: matPage }],
    queryFn: async () => {
      let q = supabase.from("materials").select("id, name, sku, category, unit, unit_cost, minimum_stock", { count: "exact" }).eq("is_archived", false);
      if (debouncedMatSearch) q = q.ilike("name", `%${debouncedMatSearch}%`);
      const from = (matPage - 1) * PAGE_SIZE;
      const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("name");
      if (error) throw error;
      const rows = (data ?? []) as MaterialRow[];
      const matIds = rows.map((m) => m.id);
      if (matIds.length === 0) {
        return { rows: [], count: count ?? 0 };
      }

      const [onOrderRes, stockRes] = await Promise.all([
        supabase.from("purchase_order_items")
          .select("material_id, quantity, quantity_received, purchase_orders!inner(status)")
          .in("material_id", matIds)
          .in("purchase_orders.status", ["approved", "ordered", "partially_received"]),
        supabase.from("stock_movements")
          .select("material_id, movement_type, quantity")
          .in("material_id", matIds)
          .eq("is_archived", false),
      ]);

      const onOrderMap: Record<string, number> = {};
      (onOrderRes.data ?? []).forEach((r: Record<string, unknown>) => {
        const mid = r.material_id as string;
        onOrderMap[mid] = (onOrderMap[mid] ?? 0) + ((r.quantity as number) - ((r.quantity_received as number) ?? 0));
      });

      const stockMap: Record<string, number> = {};
      (stockRes.data ?? []).forEach((r: Record<string, unknown>) => {
        const mid = r.material_id as string;
        const qty = r.quantity as number;
        const type = r.movement_type as string;
        const delta = ["purchase", "return", "adjustment"].includes(type) ? qty : -qty;
        stockMap[mid] = (stockMap[mid] ?? 0) + delta;
      });

      return {
        rows: rows.map((m) => ({
          ...m,
          on_order: onOrderMap[m.id] ?? 0,
          current_stock: stockMap[m.id] ?? 0,
        })),
        count: count ?? 0,
      };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: movementsQuery = { rows: [], count: 0 }, isLoading: movLoading } = useQuery({
    queryKey: ["stock_movements", { page: movPage }],
    queryFn: async () => {
      const from = (movPage - 1) * PAGE_SIZE;
      const { data, count, error } = await supabase.from("stock_movements")
        .select(`id, movement_type, quantity, reference_number, created_at, materials!inner(name), projects(name)`, { count: "exact" })
        .eq("is_archived", false)
        .range(from, from + PAGE_SIZE - 1)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return {
        rows: (data ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          material_name: (r.materials as Record<string, unknown>)?.name as string,
          movement_type: r.movement_type as string,
          quantity: r.quantity as number,
          project_name: (r.projects as Record<string, unknown> | null)?.name as string | null,
          created_at: r.created_at as string,
          reference_number: r.reference_number as string | null,
        })),
        count: count ?? 0,
      };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: materialLookup = [] } = useQuery({
    queryKey: ["materials", "lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("materials").select("id, name").eq("is_archived", false).order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name }[];
    },
    staleTime: 1000 * 60 * 60,
  });

  const { data: projectLookup = [] } = useQuery({
    queryKey: ["projects", "lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("id, name").eq("is_archived", false).order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name }[];
    },
    staleTime: 1000 * 60 * 60,
  });

  const materials = materialsQuery.rows;
  const matCount = materialsQuery.count;
  const movements = movementsQuery.rows;
  const movCount = movementsQuery.count;

  const addMaterialMutation = useMutationWithToast(
    async () => {
      const { error } = await supabase.from("materials").insert({
        name: matForm.name,
        sku: matForm.sku || null,
        category: matForm.category || null,
        unit: matForm.unit,
        unit_cost: parseFloat(matForm.unit_cost || "0"),
        minimum_stock: parseFloat(matForm.minimum_stock || "0"),
        description: matForm.description || null,
        created_by: user?.id,
      });
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Material added",
      onSuccess: () => {
        queryClient.invalidateQueries(["materials"]);
        queryClient.invalidateQueries(["materials", "lookup"]);
      },
    }
  );

  const addMovementMutation = useMutationWithToast(
    async () => {
      const { error } = await supabase.from("stock_movements").insert({
        material_id: movForm.material_id,
        movement_type: movForm.movement_type,
        quantity: parseFloat(movForm.quantity),
        project_id: movForm.project_id || null,
        reference_number: movForm.reference_number || null,
        notes: movForm.notes || null,
        created_by: user?.id,
      });
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Stock movement recorded",
      onSuccess: () => {
        queryClient.invalidateQueries(["stock_movements"]);
        queryClient.invalidateQueries(["materials"]);
      },
    }
  );

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addMaterialMutation.mutateAsync();
      setMatDialogOpen(false);
      setMatForm({ name: "", sku: "", category: "", unit: "each", unit_cost: "", minimum_stock: "0", description: "" });
    } finally {
      setSaving(false);
    }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addMovementMutation.mutateAsync();
      setMovDialogOpen(false);
      setMovForm({ material_id: "", movement_type: "purchase", quantity: "", project_id: "", reference_number: "", notes: "" });
    } finally {
      setSaving(false);
    }
  };

  const matColumns: Column<MaterialRow>[] = [
    { key: "name", label: "Name", sortable: true },
    { key: "sku", label: "SKU" },
    { key: "category", label: "Category" },
    { key: "unit", label: "Unit" },
    { key: "unit_cost", label: "Unit Cost", render: r => `R ${(r.unit_cost ?? 0).toLocaleString()}` },
    { key: "current_stock", label: "In Stock", render: r => <span className={r.current_stock <= r.minimum_stock ? "text-destructive font-semibold" : ""}>{r.current_stock}</span> },
    { key: "on_order", label: "On Order", render: r => r.on_order > 0 ? <span className="text-primary font-medium">{r.on_order}</span> : "0" },
    { key: "minimum_stock", label: "Min Stock" },
  ];

  const movColumns: Column<MovementRow>[] = [
    { key: "created_at", label: "Date", render: r => new Date(r.created_at).toLocaleDateString() },
    { key: "material_name", label: "Material" },
    { key: "movement_type", label: "Type", render: r => <span className="capitalize">{r.movement_type}</span> },
    { key: "quantity", label: "Qty" },
    { key: "project_name", label: "Project" },
    { key: "reference_number", label: "Ref #" },
  ];

  return (
    <div>
      <PageHeader title="Inventory" description="Track materials and stock movements" breadcrumbs={[{ label: "Inventory" }]} />
      <Tabs defaultValue="materials" className="space-y-4">
        <TabsList><TabsTrigger value="materials">Materials</TabsTrigger><TabsTrigger value="movements">Stock Movements</TabsTrigger></TabsList>

        <TabsContent value="materials">
          {isSupervisor && (
            <div className="mb-4">
              <Dialog open={matDialogOpen} onOpenChange={setMatDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Material</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Material</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddMaterial} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2 col-span-2"><Label>Name *</Label><Input value={matForm.name} onChange={e => setMatForm(p => ({ ...p, name: e.target.value }))} required /></div>
                      <div className="space-y-2"><Label>SKU</Label><Input value={matForm.sku} onChange={e => setMatForm(p => ({ ...p, sku: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Category</Label><Input value={matForm.category} onChange={e => setMatForm(p => ({ ...p, category: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Unit</Label><Input value={matForm.unit} onChange={e => setMatForm(p => ({ ...p, unit: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Unit Cost (R)</Label><Input type="number" step="0.01" value={matForm.unit_cost} onChange={e => setMatForm(p => ({ ...p, unit_cost: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Min Stock</Label><Input type="number" value={matForm.minimum_stock} onChange={e => setMatForm(p => ({ ...p, minimum_stock: e.target.value }))} /></div>
                    </div>
                    <div className="space-y-2"><Label>Description</Label><Textarea value={matForm.description} onChange={e => setMatForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Add Material"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={matColumns} data={materials} totalCount={matCount} page={matPage} pageSize={PAGE_SIZE}
            onPageChange={setMatPage} searchValue={matSearch} onSearchChange={v => { setMatSearch(v); setMatPage(1); }}
            searchPlaceholder="Search materials..." isLoading={matLoading} />
        </TabsContent>

        <TabsContent value="movements">
          {isSupervisor && (
            <div className="mb-4">
              <Dialog open={movDialogOpen} onOpenChange={setMovDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Record Movement</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Record Stock Movement</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddMovement} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Material *</Label>
                      <Select value={movForm.material_id} onValueChange={v => setMovForm(p => ({ ...p, material_id: v }))}>
                        <SelectTrigger><SelectValue placeholder="Select material" /></SelectTrigger>
                        <SelectContent>{materialLookup.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Type *</Label>
                        <Select value={movForm.movement_type} onValueChange={v => setMovForm(p => ({ ...p, movement_type: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {["purchase","issue","transfer","adjustment","return"].map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2"><Label>Quantity *</Label><Input type="number" step="0.01" value={movForm.quantity} onChange={e => setMovForm(p => ({ ...p, quantity: e.target.value }))} required /></div>
                    </div>
                    <div className="space-y-2">
                      <Label>Project (optional)</Label>
                      <Select value={movForm.project_id} onValueChange={v => setMovForm(p => ({ ...p, project_id: v }))}>
                        <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                        <SelectContent>{projectLookup.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2"><Label>Reference #</Label><Input value={movForm.reference_number} onChange={e => setMovForm(p => ({ ...p, reference_number: e.target.value }))} /></div>
                    <div className="space-y-2"><Label>Notes</Label><Textarea value={movForm.notes} onChange={e => setMovForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Record Movement"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={movColumns} data={movements} totalCount={movCount} page={movPage} pageSize={PAGE_SIZE}
            onPageChange={setMovPage} isLoading={movLoading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
