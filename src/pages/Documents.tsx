import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Plus, Download, Upload } from "lucide-react";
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
import { FileUpload } from "@/components/FileUpload";
import { uploadFile, downloadFile } from "@/lib/storage";

type DocRow = {
  id: string; name: string; document_type_name: string | null; project_name: string | null;
  expiry_date: string | null; created_at: string; file_path: string | null;
};

type ChecklistRow = {
  id: string; title: string; project_name: string | null; is_completed: boolean;
  due_date: string | null; doc_count: number;
};

const PAGE_SIZE = 10;

export default function Documents() {
  const { toast } = useToast();
  const { isSupervisor } = useRole();
  const { user } = useAuth();

  const queryClient = useQueryClient();
  const [docPage, setDocPage] = useState(1);
  const [docSearch, setDocSearch] = useState("");
  const [chkPage, setChkPage] = useState(1);
  const [docDialogOpen, setDocDialogOpen] = useState(false);
  const [chkDocDialogOpen, setChkDocDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [docForm, setDocForm] = useState({ name: "", document_type_id: "", project_id: "", expiry_date: "", notes: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Checklist doc upload state
  const [selectedChecklist, setSelectedChecklist] = useState<ChecklistRow | null>(null);
  const [chkFile, setChkFile] = useState<File | null>(null);
  const [chkDocName, setChkDocName] = useState("");

  const debouncedDocSearch = useDebounce(docSearch, 300);

  const { data: docsQuery = { rows: [], count: 0 }, isLoading: docLoading } = useQuery({
    queryKey: ["documents", { search: debouncedDocSearch, page: docPage }],
    queryFn: async () => {
      let q = supabase.from("documents")
        .select(`id, name, expiry_date, created_at, file_path, document_types(name), projects(name)`, { count: "exact" })
        .eq("is_archived", false)
        .is("checklist_id", null);
      if (debouncedDocSearch) q = q.ilike("name", `%${debouncedDocSearch}%`);
      const from = (docPage - 1) * PAGE_SIZE;
      const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1).order("created_at", { ascending: false });
      if (error) throw error;
      return {
        rows: (data ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          name: r.name as string,
          file_path: r.file_path as string | null,
          document_type_name: (r.document_types as Record<string, unknown> | null)?.name as string | null,
          project_name: (r.projects as Record<string, unknown> | null)?.name as string | null,
          expiry_date: r.expiry_date as string | null,
          created_at: r.created_at as string,
        })),
        count: count ?? 0,
      };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: checksQuery = { rows: [], count: 0 }, isLoading: chkLoading } = useQuery({
    queryKey: ["compliance_checklists", { page: chkPage }],
    queryFn: async () => {
      const from = (chkPage - 1) * PAGE_SIZE;
      const { data, count, error } = await supabase.from("compliance_checklists")
        .select(`id, title, is_completed, due_date, projects!inner(name)`, { count: "exact" })
        .eq("is_archived", false)
        .range(from, from + PAGE_SIZE - 1)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const items = (data ?? []).map((r: Record<string, unknown>) => ({
        id: r.id as string,
        title: r.title as string,
        project_name: (r.projects as Record<string, unknown>)?.name as string,
        is_completed: r.is_completed as boolean,
        due_date: r.due_date as string | null,
        doc_count: 0,
      }));
      if (items.length > 0) {
        const ids = items.map((i) => i.id);
        const { data: docData, error: docDataError } = await supabase.from("documents")
          .select("checklist_id")
          .in("checklist_id", ids)
          .eq("is_archived", false);
        if (docDataError) throw docDataError;
        const countMap: Record<string, number> = {};
        (docData ?? []).forEach((d: Record<string, unknown>) => {
          const cid = d.checklist_id as string;
          countMap[cid] = (countMap[cid] ?? 0) + 1;
        });
        items.forEach((i) => { i.doc_count = countMap[i.id] ?? 0; });
      }
      return { rows: items, count: count ?? 0 };
    },
    keepPreviousData: true,
    staleTime: 1000 * 60 * 3,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["projects", "lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("id, name").eq("is_archived", false).order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name }[];
    },
    staleTime: 1000 * 60 * 60,
  });

  const { data: docTypes = [] } = useQuery({
    queryKey: ["document_types", "lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("document_types").select("id, name").order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name }[];
    },
    staleTime: 1000 * 60 * 60,
  });

  const docs = docsQuery.rows;
  const docCount = docsQuery.count;
  const checks = checksQuery.rows;
  const chkCount = checksQuery.count;

  const toggleChecklistMutation = useMutationWithToast(
    async ({ id, current }: { id: string; current: boolean }) => {
      const { error } = await supabase.from("compliance_checklists").update({
        is_completed: !current,
        completed_at: !current ? new Date().toISOString() : null,
      }).eq("id", id);
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Checklist updated",
      onSuccess: () => queryClient.invalidateQueries(["compliance_checklists"]),
    }
  );

  const addDocMutation = useMutationWithToast(
    async () => {
      let filePath: string | null = null;
      let mimeType: string | null = null;
      let fileSize: number | null = null;
      if (selectedFile) {
        const { path, error: uploadError } = await uploadFile(selectedFile, "general");
        if (uploadError) throw new Error(uploadError);
        filePath = path;
        mimeType = selectedFile.type;
        fileSize = selectedFile.size;
      }
      const { error } = await supabase.from("documents").insert({
        name: docForm.name,
        document_type_id: docForm.document_type_id || null,
        project_id: docForm.project_id || null,
        expiry_date: docForm.expiry_date || null,
        notes: docForm.notes || null,
        created_by: user?.id,
        file_path: filePath,
        mime_type: mimeType,
        file_size: fileSize,
      });
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Document added",
      onSuccess: () => queryClient.invalidateQueries(["documents"]),
    }
  );

  const uploadChecklistDocMutation = useMutationWithToast(
    async () => {
      if (!selectedChecklist || !chkFile) throw new Error("Checklist not selected or file missing");
      const { path, error: uploadError } = await uploadFile(chkFile, `compliance/${selectedChecklist.id}`);
      if (uploadError) throw new Error(uploadError);
      const { error } = await supabase.from("documents").insert({
        name: chkDocName || chkFile.name,
        file_path: path,
        mime_type: chkFile.type,
        file_size: chkFile.size,
        checklist_id: selectedChecklist.id,
        created_by: user?.id,
      });
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Document uploaded to checklist",
      onSuccess: () => queryClient.invalidateQueries(["compliance_checklists"]),
    }
  );

  const handleToggleChecklist = async (id: string, current: boolean) => {
    await toggleChecklistMutation.mutateAsync({ id, current });
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDocMutation.mutateAsync();
      setDocDialogOpen(false);
      setDocForm({ name: "", document_type_id: "", project_id: "", expiry_date: "", notes: "" });
      setSelectedFile(null);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadChecklistDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChecklist || !chkFile) return;
    setSaving(true);
    try {
      await uploadChecklistDocMutation.mutateAsync();
      setChkDocDialogOpen(false);
      setChkFile(null);
      setChkDocName("");
    } finally {
      setSaving(false);
    }
  };

  const docColumns: Column<DocRow>[] = [
    { key: "name", label: "Name", sortable: true },
    { key: "document_type_name", label: "Type" },
    { key: "project_name", label: "Project" },
    { key: "expiry_date", label: "Expires", render: r => {
      if (!r.expiry_date) return "—";
      const days = Math.ceil((new Date(r.expiry_date).getTime() - Date.now()) / 86400000);
      return <span className={days <= 30 ? "text-destructive font-medium" : ""}>{r.expiry_date} {days <= 30 && days > 0 ? `(${days}d)` : days <= 0 ? "(Expired)" : ""}</span>;
    }},
    { key: "file_path", label: "File", render: r => r.file_path ? (
      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); downloadFile(r.file_path!); }}>
        <Download className="h-3.5 w-3.5" />
      </Button>
    ) : "—" },
    { key: "created_at", label: "Added", render: r => new Date(r.created_at).toLocaleDateString() },
  ];

  const chkColumns: Column<ChecklistRow>[] = [
    { key: "title", label: "Item" },
    { key: "project_name", label: "Project" },
    { key: "due_date", label: "Due Date" },
    { key: "doc_count", label: "Docs", render: r => <span className="text-muted-foreground">{r.doc_count} file(s)</span> },
    { key: "is_completed", label: "Status", render: r => (
      <button onClick={(e) => { e.stopPropagation(); if (isSupervisor) handleToggleChecklist(r.id, r.is_completed); }}
        className="cursor-pointer">
        {r.is_completed
          ? <StatusBadge label="Complete" color="#22c55e" />
          : <StatusBadge label="Pending" color="#f59e0b" />}
      </button>
    )},
    { key: "id", label: "", render: r => isSupervisor ? (
      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedChecklist(r); setChkDocDialogOpen(true); }}>
        <Upload className="h-3.5 w-3.5 mr-1" />Attach
      </Button>
    ) : null },
  ];

  return (
    <div>
      <PageHeader title="Documents" description="Store and manage project documents" breadcrumbs={[{ label: "Documents" }]} />
      <Tabs defaultValue="documents" className="space-y-4">
        <TabsList><TabsTrigger value="documents">Documents</TabsTrigger><TabsTrigger value="compliance">Compliance Checklists</TabsTrigger></TabsList>

        <TabsContent value="documents">
          {isSupervisor && (
            <div className="mb-4">
              <Dialog open={docDialogOpen} onOpenChange={setDocDialogOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Document</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Document</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddDoc} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2 col-span-2"><Label>Name *</Label><Input value={docForm.name} onChange={e => setDocForm(p => ({ ...p, name: e.target.value }))} required /></div>
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Select value={docForm.document_type_id} onValueChange={v => setDocForm(p => ({ ...p, document_type_id: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                          <SelectContent>{docTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Project</Label>
                        <Select value={docForm.project_id} onValueChange={v => setDocForm(p => ({ ...p, project_id: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                          <SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2"><Label>Expiry Date</Label><Input type="date" value={docForm.expiry_date} onChange={e => setDocForm(p => ({ ...p, expiry_date: e.target.value }))} /></div>
                    </div>
                    <FileUpload onFileSelect={setSelectedFile} selectedFile={selectedFile} onClear={() => setSelectedFile(null)} label="Attach File" />
                    <div className="space-y-2"><Label>Notes</Label><Textarea value={docForm.notes} onChange={e => setDocForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
                    <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Add Document"}</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <DataTable columns={docColumns} data={docs} totalCount={docCount} page={docPage} pageSize={PAGE_SIZE}
            onPageChange={setDocPage} searchValue={docSearch} onSearchChange={v => { setDocSearch(v); setDocPage(1); }}
            searchPlaceholder="Search documents..." isLoading={docLoading} />
        </TabsContent>

        <TabsContent value="compliance">
          <DataTable columns={chkColumns} data={checks} totalCount={chkCount} page={chkPage} pageSize={PAGE_SIZE}
            onPageChange={setChkPage} isLoading={chkLoading} />
          
          {/* Checklist Document Upload Dialog */}
          <Dialog open={chkDocDialogOpen} onOpenChange={setChkDocDialogOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Attach Document to: {selectedChecklist?.title}</DialogTitle></DialogHeader>
              <form onSubmit={handleUploadChecklistDoc} className="space-y-4">
                <div className="space-y-2"><Label>Document Name</Label><Input value={chkDocName} onChange={e => setChkDocName(e.target.value)} placeholder="Optional — defaults to filename" /></div>
                <FileUpload onFileSelect={setChkFile} selectedFile={chkFile} onClear={() => setChkFile(null)} label="Select File" />
                <Button type="submit" className="w-full" disabled={saving || !chkFile}>{saving ? "Uploading..." : "Upload & Attach"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}
