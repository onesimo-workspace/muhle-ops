import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useRole } from "@/hooks/useRole";
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  Loader2,
  Download,
  AlertCircle,
  TrendingUp,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * UC03: Bill of Quantities (BOQ) / Quantity Surveyor Portal
 * Allows QS to create and manage detailed cost estimates
 * Route: /boq
 */

interface BOQHeader {
  id: string;
  project_id: string;
  created_by: string;
  title: string;
  description: string | null;
  version: number;
  reference_number: string | null;
  boq_date: string;
  total_cost_estimate: number | null;
  contingency_percentage: number;
  contingency_amount: number | null;
  total_with_contingency: number | null;
  status: "draft" | "submitted" | "reviewed" | "approved" | "rejected";
  submitted_date: string | null;
  approved_by: string | null;
  approved_date: string | null;
  reviewer_notes: string | null;
  created_at: string;
  updated_at: string;
  project_name?: string;
  created_by_email?: string;
  line_item_count?: number;
  subtotal?: number;
}

interface Project {
  id: string;
  title: string;
}

export default function BOQManager() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const { role } = useRole();

  const [boqs, setBoqs] = useState<BOQHeader[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedBOQ, setSelectedBOQ] = useState<BOQHeader | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "draft" | "submitted" | "approved">("all");

  const [newBOQ, setNewBOQ] = useState({
    project_id: "",
    title: "",
    description: "",
    reference_number: "",
    boq_date: new Date().toISOString().split("T")[0],
    contingency_percentage: 10,
  });

  const isAuthorized = role && ["qs", "manager", "supervisor"].includes(role);

  useEffect(() => {
    if (!isAuthorized) return;
    loadData();
  }, [isAuthorized, filter]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load projects
      const { data: projectsData, error: projectsError } = await supabase
        .from("projects")
        .select("id, title");

      if (projectsError) throw projectsError;
      setProjects(projectsData || []);

      // Load BOQs
      let query = supabase.from("v_boq_cost_breakdown").select("*");

      if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const { data: boqsData, error: boqsError } = await query.order("boq_date", {
        ascending: false,
      });

      if (boqsError) throw boqsError;
      setBoqs(boqsData || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load BOQs";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBOQ = async () => {
    if (!newBOQ.project_id || !newBOQ.title) {
      toast({
        title: "Validation Error",
        description: "Please fill in required fields (project, title)",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase.from("boq_headers").insert([
        {
          project_id: newBOQ.project_id,
          created_by: user?.id,
          title: newBOQ.title,
          description: newBOQ.description || null,
          reference_number: newBOQ.reference_number || null,
          boq_date: newBOQ.boq_date,
          contingency_percentage: newBOQ.contingency_percentage,
          status: "draft",
        },
      ]);

      if (error) throw error;

      toast({
        title: "Success",
        description: "BOQ created successfully",
      });

      setCreateDialogOpen(false);
      setNewBOQ({
        project_id: "",
        title: "",
        description: "",
        reference_number: "",
        boq_date: new Date().toISOString().split("T")[0],
        contingency_percentage: 10,
      });

      loadData();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to create BOQ";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleDeleteBOQ = async (boqId: string) => {
    if (!confirm("Are you sure? This will delete the entire BOQ and all line items.")) {
      return;
    }

    try {
      const { error } = await supabase.from("boq_headers").delete().eq("id", boqId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "BOQ deleted successfully",
      });

      loadData();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to delete BOQ";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "bg-gray-100 text-gray-800";
      case "submitted":
        return "bg-yellow-100 text-yellow-800";
      case "reviewed":
        return "bg-blue-100 text-blue-800";
      case "approved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BOQ Manager"
          description="You don't have permission to access this page"
        />
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-600" />
              <p className="text-red-900">
                Only quantity surveyors, managers, and supervisors can access BOQs.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BOQ Manager"
          description="Sign in to manage BOQs"
        />
        <Alert>
          <AlertDescription>
            Please sign in to access BOQs.{" "}
            <Button variant="link" onClick={() => navigate("/auth")}>
              Go to login
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Bill of Quantities (BOQ)"
          description="Create and manage cost estimates for projects"
        />
        <Button onClick={() => setCreateDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          New BOQ
        </Button>
      </div>

      {/* Filter Tabs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filter by Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            {(["all", "draft", "submitted", "approved"] as const).map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                onClick={() => setFilter(f)}
                className="capitalize"
              >
                {f === "all" ? "All BOQs" : f}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* BOQs Table */}
      {loading ? (
        <Card>
          <CardContent className="pt-6 flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      ) : boqs.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground py-12">
            <p>No BOQs found. Create your first BOQ to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Title</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead className="text-right">With Contingency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {boqs.map((boq) => (
                  <TableRow key={boq.id}>
                    <TableCell className="font-medium">{boq.boq_title || boq.title}</TableCell>
                    <TableCell>{boq.project_name}</TableCell>
                    <TableCell className="text-right font-mono">
                      R {(boq.subtotal || 0).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-right font-mono text-green-600 font-semibold">
                      R {(boq.total_with_contingency || 0).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(boq.status)}>
                        {boq.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedBOQ(boq);
                            setViewDialogOpen(true);
                          }}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {boq.status === "draft" && (
                          <>
                            <Button size="sm" variant="ghost">
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteBOQ(boq.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Create BOQ Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New BOQ</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Project Selection */}
            <div className="space-y-2">
              <Label htmlFor="project" className="required">
                Project <span className="text-red-500">*</span>
              </Label>
              <Select value={newBOQ.project_id} onValueChange={(value) =>
                setNewBOQ({ ...newBOQ, project_id: value })
              }>
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* BOQ Title */}
            <div className="space-y-2">
              <Label htmlFor="title" className="required">
                BOQ Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g., Main House Construction - Detailed BOQ"
                value={newBOQ.title}
                onChange={(e) => setNewBOQ({ ...newBOQ, title: e.target.value })}
              />
            </div>

            {/* BOQ Date */}
            <div className="space-y-2">
              <Label htmlFor="date">BOQ Date</Label>
              <Input
                id="date"
                type="date"
                value={newBOQ.boq_date}
                onChange={(e) => setNewBOQ({ ...newBOQ, boq_date: e.target.value })}
              />
            </div>

            {/* Reference Number */}
            <div className="space-y-2">
              <Label htmlFor="ref">Reference Number</Label>
              <Input
                id="ref"
                placeholder="e.g., BOQ-2024-001"
                value={newBOQ.reference_number}
                onChange={(e) => setNewBOQ({ ...newBOQ, reference_number: e.target.value })}
              />
            </div>

            {/* Contingency */}
            <div className="space-y-2">
              <Label htmlFor="contingency">Contingency %</Label>
              <Input
                id="contingency"
                type="number"
                placeholder="10"
                value={newBOQ.contingency_percentage}
                onChange={(e) =>
                  setNewBOQ({ ...newBOQ, contingency_percentage: parseFloat(e.target.value) })
                }
                min="0"
                max="100"
                step="1"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="BOQ overview and notes"
                value={newBOQ.description}
                onChange={(e) => setNewBOQ({ ...newBOQ, description: e.target.value })}
                className="min-h-20"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCreateBOQ} className="gap-2">
              <Plus className="h-4 w-4" />
              Create BOQ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View BOQ Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          {selectedBOQ && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selectedBOQ.boq_title || selectedBOQ.title}
                  <Badge className={getStatusColor(selectedBOQ.status)}>
                    {selectedBOQ.status}
                  </Badge>
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {/* Header Info */}
                <div className="grid grid-cols-2 gap-4 pb-4 border-b">
                  <div>
                    <span className="text-sm text-muted-foreground">Project</span>
                    <p className="font-semibold">{selectedBOQ.project_name}</p>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground">Reference</span>
                    <p className="font-semibold">{selectedBOQ.reference_number || "-"}</p>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground">Version</span>
                    <p className="font-semibold">v{selectedBOQ.version}</p>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground">Date</span>
                    <p className="font-semibold">
                      {new Date(selectedBOQ.boq_date).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {/* Cost Summary */}
                <Card className="bg-muted/50">
                  <CardContent className="pt-4">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span className="font-mono">
                          R {(selectedBOQ.subtotal || 0).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Contingency ({selectedBOQ.contingency_percentage}%):</span>
                        <span className="font-mono">
                          R {(selectedBOQ.contingency_amount || 0).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="border-t pt-2 flex justify-between font-semibold text-lg">
                        <span>Total:</span>
                        <span className="font-mono text-green-600">
                          R {(selectedBOQ.total_with_contingency || 0).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Line Items */}
                <div>
                  <h4 className="font-semibold mb-2 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Line Items ({selectedBOQ.line_item_count || 0})
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Click Edit BOQ to manage line items
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                  Close
                </Button>
                {selectedBOQ.status === "draft" && (
                  <Button className="gap-2">
                    <Edit2 className="h-4 w-4" />
                    Edit BOQ
                  </Button>
                )}
                <Button variant="outline" className="gap-2">
                  <Download className="h-4 w-4" />
                  Export PDF
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
