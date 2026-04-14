import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useRole } from "@/hooks/useRole";
import {
  activateProject,
  closeProject,
  validateProjectActivation,
  validateProjectCloseout,
  LifecycleValidation,
} from "@/lib/project-lifecycle";
import {
  Edit,
  Play,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type ProjectFull = {
  id: string;
  name: string;
  description: string | null;
  project_code: string | null;
  status_id: string | null;
  client_id: string | null;
  supervisor_id: string | null;
  project_manager_id: string | null;
  budget_estimated: number | null;
  budget_actual: number | null;
  start_date: string | null;
  end_date: string | null;
  address: string | null;
  city: string | null;
  is_archived: boolean | null;
};

type StatusOption = { id: string; name: string; color: string | null };

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isManager } = useRole();

  const [project, setProject] = useState<ProjectFull | null>(null);
  const [statuses, setStatuses] = useState<StatusOption[]>([]);
  const [statusName, setStatusName] = useState("");
  const [statusColor, setStatusColor] = useState("");
  const [clientName, setClientName] = useState("");
  const [pmName, setPmName] = useState("");
  const [supervisorName, setSupervisorName] = useState("");
  const [loading, setLoading] = useState(true);
  const [activationCheck, setActivationCheck] = useState<LifecycleValidation | null>(null);
  const [closeoutCheck, setCloseoutCheck] = useState<LifecycleValidation | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadProject = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [{ data: p }, { data: sts }] = await Promise.all([
        supabase.from("projects").select("*").eq("id", id).single(),
        supabase.from("project_status").select("id, name, color").order("sort_order"),
      ]);
      if (!p) return navigate("/projects");
      setProject(p as ProjectFull);
      setStatuses((sts ?? []) as StatusOption[]);

      const status = (sts ?? []).find((s: StatusOption) => s.id === p.status_id);
      setStatusName(status?.name ?? "—");
      setStatusColor(status?.color ?? "");

      // Load related names
      const [clientRes, pmRes, supRes] = await Promise.all([
        p.client_id ? supabase.from("clients").select("name").eq("id", p.client_id).single() : null,
        p.project_manager_id ? supabase.from("profiles").select("full_name").eq("id", p.project_manager_id).single() : null,
        p.supervisor_id ? supabase.from("profiles").select("full_name").eq("id", p.supervisor_id).single() : null,
      ]);
      setClientName(clientRes?.data?.name ?? "—");
      setPmName(pmRes?.data?.full_name ?? "—");
      setSupervisorName(supRes?.data?.full_name ?? "—");

      // Run lifecycle validations
      try {
        const [actVal, closeVal] = await Promise.all([
          validateProjectActivation(id),
          validateProjectCloseout(id),
        ]);
        setActivationCheck(actVal);
        setCloseoutCheck(closeVal);
      } catch {
        // RPC may not exist yet in types, ignore
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const handleActivate = async () => {
    if (!project || !id) return;
    setActionLoading(true);
    try {
      const activeStatus = statuses.find((s) => s.name === "Active");
      if (!activeStatus) throw new Error("Active status not found. Please add it to project_status.");
      await activateProject(id, activeStatus.id);
      toast({ title: "Project activated" });
      loadProject();
    } catch (err: unknown) {
      toast({ title: "Cannot activate", description: err instanceof Error ? err.message : "Validation failed", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleClose = async () => {
    if (!project || !id) return;
    setActionLoading(true);
    try {
      const closedStatus = statuses.find((s) => s.name === "Closed");
      if (!closedStatus) throw new Error("Closed status not found. Please add it to project_status.");
      await closeProject(id, closedStatus.id);
      toast({ title: "Project closed" });
      loadProject();
    } catch (err: unknown) {
      toast({ title: "Cannot close", description: err instanceof Error ? err.message : "Validation failed", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!id) return;
    const { error } = await supabase.from("projects").update({ is_archived: true }).eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Project archived" });
      navigate("/projects");
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40" />)}
        </div>
      </div>
    );
  }

  if (!project) return null;

  const isPlanningOrDraft = ["Planning", "Draft", ""].includes(statusName);
  const isActive = statusName === "Active";
  const isClosed = statusName === "Closed";
  const variance = (project.budget_estimated ?? 0) - (project.budget_actual ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={project.project_code ?? undefined}
        breadcrumbs={[{ label: "Projects", href: "/projects" }, { label: project.name }]}
        actions={
          <div className="flex gap-2 flex-wrap">
            {isManager && !isClosed && (
              <Button variant="outline" onClick={() => navigate(`/projects/${id}/edit`)}>
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Button>
            )}
            {isManager && isPlanningOrDraft && (
              <Button onClick={handleActivate} disabled={actionLoading || !activationCheck?.valid}>
                <Play className="mr-2 h-4 w-4" /> Activate
              </Button>
            )}
            {isManager && isActive && (
              <Button onClick={handleClose} disabled={actionLoading || !closeoutCheck?.valid}>
                <Lock className="mr-2 h-4 w-4" /> Close Out
              </Button>
            )}
            {isManager && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="icon"><Trash2 className="h-4 w-4" /></Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Archive project?</AlertDialogTitle>
                    <AlertDialogDescription>This will soft-delete the project. It can be restored later.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleArchive}>Archive</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        }
      />

      {/* Lifecycle Validation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isPlanningOrDraft && activationCheck && (
          <Card className={activationCheck.valid ? "border-success/50" : "border-warning/50"}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                {activationCheck.valid ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-warning" />
                )}
                Activation Readiness
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activationCheck.valid ? (
                <p className="text-sm text-muted-foreground">All gates passed. Ready to activate.</p>
              ) : (
                <ul className="text-sm space-y-1">
                  {activationCheck.errors.map((e, i) => (
                    <li key={i} className="text-destructive">• {e}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}

        {isActive && closeoutCheck && (
          <Card className={closeoutCheck.valid ? "border-success/50" : "border-warning/50"}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                {closeoutCheck.valid ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-warning" />
                )}
                Close-Out Readiness
              </CardTitle>
            </CardHeader>
            <CardContent>
              {closeoutCheck.valid ? (
                <p className="text-sm text-muted-foreground">All gates passed. Ready to close.</p>
              ) : (
                <ul className="text-sm space-y-1">
                  {closeoutCheck.errors.map((e, i) => (
                    <li key={i} className="text-destructive">• {e}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Project Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Status</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusBadge label={statusName} color={statusColor || undefined} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Client</CardTitle>
          </CardHeader>
          <CardContent><p className="text-sm font-medium">{clientName}</p></CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Project Manager</CardTitle>
          </CardHeader>
          <CardContent><p className="text-sm font-medium">{pmName}</p></CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Supervisor</CardTitle>
          </CardHeader>
          <CardContent><p className="text-sm font-medium">{supervisorName}</p></CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">Estimated: <span className="font-medium">R {(project.budget_estimated ?? 0).toLocaleString()}</span></p>
            <p className="text-sm">Actual: <span className="font-medium">R {(project.budget_actual ?? 0).toLocaleString()}</span></p>
            <p className={`text-sm font-semibold ${variance < 0 ? "text-destructive" : "text-success"}`}>
              Variance: R {variance.toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">Start: <span className="font-medium">{project.start_date ?? "—"}</span></p>
            <p className="text-sm">End: <span className="font-medium">{project.end_date ?? "—"}</span></p>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{project.description ?? "No description provided."}</p>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Location</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{[project.address, project.city].filter(Boolean).join(", ") || "—"}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
