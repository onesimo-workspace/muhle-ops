import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { KpiCard } from "@/components/KpiCard";
import { Button } from "@/components/ui/button";
import { Plus, DollarSign, TrendingUp, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FinRow = {
  id: string; entry_type: string; amount: number; transaction_date: string;
  description: string | null; project_name: string | null; category_name: string | null;
  reference_number: string | null;
};

type CashFlow = { total_invoiced: number; total_received: number; outstanding: number };

const PAGE_SIZE = 10;
const ENTRY_TYPES = ["labour", "material", "equipment", "overhead", "procurement", "adjustment"];
const QUARTERS = [
  { label: "Q1 (Jan–Mar)", value: "Q1" },
  { label: "Q2 (Apr–Jun)", value: "Q2" },
  { label: "Q3 (Jul–Sep)", value: "Q3" },
  { label: "Q4 (Oct–Dec)", value: "Q4" },
];

function getQuarterDateRange(q: string, year: number): { from: string; to: string } {
  const ranges: Record<string, [number, number]> = { Q1: [0, 2], Q2: [3, 5], Q3: [6, 8], Q4: [9, 11] };
  const [startMonth, endMonth] = ranges[q];
  return {
    from: `${year}-${String(startMonth + 1).padStart(2, "0")}-01`,
    to: `${year}-${String(endMonth + 1).padStart(2, "0")}-${new Date(year, endMonth + 1, 0).getDate()}`,
  };
}

export default function Financials() {
  const { toast } = useToast();
  const { isSupervisor } = useRole();
  const { user } = useAuth();

  const [data, setData] = useState<FinRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [cashFlow, setCashFlow] = useState<CashFlow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Filters
  const [filterProject, setFilterProject] = useState("");
  const [filterQuarter, setFilterQuarter] = useState("");
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [filterType, setFilterType] = useState("");

  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ entry_type: "labour", amount: "", transaction_date: new Date().toISOString().split("T")[0], description: "", project_id: "", category_id: "", reference_number: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("financial_entries")
      .select(`id, entry_type, amount, transaction_date, description, reference_number,
        projects!inner(name), cost_categories(name)`, { count: "exact" })
      .eq("is_archived", false);
    if (search) q = q.ilike("description", `%${search}%`);
    if (filterProject) q = q.eq("project_id", filterProject);
    if (filterType) q = q.eq("entry_type", filterType);
    if (filterQuarter && filterYear) {
      const { from: dFrom, to: dTo } = getQuarterDateRange(filterQuarter, parseInt(filterYear));
      q = q.gte("transaction_date", dFrom).lte("transaction_date", dTo);
    }
    const from = (page - 1) * PAGE_SIZE;
    const { data: rows, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("transaction_date", { ascending: false });
    if (!error) {
      setData((rows ?? []).map((r: Record<string, unknown>) => ({
        id: r.id as string, entry_type: r.entry_type as string, amount: r.amount as number,
        transaction_date: r.transaction_date as string, description: r.description as string | null,
        project_name: (r.projects as Record<string, unknown>)?.name as string,
        category_name: (r.cost_categories as Record<string, unknown> | null)?.name as string | null,
        reference_number: r.reference_number as string | null,
      })));
      setTotalCount(count ?? 0);
    }
    setLoading(false);
  }, [page, search, filterProject, filterQuarter, filterYear, filterType]);

  const loadCashFlow = useCallback(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase.from as any)("v_cash_flow").select("*").single();
    if (data) setCashFlow(data as CashFlow);
  }, []);

  const loadLookups = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from("projects").select("id, name").eq("is_archived", false).order("name"),
      supabase.from("cost_categories").select("id, name").order("name"),
    ]);
    setProjects((p.data ?? []) as { id: string; name: string }[]);
    setCategories((c.data ?? []) as { id: string; name: string }[]);
  }, []);

  useEffect(() => { loadLookups(); loadCashFlow(); }, [loadLookups, loadCashFlow]);
  useEffect(() => { loadData(); }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const { error } = await supabase.from("financial_entries").insert({
        entry_type: form.entry_type, amount: parseFloat(form.amount),
        transaction_date: form.transaction_date, description: form.description || null,
        project_id: form.project_id, category_id: form.category_id || null,
        reference_number: form.reference_number || null, created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "Financial entry recorded" }); setDialogOpen(false);
      setForm({ entry_type: "labour", amount: "", transaction_date: new Date().toISOString().split("T")[0], description: "", project_id: "", category_id: "", reference_number: "" });
      loadData(); loadCashFlow();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const clearFilters = () => { setFilterProject(""); setFilterQuarter(""); setFilterType(""); setFilterYear(String(new Date().getFullYear())); setPage(1); };
  const hasFilters = filterProject || filterQuarter || filterType;

  const years = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - i));

  const columns: Column<FinRow>[] = [
    { key: "transaction_date", label: "Date", sortable: true },
    { key: "entry_type", label: "Type", render: r => <span className="capitalize font-medium">{r.entry_type}</span> },
    { key: "project_name", label: "Project" },
    { key: "category_name", label: "Category" },
    { key: "amount", label: "Amount", render: r => `R ${r.amount.toLocaleString()}` },
    { key: "description", label: "Description" },
    { key: "reference_number", label: "Ref #" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Financials" description="Monitor project finances and budgets" breadcrumbs={[{ label: "Financials" }]}
        actions={isSupervisor ? (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Entry</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Financial Entry</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Type *</Label>
                    <Select value={form.entry_type} onValueChange={v => setForm(p => ({ ...p, entry_type: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{ENTRY_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>Amount (R) *</Label><Input type="number" step="0.01" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} required /></div>
                  <div className="space-y-2">
                    <Label>Project *</Label>
                    <Select value={form.project_id} onValueChange={v => setForm(p => ({ ...p, project_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                      <SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select value={form.category_id} onValueChange={v => setForm(p => ({ ...p, category_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>Date *</Label><Input type="date" value={form.transaction_date} onChange={e => setForm(p => ({ ...p, transaction_date: e.target.value }))} required /></div>
                  <div className="space-y-2"><Label>Ref #</Label><Input value={form.reference_number} onChange={e => setForm(p => ({ ...p, reference_number: e.target.value }))} /></div>
                </div>
                <div className="space-y-2"><Label>Description</Label><Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
                <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Record Entry"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        ) : undefined}
      />

      {cashFlow && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard title="Total Invoiced" value={`R ${cashFlow.total_invoiced.toLocaleString()}`} icon={DollarSign} />
          <KpiCard title="Total Received" value={`R ${cashFlow.total_received.toLocaleString()}`} icon={TrendingUp} />
          <KpiCard title="Outstanding" value={`R ${cashFlow.outstanding.toLocaleString()}`} icon={TrendingDown} trend={cashFlow.outstanding > 0 ? "down" : "neutral"} />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Project</Label>
          <Select value={filterProject} onValueChange={v => { setFilterProject(v); setPage(1); }}>
            <SelectTrigger className="w-[180px] h-9"><SelectValue placeholder="All projects" /></SelectTrigger>
            <SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Quarter</Label>
          <Select value={filterQuarter} onValueChange={v => { setFilterQuarter(v); setPage(1); }}>
            <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="All" /></SelectTrigger>
            <SelectContent>{QUARTERS.map(q => <SelectItem key={q.value} value={q.value}>{q.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Year</Label>
          <Select value={filterYear} onValueChange={v => { setFilterYear(v); setPage(1); }}>
            <SelectTrigger className="w-[100px] h-9"><SelectValue /></SelectTrigger>
            <SelectContent>{years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <Select value={filterType} onValueChange={v => { setFilterType(v); setPage(1); }}>
            <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="All types" /></SelectTrigger>
            <SelectContent>{ENTRY_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
      </div>

      <DataTable columns={columns} data={data} totalCount={totalCount} page={page} pageSize={PAGE_SIZE}
        onPageChange={setPage} searchValue={search} onSearchChange={v => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search entries..." isLoading={loading} />
    </div>
  );
}
