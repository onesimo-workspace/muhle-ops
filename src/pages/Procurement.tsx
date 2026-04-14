import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Plus, Package, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type PORow = {
  id: string; po_number: string; supplier_name: string | null; project_name: string | null;
  status: string | null; total_amount: number; order_date: string | null; expected_delivery: string | null;
};

type SupplierRow = {
  id: string; name: string; contact_person: string | null; email: string | null;
  phone: string | null; city: string | null;
};

type POLineItem = {
  id: string; description: string; material_id: string | null; material_name: string | null;
  quantity: number; unit_price: number; total_price: number | null; quantity_received: number;
};

const PAGE_SIZE = 10;
const PO_STATUSES = ["draft", "submitted", "approved", "ordered", "partially_received", "closed", "cancelled"];

export default function Procurement() {
  const { toast } = useToast();
  const { isSupervisor, isManager } = useRole();
  const { user } = useAuth();

  const [pos, setPos] = useState<PORow[]>([]);
  const [poCount, setPoCount] = useState(0);
  const [poPage, setPoPage] = useState(1);
  const [poSearch, setPoSearch] = useState("");
  const [poLoading, setPoLoading] = useState(true);

  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [supCount, setSupCount] = useState(0);
  const [supPage, setSupPage] = useState(1);
  const [supSearch, setSupSearch] = useState("");
  const [supLoading, setSupLoading] = useState(true);

  const [poDialogOpen, setPoDialogOpen] = useState(false);
  const [supDialogOpen, setSupDialogOpen] = useState(false);
  const [receiveDialogOpen, setReceiveDialogOpen] = useState(false);
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [supplierLookup, setSupplierLookup] = useState<{ id: string; name: string }[]>([]);
  const [projectLookup, setProjectLookup] = useState<{ id: string; name: string }[]>([]);
  const [materialLookup, setMaterialLookup] = useState<{ id: string; name: string }[]>([]);

  const [poForm, setPoForm] = useState({ po_number: "", supplier_id: "", project_id: "", expected_delivery: "", notes: "" });
  const [supForm, setSupForm] = useState({ name: "", contact_person: "", email: "", phone: "", city: "", tax_number: "" });
  const [itemForm, setItemForm] = useState({ description: "", material_id: "", quantity: "", unit_price: "" });

  const [selectedPO, setSelectedPO] = useState<PORow | null>(null);
  const [poItems, setPOItems] = useState<POLineItem[]>([]);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});

  // --- Data loading ---
  const loadPOs = useCallback(async () => {
    setPoLoading(true);
    const from = (poPage - 1) * PAGE_SIZE;
    let q = supabase.from("purchase_orders")
      .select(`id, po_number, status, total_amount, order_date, expected_delivery,
        suppliers!inner(name), projects(name)`, { count: "exact" })
      .eq("is_archived", false);
    if (poSearch) q = q.ilike("po_number", `%${poSearch}%`);
    const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("order_date", { ascending: false });
    if (!error) {
      setPos((data ?? []).map((r: Record<string, unknown>) => ({
        id: r.id as string, po_number: r.po_number as string,
        supplier_name: (r.suppliers as Record<string, unknown>)?.name as string,
        project_name: (r.projects as Record<string, unknown> | null)?.name as string | null,
        status: r.status as string, total_amount: (r.total_amount as number) ?? 0,
        order_date: r.order_date as string | null, expected_delivery: r.expected_delivery as string | null,
      })));
      setPoCount(count ?? 0);
    }
    setPoLoading(false);
  }, [poPage, poSearch]);

  const loadSuppliers = useCallback(async () => {
    setSupLoading(true);
    let q = supabase.from("suppliers").select("id, name, contact_person, email, phone, city", { count: "exact" }).eq("is_archived", false);
    if (supSearch) q = q.ilike("name", `%${supSearch}%`);
    const from = (supPage - 1) * PAGE_SIZE;
    const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("name");
    if (!error) { setSuppliers((data ?? []) as SupplierRow[]); setSupCount(count ?? 0); }
    setSupLoading(false);
  }, [supPage, supSearch]);

  const loadLookups = useCallback(async () => {
    const [s, p, m] = await Promise.all([
      supabase.from("suppliers").select("id, name").eq("is_archived", false).order("name"),
      supabase.from("projects").select("id, name").eq("is_archived", false).order("name"),
      supabase.from("materials").select("id, name").eq("is_archived", false).order("name"),
    ]);
    setSupplierLookup((s.data ?? []) as { id: string; name: string }[]);
    setProjectLookup((p.data ?? []) as { id: string; name: string }[]);
    setMaterialLookup((m.data ?? []) as { id: string; name: string }[]);
  }, []);

  const loadPOItems = useCallback(async (poId: string) => {
    const { data } = await supabase.from("purchase_order_items")
      .select(`id, description, material_id, quantity, unit_price, total_price, quantity_received, materials(name)`)
      .eq("purchase_order_id", poId)
      .order("created_at");
    setPOItems((data ?? []).map((r: Record<string, unknown>) => ({
      id: r.id as string, description: r.description as string,
      material_id: r.material_id as string | null,
      material_name: (r.materials as Record<string, unknown> | null)?.name as string | null,
      quantity: r.quantity as number, unit_price: r.unit_price as number,
      total_price: r.total_price as number | null, quantity_received: (r.quantity_received as number) ?? 0,
    })));
  }, []);

  useEffect(() => { loadLookups(); }, [loadLookups]);
  useEffect(() => { loadPOs(); }, [loadPOs]);
  useEffect(() => { loadSuppliers(); }, [loadSuppliers]);

  // --- Handlers ---
  const handleAddPO = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const { error } = await supabase.from("purchase_orders").insert({
        po_number: poForm.po_number, supplier_id: poForm.supplier_id,
        project_id: poForm.project_id || null, expected_delivery: poForm.expected_delivery || null,
        notes: poForm.notes || null, created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "Purchase order created" }); setPoDialogOpen(false);
      setPoForm({ po_number: "", supplier_id: "", project_id: "", expected_delivery: "", notes: "" });
      loadPOs();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const { error } = await supabase.from("suppliers").insert({
        name: supForm.name, contact_person: supForm.contact_person || null,
        email: supForm.email || null, phone: supForm.phone || null,
        city: supForm.city || null, tax_number: supForm.tax_number || null, created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "Supplier added" }); setSupDialogOpen(false);
      setSupForm({ name: "", contact_person: "", email: "", phone: "", city: "", tax_number: "" });
      loadSuppliers(); loadLookups();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPO) return;
    setSaving(true);
    try {
      const qty = parseFloat(itemForm.quantity);
      const price = parseFloat(itemForm.unit_price);
      const { error } = await supabase.from("purchase_order_items").insert({
        purchase_order_id: selectedPO.id, description: itemForm.description,
        material_id: itemForm.material_id || null, quantity: qty, unit_price: price,
        total_price: qty * price,
      });
      if (error) throw error;
      // Update PO total
      const newTotal = poItems.reduce((s, i) => s + (i.total_price ?? 0), 0) + qty * price;
      await supabase.from("purchase_orders").update({ total_amount: newTotal }).eq("id", selectedPO.id);
      toast({ title: "Line item added" }); setItemDialogOpen(false);
      setItemForm({ description: "", material_id: "", quantity: "", unit_price: "" });
      loadPOItems(selectedPO.id); loadPOs();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleReceiveGoods = async () => {
    if (!selectedPO) return;
    setSaving(true);
    try {
      for (const item of poItems) {
        const qtyStr = receiveQtys[item.id];
        if (!qtyStr || parseFloat(qtyStr) <= 0) continue;
        const newReceived = item.quantity_received + parseFloat(qtyStr);
        if (newReceived > item.quantity) {
          toast({ title: "Error", description: `Cannot receive more than ordered for ${item.description}`, variant: "destructive" });
          continue;
        }
        const { error } = await supabase.from("purchase_order_items")
          .update({ quantity_received: newReceived })
          .eq("id", item.id);
        if (error) throw error;
      }
      toast({ title: "Goods received — stock movements auto-created" });
      setReceiveDialogOpen(false); setReceiveQtys({});
      loadPOItems(selectedPO.id); loadPOs();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const openPODetail = (po: PORow) => {
    setSelectedPO(po);
    loadPOItems(po.id);
  };

  const poStatusColor = (s: string | null) => {
    const map: Record<string, string> = { draft: "#94a3b8", submitted: "#3b82f6", approved: "#22c55e", ordered: "#f59e0b", partially_received: "#8b5cf6", closed: "#6b7280", cancelled: "#ef4444" };
    return map[s ?? ""] ?? undefined;
  };

  const poColumns: Column<PORow>[] = [
    { key: "po_number", label: "PO #", sortable: true, render: r => (
      <button className="text-primary underline-offset-4 hover:underline font-medium" onClick={() => openPODetail(r)}>{r.po_number}</button>
    )},
    { key: "supplier_name", label: "Supplier" },
    { key: "project_name", label: "Project" },
    { key: "status", label: "Status", render: r => r.status ? <StatusBadge label={r.status} color={poStatusColor(r.status)} /> : "—" },
    { key: "total_amount", label: "Total", render: r => `R ${r.total_amount.toLocaleString()}` },
    { key: "order_date", label: "Ordered" },
    { key: "expected_delivery", label: "Expected" },
  ];

  const supColumns: Column<SupplierRow>[] = [
    { key: "name", label: "Name", sortable: true },
    { key: "contact_person", label: "Contact" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
  ];

  return (
    <div>
      <PageHeader title="Procurement" description="Manage purchase orders, line items, and suppliers" breadcrumbs={[{ label: "Procurement" }]} />
      <Tabs defaultValue="purchase-orders" className="space-y-4">
        <TabsList>
          <TabsTrigger value="purchase-orders">Purchase Orders</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
        </TabsList>

        <TabsContent value="purchase-orders" className="space-y-4">
          {isSupervisor && (
            <div className="mb-4">
              <Dialog open={poDialogOpen} onOpenChange={setPoDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />New PO</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Create Purchase Order</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddPO} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2 col-span-2"><Label>PO Number *</Label><Input value={poForm.po_number} onChange={e => setPoForm(p => ({ ...p, po_number: e.target.value }))} required /></div>
                      <div className="space-y-2">
                        <Label>Supplier *</Label>
                        <Select value={poForm.supplier_id} onValueChange={v => setPoForm(p => ({ ...p, supplier_id: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                          <SelectContent>{supplierLookup.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Project</Label>
                        <Select value={poForm.project_id} onValueChange={v => setPoForm(p => ({ ...p, project_id: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                          <SelectContent>{projectLookup.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2"><Label>Expected Delivery</Label><Input type="date" value={poForm.expected_delivery} onChange={e => setPoForm(p => ({ ...p, expected_delivery: e.target.value }))} /></div>
                    </div>
                    <div className="space-y-2"><Label>Notes</Label><Textarea value={poForm.notes} onChange={e => setPoForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Create PO"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* PO Detail Panel */}
          {selectedPO && (
            <Card className="border-primary/30">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    {selectedPO.po_number} — {selectedPO.supplier_name}
                    {selectedPO.status && <StatusBadge label={selectedPO.status} color={poStatusColor(selectedPO.status)} />}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">{selectedPO.project_name ?? "No project"} · R {selectedPO.total_amount.toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  {isSupervisor && (
                    <>
                      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
                        <DialogTrigger asChild><Button variant="outline" size="sm"><Plus className="mr-1 h-3 w-3" />Add Item</Button></DialogTrigger>
                        <DialogContent>
                          <DialogHeader><DialogTitle>Add Line Item to {selectedPO.po_number}</DialogTitle></DialogHeader>
                          <form onSubmit={handleAddItem} className="space-y-4">
                            <div className="space-y-2"><Label>Description *</Label><Input value={itemForm.description} onChange={e => setItemForm(p => ({ ...p, description: e.target.value }))} required /></div>
                            <div className="space-y-2">
                              <Label>Material (links to inventory)</Label>
                              <Select value={itemForm.material_id} onValueChange={v => setItemForm(p => ({ ...p, material_id: v }))}>
                                <SelectTrigger><SelectValue placeholder="Select material (optional)" /></SelectTrigger>
                                <SelectContent>{materialLookup.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
                              </Select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-2"><Label>Quantity *</Label><Input type="number" step="0.01" value={itemForm.quantity} onChange={e => setItemForm(p => ({ ...p, quantity: e.target.value }))} required /></div>
                              <div className="space-y-2"><Label>Unit Price (R) *</Label><Input type="number" step="0.01" value={itemForm.unit_price} onChange={e => setItemForm(p => ({ ...p, unit_price: e.target.value }))} required /></div>
                            </div>
                            <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Add Item"}</Button>
                          </form>
                        </DialogContent>
                      </Dialog>
                      {selectedPO.status && !["closed", "cancelled"].includes(selectedPO.status) && poItems.length > 0 && (
                        <Dialog open={receiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
                          <DialogTrigger asChild><Button size="sm"><ChevronRight className="mr-1 h-3 w-3" />Receive Goods</Button></DialogTrigger>
                          <DialogContent className="max-w-lg">
                            <DialogHeader><DialogTitle>Receive Goods — {selectedPO.po_number}</DialogTitle></DialogHeader>
                            <div className="space-y-3 max-h-[400px] overflow-y-auto">
                              {poItems.map(item => {
                                const remaining = item.quantity - item.quantity_received;
                                return (
                                  <div key={item.id} className="flex items-center gap-3 p-3 rounded-md border">
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium text-sm truncate">{item.description}</p>
                                      <p className="text-xs text-muted-foreground">
                                        Ordered: {item.quantity} · Received: {item.quantity_received} · Remaining: {remaining}
                                      </p>
                                    </div>
                                    <div className="w-24">
                                      <Input
                                        type="number" step="0.01" min="0" max={remaining}
                                        placeholder={`Max ${remaining}`}
                                        value={receiveQtys[item.id] ?? ""}
                                        onChange={e => setReceiveQtys(p => ({ ...p, [item.id]: e.target.value }))}
                                        disabled={remaining <= 0}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            <Button onClick={handleReceiveGoods} className="w-full" disabled={saving}>
                              {saving ? "Processing..." : "Confirm Receipt"}
                            </Button>
                            <p className="text-xs text-muted-foreground text-center">Stock movements will be auto-created for linked materials</p>
                          </DialogContent>
                        </Dialog>
                      )}
                    </>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setSelectedPO(null)}>Close</Button>
                </div>
              </CardHeader>
              <CardContent>
                {poItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No line items yet. Add items to this PO.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b text-muted-foreground">
                        <th className="text-left py-2 pr-4">Description</th>
                        <th className="text-left py-2 pr-4">Material</th>
                        <th className="text-right py-2 pr-4">Qty</th>
                        <th className="text-right py-2 pr-4">Unit Price</th>
                        <th className="text-right py-2 pr-4">Total</th>
                        <th className="text-right py-2 pr-4">Received</th>
                        <th className="text-right py-2">Status</th>
                      </tr></thead>
                      <tbody>
                        {poItems.map(item => (
                          <tr key={item.id} className="border-b last:border-0">
                            <td className="py-2 pr-4">{item.description}</td>
                            <td className="py-2 pr-4 text-muted-foreground">{item.material_name ?? "—"}</td>
                            <td className="py-2 pr-4 text-right">{item.quantity}</td>
                            <td className="py-2 pr-4 text-right">R {item.unit_price.toLocaleString()}</td>
                            <td className="py-2 pr-4 text-right">R {(item.total_price ?? 0).toLocaleString()}</td>
                            <td className="py-2 pr-4 text-right">{item.quantity_received}</td>
                            <td className="py-2 text-right">
                              <StatusBadge
                                label={item.quantity_received >= item.quantity ? "Received" : item.quantity_received > 0 ? "Partial" : "Pending"}
                                color={item.quantity_received >= item.quantity ? "#22c55e" : item.quantity_received > 0 ? "#f59e0b" : "#94a3b8"}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <DataTable columns={poColumns} data={pos} totalCount={poCount} page={poPage} pageSize={PAGE_SIZE}
            onPageChange={setPoPage} searchValue={poSearch} onSearchChange={v => { setPoSearch(v); setPoPage(1); }}
            searchPlaceholder="Search POs..." isLoading={poLoading} />
        </TabsContent>

        <TabsContent value="suppliers">
          {isManager && (
            <div className="mb-4">
              <Dialog open={supDialogOpen} onOpenChange={setSupDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Supplier</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Supplier</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddSupplier} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2 col-span-2"><Label>Name *</Label><Input value={supForm.name} onChange={e => setSupForm(p => ({ ...p, name: e.target.value }))} required /></div>
                      <div className="space-y-2"><Label>Contact</Label><Input value={supForm.contact_person} onChange={e => setSupForm(p => ({ ...p, contact_person: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Email</Label><Input type="email" value={supForm.email} onChange={e => setSupForm(p => ({ ...p, email: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Phone</Label><Input value={supForm.phone} onChange={e => setSupForm(p => ({ ...p, phone: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>City</Label><Input value={supForm.city} onChange={e => setSupForm(p => ({ ...p, city: e.target.value }))} /></div>
                      <div className="space-y-2 col-span-2"><Label>Tax Number</Label><Input value={supForm.tax_number} onChange={e => setSupForm(p => ({ ...p, tax_number: e.target.value }))} /></div>
                    </div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Add Supplier"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={supColumns} data={suppliers} totalCount={supCount} page={supPage} pageSize={PAGE_SIZE}
            onPageChange={setSupPage} searchValue={supSearch} onSearchChange={v => { setSupSearch(v); setSupPage(1); }}
            searchPlaceholder="Search suppliers..." isLoading={supLoading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
