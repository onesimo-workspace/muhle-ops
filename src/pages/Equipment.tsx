import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Plus, Wrench } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type EquipRow = {
  id: string; name: string; equipment_code: string | null; category: string | null;
  make: string | null; model: string | null; status: string | null; daily_rate: number;
};

type AllocRow = {
  id: string; equipment_name: string | null; project_name: string | null;
  start_date: string; end_date: string | null;
};

type MaintRow = {
  id: string; equipment_name: string | null; maintenance_type: string;
  maintenance_date: string; next_due_date: string | null; cost: number; description: string | null;
};

const PAGE_SIZE = 10;
const MAINT_TYPES = ["preventive", "corrective", "inspection", "emergency"];

export default function Equipment() {
  const { toast } = useToast();
  const { isSupervisor } = useRole();
  const { user } = useAuth();

  const [equip, setEquip] = useState<EquipRow[]>([]);
  const [eqCount, setEqCount] = useState(0);
  const [eqPage, setEqPage] = useState(1);
  const [eqSearch, setEqSearch] = useState("");
  const [eqLoading, setEqLoading] = useState(true);

  const [allocs, setAllocs] = useState<AllocRow[]>([]);
  const [alCount, setAlCount] = useState(0);
  const [alPage, setAlPage] = useState(1);
  const [alLoading, setAlLoading] = useState(true);

  const [maint, setMaint] = useState<MaintRow[]>([]);
  const [maCount, setMaCount] = useState(0);
  const [maPage, setMaPage] = useState(1);
  const [maLoading, setMaLoading] = useState(true);

  const [eqDialogOpen, setEqDialogOpen] = useState(false);
  const [maintDialogOpen, setMaintDialogOpen] = useState(false);
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [eqForm, setEqForm] = useState({ name: "", equipment_code: "", category: "", make: "", model: "", daily_rate: "", serial_number: "" });
  const [maintForm, setMaintForm] = useState({ equipment_id: "", maintenance_type: "preventive", maintenance_date: new Date().toISOString().split("T")[0], description: "", cost: "", performed_by: "" });
  const [completeForm, setCompleteForm] = useState({ id: "", next_due_date: "" });

  const [equipLookup, setEquipLookup] = useState<{ id: string; name: string }[]>([]);

  const loadEquip = useCallback(async () => {
    setEqLoading(true);
    let q = supabase.from("equipment").select("id, name, equipment_code, category, make, model, status, daily_rate", { count: "exact" }).eq("is_archived", false);
    if (eqSearch) q = q.ilike("name", `%${eqSearch}%`);
    const from = (eqPage - 1) * PAGE_SIZE;
    const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("name");
    if (!error) { setEquip((data ?? []) as EquipRow[]); setEqCount(count ?? 0); }
    setEqLoading(false);
  }, [eqPage, eqSearch]);

  const loadAllocs = useCallback(async () => {
    setAlLoading(true);
    const from = (alPage - 1) * PAGE_SIZE;
    const { data, count, error } = await supabase.from("equipment_allocations")
      .select(`id, start_date, end_date, equipment!inner(name), projects!inner(name)`, { count: "exact" })
      .eq("is_archived", false).range(from, from + PAGE_SIZE - 1).order("start_date", { ascending: false });
    if (!error) {
      setAllocs((data ?? []).map((r: Record<string, unknown>) => ({
        id: r.id as string,
        equipment_name: (r.equipment as Record<string, unknown>)?.name as string,
        project_name: (r.projects as Record<string, unknown>)?.name as string,
        start_date: r.start_date as string,
        end_date: r.end_date as string | null,
      })));
      setAlCount(count ?? 0);
    }
    setAlLoading(false);
  }, [alPage]);

  const loadMaint = useCallback(async () => {
    setMaLoading(true);
    const from = (maPage - 1) * PAGE_SIZE;
    const { data, count, error } = await supabase.from("maintenance_logs")
      .select(`id, maintenance_type, maintenance_date, next_due_date, cost, description, equipment!inner(name)`, { count: "exact" })
      .eq("is_archived", false).range(from, from + PAGE_SIZE - 1).order("maintenance_date", { ascending: false });
    if (!error) {
      setMaint((data ?? []).map((r: Record<string, unknown>) => ({
        id: r.id as string,
        equipment_name: (r.equipment as Record<string, unknown>)?.name as string,
        maintenance_type: r.maintenance_type as string,
        maintenance_date: r.maintenance_date as string,
        next_due_date: r.next_due_date as string | null,
        cost: r.cost as number,
        description: r.description as string | null,
      })));
      setMaCount(count ?? 0);
    }
    setMaLoading(false);
  }, [maPage]);

  const loadEquipLookup = useCallback(async () => {
    const { data } = await supabase.from("equipment").select("id, name").eq("is_archived", false).order("name");
    setEquipLookup((data ?? []) as { id: string; name: string }[]);
  }, []);

  useEffect(() => { loadEquip(); }, [loadEquip]);
  useEffect(() => { loadAllocs(); }, [loadAllocs]);
  useEffect(() => { loadMaint(); }, [loadMaint]);
  useEffect(() => { loadEquipLookup(); }, [loadEquipLookup]);

  const handleAddEquip = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const { error } = await supabase.from("equipment").insert({
        name: eqForm.name, equipment_code: eqForm.equipment_code || null,
        category: eqForm.category || null, make: eqForm.make || null, model: eqForm.model || null,
        daily_rate: parseFloat(eqForm.daily_rate || "0"), serial_number: eqForm.serial_number || null,
        created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "Equipment added" }); setEqDialogOpen(false);
      setEqForm({ name: "", equipment_code: "", category: "", make: "", model: "", daily_rate: "", serial_number: "" });
      loadEquip(); loadEquipLookup();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleAddMaint = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const { error } = await supabase.from("maintenance_logs").insert({
        equipment_id: maintForm.equipment_id,
        maintenance_type: maintForm.maintenance_type,
        maintenance_date: maintForm.maintenance_date,
        description: maintForm.description || null,
        cost: parseFloat(maintForm.cost || "0"),
        performed_by: maintForm.performed_by || null,
        created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "Maintenance logged — equipment status set to 'maintenance'" });
      setMaintDialogOpen(false);
      setMaintForm({ equipment_id: "", maintenance_type: "preventive", maintenance_date: new Date().toISOString().split("T")[0], description: "", cost: "", performed_by: "" });
      loadMaint(); loadEquip();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleCompleteMaint = async () => {
    if (!completeForm.id || !completeForm.next_due_date) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("maintenance_logs")
        .update({ next_due_date: completeForm.next_due_date })
        .eq("id", completeForm.id);
      if (error) throw error;
      toast({ title: "Maintenance completed — equipment status restored" });
      setCompleteDialogOpen(false); setCompleteForm({ id: "", next_due_date: "" });
      loadMaint(); loadEquip();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const statusColor = (s: string | null) => {
    if (!s) return undefined;
    const map: Record<string, string> = { available: "#22c55e", allocated: "#f59e0b", maintenance: "#ef4444" };
    return map[s] ?? undefined;
  };

  const eqColumns: Column<EquipRow>[] = [
    { key: "equipment_code", label: "Code" },
    { key: "name", label: "Name", sortable: true },
    { key: "category", label: "Category" },
    { key: "make", label: "Make/Model", render: r => [r.make, r.model].filter(Boolean).join(" ") || "—" },
    { key: "status", label: "Status", render: r => r.status ? <StatusBadge label={r.status} color={statusColor(r.status)} /> : "—" },
    { key: "daily_rate", label: "Daily Rate", render: r => `R ${(r.daily_rate ?? 0).toLocaleString()}` },
  ];

  const alColumns: Column<AllocRow>[] = [
    { key: "equipment_name", label: "Equipment" },
    { key: "project_name", label: "Project" },
    { key: "start_date", label: "Start" },
    { key: "end_date", label: "End", render: r => r.end_date ?? <span className="text-primary font-medium">Ongoing</span> },
  ];

  const maColumns: Column<MaintRow>[] = [
    { key: "equipment_name", label: "Equipment" },
    { key: "maintenance_type", label: "Type", render: r => <span className="capitalize">{r.maintenance_type}</span> },
    { key: "maintenance_date", label: "Date" },
    { key: "next_due_date", label: "Next Due", render: r => r.next_due_date ?? <StatusBadge label="In Progress" color="#f59e0b" /> },
    { key: "cost", label: "Cost", render: r => `R ${(r.cost ?? 0).toLocaleString()}` },
    { key: "description", label: "Action", render: r => !r.next_due_date && isSupervisor ? (
      <Button variant="outline" size="sm" onClick={() => { setCompleteForm({ id: r.id, next_due_date: "" }); setCompleteDialogOpen(true); }}>
        <Wrench className="mr-1 h-3 w-3" />Complete
      </Button>
    ) : null },
  ];

  return (
    <div>
      <PageHeader title="Equipment" description="Track equipment, allocations, and maintenance" breadcrumbs={[{ label: "Equipment" }]} />
      <Tabs defaultValue="equipment" className="space-y-4">
        <TabsList>
          <TabsTrigger value="equipment">Equipment</TabsTrigger>
          <TabsTrigger value="allocations">Allocations</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
        </TabsList>

        <TabsContent value="equipment">
          {isSupervisor && (
            <div className="mb-4">
              <Dialog open={eqDialogOpen} onOpenChange={setEqDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Equipment</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Equipment</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddEquip} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2 col-span-2"><Label>Name *</Label><Input value={eqForm.name} onChange={e => setEqForm(p => ({ ...p, name: e.target.value }))} required /></div>
                      <div className="space-y-2"><Label>Code</Label><Input value={eqForm.equipment_code} onChange={e => setEqForm(p => ({ ...p, equipment_code: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Category</Label><Input value={eqForm.category} onChange={e => setEqForm(p => ({ ...p, category: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Make</Label><Input value={eqForm.make} onChange={e => setEqForm(p => ({ ...p, make: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Model</Label><Input value={eqForm.model} onChange={e => setEqForm(p => ({ ...p, model: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Serial #</Label><Input value={eqForm.serial_number} onChange={e => setEqForm(p => ({ ...p, serial_number: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Daily Rate (R)</Label><Input type="number" step="0.01" value={eqForm.daily_rate} onChange={e => setEqForm(p => ({ ...p, daily_rate: e.target.value }))} /></div>
                    </div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Add Equipment"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={eqColumns} data={equip} totalCount={eqCount} page={eqPage} pageSize={PAGE_SIZE}
            onPageChange={setEqPage} searchValue={eqSearch} onSearchChange={v => { setEqSearch(v); setEqPage(1); }}
            searchPlaceholder="Search equipment..." isLoading={eqLoading} />
        </TabsContent>

        <TabsContent value="allocations">
          <p className="text-sm text-muted-foreground mb-4">Allocations are auto-managed when tasks with assigned equipment change status. Manual entries are also supported.</p>
          <DataTable columns={alColumns} data={allocs} totalCount={alCount} page={alPage} pageSize={PAGE_SIZE}
            onPageChange={setAlPage} isLoading={alLoading} />
        </TabsContent>

        <TabsContent value="maintenance">
          {isSupervisor && (
            <div className="mb-4">
              <Dialog open={maintDialogOpen} onOpenChange={setMaintDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Log Maintenance</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Log Maintenance</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddMaint} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Equipment *</Label>
                      <Select value={maintForm.equipment_id} onValueChange={v => setMaintForm(p => ({ ...p, equipment_id: v }))}>
                        <SelectTrigger><SelectValue placeholder="Select equipment" /></SelectTrigger>
                        <SelectContent>{equipLookup.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Type *</Label>
                        <Select value={maintForm.maintenance_type} onValueChange={v => setMaintForm(p => ({ ...p, maintenance_type: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{MAINT_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2"><Label>Date *</Label><Input type="date" value={maintForm.maintenance_date} onChange={e => setMaintForm(p => ({ ...p, maintenance_date: e.target.value }))} required /></div>
                      <div className="space-y-2"><Label>Cost (R)</Label><Input type="number" step="0.01" value={maintForm.cost} onChange={e => setMaintForm(p => ({ ...p, cost: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Performed By</Label><Input value={maintForm.performed_by} onChange={e => setMaintForm(p => ({ ...p, performed_by: e.target.value }))} /></div>
                    </div>
                    <div className="space-y-2"><Label>Description</Label><Textarea value={maintForm.description} onChange={e => setMaintForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Log Maintenance"}</Button>
                    <p className="text-xs text-muted-foreground text-center">Equipment status will auto-change to "maintenance"</p>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={maColumns} data={maint} totalCount={maCount} page={maPage} pageSize={PAGE_SIZE}
            onPageChange={setMaPage} isLoading={maLoading} />

          {/* Complete Maintenance Dialog */}
          <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Complete Maintenance</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Next Due Date *</Label>
                  <Input type="date" value={completeForm.next_due_date} onChange={e => setCompleteForm(p => ({ ...p, next_due_date: e.target.value }))} required />
                </div>
                <Button onClick={handleCompleteMaint} className="w-full" disabled={saving || !completeForm.next_due_date}>
                  {saving ? "Saving..." : "Mark Complete"}
                </Button>
                <p className="text-xs text-muted-foreground text-center">Equipment will be restored to available/allocated status</p>
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}
