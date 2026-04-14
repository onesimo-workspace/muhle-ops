import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { Plus, Eye, Upload, Download } from "lucide-react";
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
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileUpload } from "@/components/FileUpload";
import { uploadFile, downloadFile } from "@/lib/storage";

type ClientRow = {
  id: string; name: string; contact_person: string | null; email: string | null;
  phone: string | null; city: string | null;
};

type InvoiceRow = {
  id: string; invoice_number: string; client_name: string | null; project_name: string | null;
  total_amount: number; status: string | null; issue_date: string | null; due_date: string | null;
};

type PaymentRow = {
  id: string; amount: number; payment_date: string; payment_method: string | null;
  reference_number: string | null; invoice_number: string | null; proof_path: string | null;
};

const PAGE_SIZE = 10;

export default function Clients() {
  const { toast } = useToast();
  const { isManager } = useRole();
  const { user } = useAuth();

  const queryClient = useQueryClient();
  const [clPage, setClPage] = useState(1);
  const [clSearch, setClSearch] = useState("");
  const [invPage, setInvPage] = useState(1);
  const [payPage, setPayPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [invDialogOpen, setInvDialogOpen] = useState(false);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", contact_person: "", email: "", phone: "", address: "", city: "" });

  // Invoice form
  const [invForm, setInvForm] = useState({ invoice_number: "", client_id: "", project_id: "", due_date: "", notes: "", tax_rate: "15" });
  const [invItems, setInvItems] = useState<{ description: string; quantity: string; unit_price: string }[]>([{ description: "", quantity: "1", unit_price: "" }]);

  // Payment form
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(null);
  const [payForm, setPayForm] = useState({ amount: "", payment_date: new Date().toISOString().split("T")[0], payment_method: "EFT", reference_number: "", notes: "" });
  const [proofFile, setProofFile] = useState<File | null>(null);

  const debouncedClSearch = useDebounce(clSearch, 300);

  const { data: clientQuery = { rows: [], count: 0 }, isLoading: clLoading } = useQuery({
    queryKey: ["clients", { search: debouncedClSearch, page: clPage }],
    queryFn: async () => {
      let q = supabase.from("clients").select("id, name, contact_person, email, phone, city", { count: "exact" }).eq("is_archived", false);
      if (debouncedClSearch) q = q.ilike("name", `%${debouncedClSearch}%`);
      const from = (clPage - 1) * PAGE_SIZE;
      const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("name");
      if (error) throw error;
      return { rows: (data ?? []) as ClientRow[], count: count ?? 0 };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: invoiceQuery = { rows: [], count: 0 }, isLoading: invLoading } = useQuery({
    queryKey: ["invoices", { page: invPage }],
    queryFn: async () => {
      const from = (invPage - 1) * PAGE_SIZE;
      const { data, count, error } = await supabase.from("invoices")
        .select(`id, invoice_number, total_amount, status, issue_date, due_date, clients!inner(name), projects(name)`, { count: "exact" })
        .eq("is_archived", false)
        .range(from, from + PAGE_SIZE - 1)
        .order("issue_date", { ascending: false });
      if (error) throw error;
      return {
        rows: (data ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          invoice_number: r.invoice_number as string,
          client_name: (r.clients as Record<string, unknown>)?.name as string,
          project_name: (r.projects as Record<string, unknown> | null)?.name as string | null,
          total_amount: (r.total_amount as number) ?? 0,
          status: r.status as string | null,
          issue_date: r.issue_date as string | null,
          due_date: r.due_date as string | null,
        })),
        count: count ?? 0,
      };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: paymentQuery = { rows: [], count: 0 }, isLoading: payLoading } = useQuery({
    queryKey: ["payments", { page: payPage }],
    queryFn: async () => {
      const from = (payPage - 1) * PAGE_SIZE;
      const { data, count, error } = await supabase.from("payments")
        .select(`id, amount, payment_date, payment_method, reference_number, invoices!inner(invoice_number), documents(file_path)`, { count: "exact" })
        .range(from, from + PAGE_SIZE - 1)
        .order("payment_date", { ascending: false });
      if (error) throw error;
      return {
        rows: (data ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          amount: r.amount as number,
          payment_date: r.payment_date as string,
          payment_method: r.payment_method as string | null,
          reference_number: r.reference_number as string | null,
          invoice_number: (r.invoices as Record<string, unknown>)?.invoice_number as string | null,
          proof_path: (r.documents as Record<string, unknown> | null)?.file_path as string | null,
        })),
        count: count ?? 0,
      };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: clientLookup = [] } = useQuery({
    queryKey: ["clients", "lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id, name").eq("is_archived", false).order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name: string }[];
    },
    staleTime: 1000 * 60 * 60,
  });

  const { data: projectLookup = [] } = useQuery({
    queryKey: ["projects", "lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("id, name").eq("is_archived", false).order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name: string }[];
    },
    staleTime: 1000 * 60 * 60,
  });

  const clients = clientQuery.rows;
  const clCount = clientQuery.count;
  const invoices = invoiceQuery.rows;
  const invCount = invoiceQuery.count;
  const payments = paymentQuery.rows;
  const payCount = paymentQuery.count;

  const addClientMutation = useMutationWithToast(
    async (payload: typeof form) => {
      const { error } = await supabase.from("clients").insert({
        ...payload,
        created_by: user?.id,
      });
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Client added",
      onSuccess: () => {
        queryClient.invalidateQueries(["clients"]);
        queryClient.invalidateQueries(["clients", "lookup"]);
      },
    }
  );

  const createInvoiceMutation = useMutationWithToast(
    async () => {
      const validItems = invItems.filter((item) => item.description && item.unit_price);
      if (validItems.length === 0) throw new Error("Add at least one line item");
      const subtotal = validItems.reduce((s, item) => s + parseFloat(item.quantity) * parseFloat(item.unit_price), 0);
      const taxRate = parseFloat(invForm.tax_rate) || 0;
      const taxAmount = subtotal * (taxRate / 100);
      const total = subtotal + taxAmount;

      const { data: inv, error } = await supabase.from("invoices").insert({
        invoice_number: invForm.invoice_number,
        client_id: invForm.client_id,
        project_id: invForm.project_id || null,
        due_date: invForm.due_date || null,
        notes: invForm.notes || null,
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        total_amount: total,
        created_by: user?.id,
      }).select("id").single();

      if (error) throw error;
      const items = validItems.map((item) => ({
        invoice_id: inv.id,
        description: item.description,
        quantity: parseFloat(item.quantity),
        unit_price: parseFloat(item.unit_price),
        total_price: parseFloat(item.quantity) * parseFloat(item.unit_price),
      }));

      const { error: itemErr } = await supabase.from("invoice_items").insert(items);
      if (itemErr) throw itemErr;
      return true;
    },
    {
      successMessage: "Invoice created",
      onSuccess: () => queryClient.invalidateQueries(["invoices"]),
    }
  );

  const recordPaymentMutation = useMutationWithToast(
    async () => {
      if (!selectedInvoice) throw new Error("No invoice selected");
      let proofDocId: string | null = null;
      if (proofFile) {
        const { path, error: uploadError } = await uploadFile(proofFile, `payments/${selectedInvoice.id}`);
        if (uploadError) throw new Error(uploadError);
        const { data: doc, error: docErr } = await supabase.from("documents").insert({
          name: `Payment proof - ${selectedInvoice.invoice_number}`,
          file_path: path,
          mime_type: proofFile.type,
          file_size: proofFile.size,
          created_by: user?.id,
        }).select("id").single();
        if (docErr) throw docErr;
        proofDocId = doc.id;
      }

      const { error: paymentError } = await supabase.from("payments").insert({
        invoice_id: selectedInvoice.id,
        amount: parseFloat(payForm.amount),
        payment_date: payForm.payment_date,
        payment_method: payForm.payment_method || null,
        reference_number: payForm.reference_number || null,
        notes: payForm.notes || null,
        proof_document_id: proofDocId,
        created_by: user?.id,
      });
      if (paymentError) throw paymentError;

      const { data: paidData, error: paidErr } = await supabase.from("payments").select("amount").eq("invoice_id", selectedInvoice.id);
      if (paidErr) throw paidErr;
      const totalPaid = (paidData ?? []).reduce((sum, row) => sum + (row.amount as number), 0);
      const newStatus = totalPaid >= selectedInvoice.total_amount ? "paid" : "partially paid";
      const { error: statusErr } = await supabase.from("invoices").update({ status: newStatus }).eq("id", selectedInvoice.id);
      if (statusErr) throw statusErr;
      return true;
    },
    {
      successMessage: "Payment recorded",
      onSuccess: () => {
        queryClient.invalidateQueries(["payments"]);
        queryClient.invalidateQueries(["invoices"]);
      },
    }
  );

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addClientMutation.mutateAsync(form);
      setDialogOpen(false);
      setForm({ name: "", contact_person: "", email: "", phone: "", address: "", city: "" });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createInvoiceMutation.mutateAsync();
      setInvDialogOpen(false);
      setInvForm({ invoice_number: "", client_id: "", project_id: "", due_date: "", notes: "", tax_rate: "15" });
      setInvItems([{ description: "", quantity: "1", unit_price: "" }]);
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    setSaving(true);
    try {
      await recordPaymentMutation.mutateAsync();
      setPayDialogOpen(false);
      setPayForm({ amount: "", payment_date: new Date().toISOString().split("T")[0], payment_method: "EFT", reference_number: "", notes: "" });
      setProofFile(null);
      setSelectedInvoice(null);
    } finally {
      setSaving(false);
    }
  };


  const invStatusColor = (s: string | null) => {
    const map: Record<string, string> = { draft: "#94a3b8", sent: "#3b82f6", "partially paid": "#f59e0b", paid: "#22c55e", overdue: "#ef4444" };
    return map[s ?? ""] ?? undefined;
  };

  const addLineItem = () => setInvItems(p => [...p, { description: "", quantity: "1", unit_price: "" }]);
  const updateLineItem = (idx: number, field: string, value: string) => {
    setInvItems(p => p.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };
  const removeLineItem = (idx: number) => setInvItems(p => p.filter((_, i) => i !== idx));

  const clColumns: Column<ClientRow>[] = [
    { key: "name", label: "Name", sortable: true },
    { key: "contact_person", label: "Contact" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
  ];

  const invColumns: Column<InvoiceRow>[] = [
    { key: "invoice_number", label: "Invoice #", sortable: true },
    { key: "client_name", label: "Client" },
    { key: "project_name", label: "Project" },
    { key: "total_amount", label: "Total", render: r => `R ${r.total_amount.toLocaleString()}` },
    { key: "status", label: "Status", render: r => r.status ? <StatusBadge label={r.status} color={invStatusColor(r.status)} /> : "—" },
    { key: "issue_date", label: "Issued" },
    { key: "due_date", label: "Due" },
    { key: "id", label: "", render: r => isManager && r.status !== "paid" ? (
      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedInvoice(r); setPayDialogOpen(true); }}>
        Record Payment
      </Button>
    ) : null },
  ];

  const payColumns: Column<PaymentRow>[] = [
    { key: "payment_date", label: "Date" },
    { key: "invoice_number", label: "Invoice #" },
    { key: "amount", label: "Amount", render: r => `R ${r.amount.toLocaleString()}` },
    { key: "payment_method", label: "Method" },
    { key: "reference_number", label: "Ref #" },
    { key: "proof_path", label: "Proof", render: r => r.proof_path ? (
      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); downloadFile(r.proof_path!); }}>
        <Download className="h-3.5 w-3.5" />
      </Button>
    ) : "—" },
  ];

  return (
    <div>
      <PageHeader title="Clients & Billing" description="Manage clients, invoices, and payments" breadcrumbs={[{ label: "Clients & Billing" }]} />
      <Tabs defaultValue="clients" className="space-y-4">
        <TabsList>
          <TabsTrigger value="clients">Clients</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>

        <TabsContent value="clients">
          {isManager && (
            <div className="mb-4">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Client</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Client</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddClient} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2 col-span-2"><Label>Name *</Label><Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required /></div>
                      <div className="space-y-2"><Label>Contact Person</Label><Input value={form.contact_person} onChange={e => setForm(p => ({ ...p, contact_person: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Email</Label><Input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>Phone</Label><Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>City</Label><Input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} /></div>
                      <div className="space-y-2 col-span-2"><Label>Address</Label><Input value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} /></div>
                    </div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Add Client"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={clColumns} data={clients} totalCount={clCount} page={clPage} pageSize={PAGE_SIZE}
            onPageChange={setClPage} searchValue={clSearch} onSearchChange={v => { setClSearch(v); setClPage(1); }}
            searchPlaceholder="Search clients..." isLoading={clLoading} />
        </TabsContent>

        <TabsContent value="invoices">
          {isManager && (
            <div className="mb-4">
              <Dialog open={invDialogOpen} onOpenChange={setInvDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Create Invoice</Button></DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader><DialogTitle>Create Invoice</DialogTitle></DialogHeader>
                  <form onSubmit={handleCreateInvoice} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2"><Label>Invoice # *</Label><Input value={invForm.invoice_number} onChange={e => setInvForm(p => ({ ...p, invoice_number: e.target.value }))} required /></div>
                      <div className="space-y-2">
                        <Label>Client *</Label>
                        <Select value={invForm.client_id} onValueChange={v => setInvForm(p => ({ ...p, client_id: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                          <SelectContent>{clientLookup.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Project</Label>
                        <Select value={invForm.project_id} onValueChange={v => setInvForm(p => ({ ...p, project_id: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                          <SelectContent>{projectLookup.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2"><Label>Due Date</Label><Input type="date" value={invForm.due_date} onChange={e => setInvForm(p => ({ ...p, due_date: e.target.value }))} /></div>
                      <div className="space-y-2"><Label>VAT Rate (%)</Label><Input type="number" step="0.01" value={invForm.tax_rate} onChange={e => setInvForm(p => ({ ...p, tax_rate: e.target.value }))} /></div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-base font-semibold">Line Items</Label>
                        <Button type="button" variant="outline" size="sm" onClick={addLineItem}><Plus className="h-3 w-3 mr-1" />Add Item</Button>
                      </div>
                      <div className="space-y-2">
                        {invItems.map((item, idx) => (
                          <div key={idx} className="grid grid-cols-[1fr_80px_100px_32px] gap-2 items-end">
                            <Input placeholder="Description" value={item.description} onChange={e => updateLineItem(idx, "description", e.target.value)} />
                            <Input placeholder="Qty" type="number" value={item.quantity} onChange={e => updateLineItem(idx, "quantity", e.target.value)} />
                            <Input placeholder="Price" type="number" step="0.01" value={item.unit_price} onChange={e => updateLineItem(idx, "unit_price", e.target.value)} />
                            {invItems.length > 1 && (
                              <Button type="button" variant="ghost" size="icon" className="h-10 w-8 text-destructive" onClick={() => removeLineItem(idx)}>×</Button>
                            )}
                          </div>
                        ))}
                      </div>
                      {invItems.some(i => i.unit_price) && (
                        <div className="text-sm text-right text-muted-foreground">
                          Subtotal: R {invItems.reduce((s, i) => s + (parseFloat(i.quantity) || 0) * (parseFloat(i.unit_price) || 0), 0).toLocaleString()}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2"><Label>Notes</Label><Textarea value={invForm.notes} onChange={e => setInvForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={saving || !invForm.client_id || !invForm.invoice_number}>{saving ? "Saving..." : "Create Invoice"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={invColumns} data={invoices} totalCount={invCount} page={invPage} pageSize={PAGE_SIZE}
            onPageChange={setInvPage} isLoading={invLoading} />
        </TabsContent>

        <TabsContent value="payments">
          <DataTable columns={payColumns} data={payments} totalCount={payCount} page={payPage} pageSize={PAGE_SIZE}
            onPageChange={setPayPage} isLoading={payLoading} />
        </TabsContent>
      </Tabs>

      {/* Record Payment Dialog */}
      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record Payment for {selectedInvoice?.invoice_number}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Invoice total: R {selectedInvoice?.total_amount.toLocaleString()}</p>
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Amount (R) *</Label><Input type="number" step="0.01" value={payForm.amount} onChange={e => setPayForm(p => ({ ...p, amount: e.target.value }))} required /></div>
              <div className="space-y-2"><Label>Date *</Label><Input type="date" value={payForm.payment_date} onChange={e => setPayForm(p => ({ ...p, payment_date: e.target.value }))} required /></div>
              <div className="space-y-2">
                <Label>Method</Label>
                <Select value={payForm.payment_method} onValueChange={v => setPayForm(p => ({ ...p, payment_method: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["EFT", "Cash", "Card", "Cheque", "Other"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>Reference #</Label><Input value={payForm.reference_number} onChange={e => setPayForm(p => ({ ...p, reference_number: e.target.value }))} /></div>
            </div>
            <FileUpload onFileSelect={setProofFile} selectedFile={proofFile} onClear={() => setProofFile(null)} label="Attach Proof of Payment" accept="image/*,.pdf" />
            <div className="space-y-2"><Label>Notes</Label><Textarea value={payForm.notes} onChange={e => setPayForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
            <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Record Payment"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
