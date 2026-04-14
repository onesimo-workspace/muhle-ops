import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DataTable } from "@/components/DataTable";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useRole } from "@/hooks/useRole";
import { useMutationWithToast } from "@/hooks/useQuery";
import {
  CheckCircle,
  XCircle,
  Eye,
  Plus,
  AlertCircle,
  Loader2,
} from "lucide-react";

/**
 * UC01: Inquiry Management Portal (Admin/Manager)
 * Allows admin/managers to review, approve, and reject client inquiries
 * Route: /admin/inquiries
 */

interface Inquiry {
  id: string;
  submitted_by: string;
  project_name: string;
  scope: string;
  location: string;
  description: string | null;
  budget_range_min: number | null;
  budget_range_max: number | null;
  contact_person: string | null;
  contact_email: string;
  contact_phone: string | null;
  status: "submitted" | "reviewed" | "approved" | "rejected" | "converted_to_project";
  reviewed_by: string | null;
  reviewer_notes: string | null;
  converted_project_id: string | null;
  created_at: string;
  updated_at: string;
  client_name?: string;
  reviewer_name?: string;
}

interface ReviewState {
  inquiry: Inquiry | null;
  notes: string;
  action: "approve" | "reject" | null;
  isOpen: boolean;
}

export default function AdminInquiries() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { role } = useRole();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<"all" | "submitted" | "reviewed" | "approved" | "rejected">(
    "submitted"
  );
  const [review, setReview] = useState<ReviewState>({
    inquiry: null,
    notes: "",
    action: null,
    isOpen: false,
  });
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    inquiry: Inquiry | null;
    action: "approve" | "reject" | null;
  }>({ isOpen: false, inquiry: null, action: null });

  const isAuthorized = role && ["admin", "manager"].includes(role);

  const { data: inquiries = [], isLoading: inquiriesLoading } = useQuery({
    queryKey: ["adminInquiries", filter],
    queryFn: async () => {
      let query = supabase.from("inquiries").select("*");

      if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const { data, error } = await query.order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: isAuthorized,
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load inquiries",
        variant: "destructive",
      });
    },
    staleTime: 1000 * 60 * 3,
  });

  const reviewMutation = useMutationWithToast(
    async ({ inquiryId, status, notes }: { inquiryId: string; status: string; notes: string }) => {
      const userResponse = await supabase.auth.getUser();
      const userId = userResponse.data.user?.id;
      const { error } = await supabase
        .from("inquiries")
        .update({
          status,
          reviewer_notes: notes,
          reviewed_by: userId,
        })
        .eq("id", inquiryId);
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Inquiry updated",
      onSuccess: () => queryClient.invalidateQueries(["adminInquiries"]),
    }
  );

  const openReviewDialog = (inquiry: Inquiry) => {
    setReview({
      inquiry,
      notes: inquiry.reviewer_notes || "",
      action: null,
      isOpen: true,
    });
  };

  const closeReviewDialog = () => {
    setReview({ inquiry: null, notes: "", action: null, isOpen: false });
  };

  const handleReviewAction = (action: "approve" | "reject") => {
    setReview({ ...review, action });
    setConfirmDialog({
      isOpen: true,
      inquiry: review.inquiry,
      action,
    });
  };

  const confirmReview = async () => {
    if (!confirmDialog.inquiry || !confirmDialog.action) return;

    const status = confirmDialog.action === "approve" ? "approved" : "rejected";

    await reviewMutation.mutateAsync({
      inquiryId: confirmDialog.inquiry.id,
      status,
      notes: review.notes,
    });

    closeReviewDialog();
    setConfirmDialog({ isOpen: false, inquiry: null, action: null });
  };

  const getStatusColor = (
    status: "submitted" | "reviewed" | "approved" | "rejected" | "converted_to_project"
  ) => {
    switch (status) {
      case "submitted":
        return "bg-yellow-100 text-yellow-800";
      case "reviewed":
        return "bg-blue-100 text-blue-800";
      case "approved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      case "converted_to_project":
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Inquiry Management"
          description="You don't have permission to access this page"
        />
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-600" />
              <p className="text-red-900">
                Only administrators and managers can review inquiries.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inquiry Management"
        description="Review and manage client project inquiries"
      />

      {/* Filter Tabs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filter by Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            {(["all", "submitted", "reviewed", "approved", "rejected"] as const).map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                onClick={() => setFilter(f)}
                className="capitalize"
              >
                {f === "all" ? "All Inquiries" : f}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Inquiries List */}
      {inquiriesLoading ? (
        <Card>
          <CardContent className="pt-6 flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      ) : inquiries.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground py-12">
            <p>No inquiries found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {inquiries.map((inquiry) => (
            <Card key={inquiry.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg">{inquiry.project_name}</h3>
                      <Badge className={getStatusColor(inquiry.status)}>
                        {inquiry.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{inquiry.scope}</p>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-semibold">Location:</span> {inquiry.location}
                      </div>
                      <div>
                        <span className="font-semibold">Contact:</span> {inquiry.contact_email}
                      </div>
                      {inquiry.budget_range_min && inquiry.budget_range_max && (
                        <div>
                          <span className="font-semibold">Budget:</span> R{" "}
                          {inquiry.budget_range_min.toLocaleString()} - R{" "}
                          {inquiry.budget_range_max.toLocaleString()}
                        </div>
                      )}
                      <div>
                        <span className="font-semibold">Submitted:</span>{" "}
                        {new Date(inquiry.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <Button
                    onClick={() => openReviewDialog(inquiry)}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <Eye className="h-4 w-4" />
                    Review
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Review Dialog */}
      <Dialog open={review.isOpen} onOpenChange={closeReviewDialog}>
        <DialogContent className="max-w-lg">
          {review.inquiry && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">{review.inquiry.project_name}</DialogTitle>
              </DialogHeader>

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {/* Project Details */}
                <div className="space-y-2 pb-4 border-b">
                  <div>
                    <span className="font-semibold">Scope:</span>
                    <p className="text-sm mt-1">{review.inquiry.scope}</p>
                  </div>
                  <div>
                    <span className="font-semibold">Location:</span>
                    <p className="text-sm">{review.inquiry.location}</p>
                  </div>
                  {review.inquiry.description && (
                    <div>
                      <span className="font-semibold">Description:</span>
                      <p className="text-sm mt-1">{review.inquiry.description}</p>
                    </div>
                  )}
                  {review.inquiry.budget_range_min && review.inquiry.budget_range_max && (
                    <div>
                      <span className="font-semibold">Budget Range:</span>
                      <p className="text-sm">
                        R {review.inquiry.budget_range_min.toLocaleString()} - R{" "}
                        {review.inquiry.budget_range_max.toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>

                {/* Contact Information */}
                <div className="space-y-2 pb-4 border-b">
                  <h4 className="font-semibold">Contact Information</h4>
                  {review.inquiry.contact_person && (
                    <p className="text-sm">
                      <span className="font-medium">Person:</span> {review.inquiry.contact_person}
                    </p>
                  )}
                  <p className="text-sm">
                    <span className="font-medium">Email:</span> {review.inquiry.contact_email}
                  </p>
                  {review.inquiry.contact_phone && (
                    <p className="text-sm">
                      <span className="font-medium">Phone:</span> {review.inquiry.contact_phone}
                    </p>
                  )}
                </div>

                {/* Reviewer Notes */}
                <div className="space-y-2">
                  <Label htmlFor="reviewer_notes">Reviewer Notes</Label>
                  <Textarea
                    id="reviewer_notes"
                    placeholder="Add your notes for approval/rejection reason..."
                    value={review.notes}
                    onChange={(e) => setReview({ ...review, notes: e.target.value })}
                    className="min-h-20"
                  />
                </div>
              </div>

              <DialogFooter className="gap-2 flex flex-col-reverse sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeReviewDialog}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleReviewAction("reject")}
                  className="gap-2"
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </Button>
                <Button
                  onClick={() => handleReviewAction("approve")}
                  className="gap-2 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="h-4 w-4" />
                  Approve
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmDialog.isOpen} onOpenChange={(open) => {
        if (!open) {
          setConfirmDialog({ isOpen: false, inquiry: null, action: null });
        }
      }}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {confirmDialog.action === "approve" ? "Approve Inquiry?" : "Reject Inquiry?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirmDialog.action === "approve"
              ? "This inquiry will be approved and the client will be notified. A new project will be created."
              : "This inquiry will be rejected and the client will be notified with your notes."}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmReview}
              className={confirmDialog.action === "approve" ? "bg-green-600" : "bg-red-600"}
            >
              {confirmDialog.action === "approve" ? "Approve" : "Reject"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
