import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

type LookupItem = { id: string; label: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
};

export function TimeEntryDialog({ open, onOpenChange, onSuccess }: Props) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<LookupItem[]>([]);
  const [projects, setProjects] = useState<LookupItem[]>([]);
  const [tasks, setTasks] = useState<LookupItem[]>([]);
  const [linkedEmployee, setLinkedEmployee] = useState<string | null>(null);

  const [form, setForm] = useState({
    employee_id: "", project_id: "", task_id: "",
    date_logged: new Date().toISOString().split("T")[0],
    hours_worked: "", overtime_hours: "0", notes: "",
  });

  const loadLookups = useCallback(async () => {
    const [e, p] = await Promise.all([
      supabase.from("employees").select("id, first_name, last_name, profile_id").eq("is_archived", false).order("first_name"),
      supabase.from("projects").select("id, name").eq("is_archived", false).order("name"),
    ]);

    const empList = (e.data ?? []).map((r: Record<string, unknown>) => ({
      id: r.id as string,
      label: `${r.first_name} ${r.last_name}`,
      profile_id: r.profile_id as string | null,
    }));

    setEmployees(empList.map(({ id, label }) => ({ id, label })));
    setProjects((p.data ?? []).map((r: Record<string, unknown>) => ({
      id: r.id as string, label: r.name as string,
    })));

    // Auto-fill employee from logged-in user profile
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (profile) {
        const linked = empList.find((emp) => emp.profile_id === profile.id);
        if (linked) {
          setLinkedEmployee(linked.id);
          setForm(prev => ({ ...prev, employee_id: linked.id }));
        }
      }
    }
  }, [user]);

  // Load tasks when project changes
  useEffect(() => {
    if (!form.project_id) { setTasks([]); return; }
    supabase.from("tasks")
      .select("id, title")
      .eq("project_id", form.project_id)
      .eq("is_archived", false)
      .order("title")
      .then(({ data }) => {
        setTasks((data ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string, label: r.title as string,
        })));
      });
  }, [form.project_id]);

  useEffect(() => { loadLookups(); }, [loadLookups]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase.from("time_entries").insert({
        employee_id: form.employee_id,
        project_id: form.project_id,
        task_id: form.task_id || null,
        date_logged: form.date_logged,
        hours_worked: parseFloat(form.hours_worked),
        overtime_hours: parseFloat(form.overtime_hours || "0"),
        notes: form.notes || null,
        status: "pending",
        created_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "Time entry logged", description: "Awaiting manager approval." });
      onOpenChange(false);
      setForm({
        employee_id: linkedEmployee ?? "",
        project_id: "", task_id: "",
        date_logged: new Date().toISOString().split("T")[0],
        hours_worked: "", overtime_hours: "0", notes: "",
      });
      onSuccess();
    } catch (err: unknown) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-2 h-4 w-4" /> Log Time</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Log Time Entry</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Employee *</Label>
            <Select value={form.employee_id} onValueChange={(v) => setForm(p => ({ ...p, employee_id: v }))}>
              <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>{employees.map(e => <SelectItem key={e.id} value={e.id}>{e.label}</SelectItem>)}</SelectContent>
            </Select>
            {linkedEmployee && form.employee_id === linkedEmployee && (
              <p className="text-xs text-muted-foreground">Auto-filled from your profile</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>Project *</Label>
            <Select value={form.project_id} onValueChange={(v) => setForm(p => ({ ...p, project_id: v, task_id: "" }))}>
              <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
              <SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {tasks.length > 0 && (
            <div className="space-y-2">
              <Label>Task (optional)</Label>
              <Select value={form.task_id} onValueChange={(v) => setForm(p => ({ ...p, task_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select task" /></SelectTrigger>
                <SelectContent>{tasks.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label>Date *</Label>
              <Input type="date" value={form.date_logged} onChange={e => setForm(p => ({ ...p, date_logged: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label>Regular Hours *</Label>
              <Input type="number" step="0.5" min="0" max="24" value={form.hours_worked} onChange={e => setForm(p => ({ ...p, hours_worked: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label>OT Hours</Label>
              <Input type="number" step="0.5" min="0" value={form.overtime_hours} onChange={e => setForm(p => ({ ...p, overtime_hours: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} />
          </div>
          <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving..." : "Log Entry"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
