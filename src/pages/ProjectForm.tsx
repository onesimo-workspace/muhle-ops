import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type StatusOption = { id: string; name: string };
type ClientOption = { id: string; name: string };
type ProfileOption = { id: string; full_name: string };

export default function ProjectForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { toast } = useToast();

  const [statuses, setStatuses] = useState<StatusOption[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    project_code: "",
    status_id: "",
    client_id: "",
    project_manager_id: "",
    supervisor_id: "",
    budget_estimated: "",
    start_date: "",
    end_date: "",
    address: "",
    city: "Durban",
  });

  useEffect(() => {
    async function loadOptions() {
      const [s, c, p] = await Promise.all([
        supabase.from("project_status").select("id, name").order("sort_order"),
        supabase.from("clients").select("id, name").eq("is_archived", false).order("name"),
        supabase.from("profiles").select("id, full_name").order("full_name"),
      ]);
      setStatuses((s.data as StatusOption[]) ?? []);
      setClients((c.data as ClientOption[]) ?? []);
      setProfiles((p.data as ProfileOption[]) ?? []);
    }
    loadOptions();
  }, []);

  useEffect(() => {
    if (!id) return;
    async function loadProject() {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();
      if (error || !data) return;
      setForm({
        name: data.name ?? "",
        description: data.description ?? "",
        project_code: data.project_code ?? "",
        status_id: data.status_id ?? "",
        client_id: data.client_id ?? "",
        project_manager_id: data.project_manager_id ?? "",
        supervisor_id: data.supervisor_id ?? "",
        budget_estimated: data.budget_estimated?.toString() ?? "",
        start_date: data.start_date ?? "",
        end_date: data.end_date ?? "",
        address: data.address ?? "",
        city: data.city ?? "Durban",
      });
    }
    loadProject();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const payload = {
      name: form.name,
      description: form.description || null,
      project_code: form.project_code || null,
      status_id: form.status_id || null,
      client_id: form.client_id || null,
      project_manager_id: form.project_manager_id || null,
      supervisor_id: form.supervisor_id || null,
      budget_estimated: form.budget_estimated ? parseFloat(form.budget_estimated) : 0,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      address: form.address || null,
      city: form.city || "Durban",
    };

    try {
      if (isEdit) {
        const { error } = await supabase.from("projects").update(payload).eq("id", id!);
        if (error) throw error;
        toast({ title: "Project updated" });
      } else {
        const { error } = await supabase.from("projects").insert(payload);
        if (error) throw error;
        toast({ title: "Project created" });
      }
      navigate("/projects");
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const update = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div>
      <PageHeader
        title={isEdit ? "Edit Project" : "New Project"}
        breadcrumbs={[{ label: "Projects", href: "/projects" }, { label: isEdit ? "Edit" : "New" }]}
      />
      <Card className="max-w-3xl">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="name">Project Name *</Label>
                <Input id="name" value={form.name} onChange={(e) => update("name", e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project_code">Project Code</Label>
                <Input id="project_code" value={form.project_code} onChange={(e) => update("project_code", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status_id} onValueChange={(v) => update("status_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
                  <SelectContent>
                    {statuses.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Client</Label>
                <Select value={form.client_id} onValueChange={(v) => update("client_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Project Manager</Label>
                <Select value={form.project_manager_id} onValueChange={(v) => update("project_manager_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Select PM" /></SelectTrigger>
                  <SelectContent>
                    {profiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Supervisor</Label>
                <Select value={form.supervisor_id} onValueChange={(v) => update("supervisor_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Select supervisor" /></SelectTrigger>
                  <SelectContent>
                    {profiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="budget">Estimated Budget (R)</Label>
                <Input id="budget" type="number" value={form.budget_estimated} onChange={(e) => update("budget_estimated", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input id="start_date" type="date" value={form.start_date} onChange={(e) => update("start_date", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End Date</Label>
                <Input id="end_date" type="date" value={form.end_date} onChange={(e) => update("end_date", e.target.value)} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" value={form.description} onChange={(e) => update("description", e.target.value)} rows={3} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input id="address" value={form.address} onChange={(e) => update("address", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input id="city" value={form.city} onChange={(e) => update("city", e.target.value)} />
              </div>
            </div>
            <div className="flex gap-3">
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : isEdit ? "Update Project" : "Create Project"}
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate("/projects")}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
