import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Send, AlertCircle, CheckCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * UC01: Client Inquiry Portal
 * Allows clients to submit project inquiries
 * Route: /inquiries
 */

interface InquiryForm {
  project_name: string;
  scope: string;
  location: string;
  description: string;
  budget_range_min: string;
  budget_range_max: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
}

export default function ClientInquiries() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<InquiryForm>({
    project_name: "",
    scope: "",
    location: "",
    description: "",
    budget_range_min: "",
    budget_range_max: "",
    contact_person: "",
    contact_email: user?.email || "",
    contact_phone: "",
  });
  const [errors, setErrors] = useState<Partial<InquiryForm>>({});

  const validateForm = (): boolean => {
    const newErrors: Partial<InquiryForm> = {};

    if (!form.project_name.trim()) {
      newErrors.project_name = "Project name is required";
    }
    if (!form.scope.trim()) {
      newErrors.scope = "Scope of work is required";
    }
    if (!form.location.trim()) {
      newErrors.location = "Project location is required";
    }
    if (!form.contact_email.trim()) {
      newErrors.contact_email = "Email is required";
    }
    if (form.budget_range_min && form.budget_range_max) {
      const min = parseFloat(form.budget_range_min);
      const max = parseFloat(form.budget_range_max);
      if (min > max) {
        newErrors.budget_range_min = "Minimum budget must be less than maximum";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields correctly",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // First, ensure submitted_by is set
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Insert inquiry into database
      const { error: insertError } = await supabase
        .from("inquiries")
        .insert([
          {
            submitted_by: user.id,
            project_name: form.project_name,
            scope: form.scope,
            location: form.location,
            description: form.description || null,
            budget_range_min: form.budget_range_min ? parseFloat(form.budget_range_min) : null,
            budget_range_max: form.budget_range_max ? parseFloat(form.budget_range_max) : null,
            contact_person: form.contact_person || null,
            contact_email: form.contact_email,
            contact_phone: form.contact_phone || null,
            status: "submitted",
          },
        ]);

      if (insertError) {
        throw insertError;
      }

      // Success!
      setSubmitted(true);
      toast({
        title: "Inquiry Submitted",
        description: "Your project inquiry has been received. Our team will review it shortly.",
      });

      // Reset form
      setTimeout(() => {
        setForm({
          project_name: "",
          scope: "",
          location: "",
          description: "",
          budget_range_min: "",
          budget_range_max: "",
          contact_person: "",
          contact_email: user?.email || "",
          contact_phone: "",
        });
        setSubmitted(false);
      }, 2000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to submit inquiry";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Submit Project Inquiry"
          description="Sign in to submit a project inquiry"
        />
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Please sign in to submit an inquiry.{" "}
            <Button variant="link" onClick={() => navigate("/auth")}>
              Go to login
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Inquiry Submitted"
          description="Thank you for your submission"
        />
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4 text-center md:text-left">
              <CheckCircle className="h-12 w-12 text-green-600 shrink-0" />
              <div>
                <h3 className="font-semibold text-green-900">Success!</h3>
                <p className="text-sm text-green-800">
                  Your inquiry has been received and will be reviewed by our team within 24-48 hours.
                  We'll contact you at {form.contact_email} with next steps.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <div className="flex gap-2">
          <Button onClick={() => navigate("/")} variant="outline">
            Go to Dashboard
          </Button>
          <Button onClick={() => setSubmitted(false)}>Submit Another Inquiry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Submit Project Inquiry"
        description="Tell us about your project. We'll review your inquiry and get back to you within 24-48 hours."
      />

      <Card>
        <CardHeader>
          <CardTitle>Project Details</CardTitle>
          <CardDescription>Basic information about your project</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: Project Name */}
            <div className="space-y-2">
              <Label htmlFor="project_name" className="required">
                Project Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="project_name"
                placeholder="e.g., Office Building Renovation"
                value={form.project_name}
                onChange={(e) => {
                  setForm({ ...form, project_name: e.target.value });
                  if (errors.project_name) setErrors({ ...errors, project_name: undefined });
                }}
                className={errors.project_name ? "border-red-500" : ""}
              />
              {errors.project_name && (
                <p className="text-sm text-red-500">{errors.project_name}</p>
              )}
            </div>

            {/* Row 2: Scope */}
            <div className="space-y-2">
              <Label htmlFor="scope" className="required">
                Scope of Work <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="scope"
                placeholder="Describe the work needed (e.g., renovation, construction, repairs, etc.)"
                value={form.scope}
                onChange={(e) => {
                  setForm({ ...form, scope: e.target.value });
                  if (errors.scope) setErrors({ ...errors, scope: undefined });
                }}
                className={`min-h-24 ${errors.scope ? "border-red-500" : ""}`}
              />
              {errors.scope && <p className="text-sm text-red-500">{errors.scope}</p>}
            </div>

            {/* Row 3: Location */}
            <div className="space-y-2">
              <Label htmlFor="location" className="required">
                Project Location <span className="text-red-500">*</span>
              </Label>
              <Input
                id="location"
                placeholder="e.g., Durban, KZN"
                value={form.location}
                onChange={(e) => {
                  setForm({ ...form, location: e.target.value });
                  if (errors.location) setErrors({ ...errors, location: undefined });
                }}
                className={errors.location ? "border-red-500" : ""}
              />
              {errors.location && (
                <p className="text-sm text-red-500">{errors.location}</p>
              )}
            </div>

            {/* Row 4: Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Additional Details</Label>
              <Textarea
                id="description"
                placeholder="Any additional information about your project"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="min-h-20"
              />
            </div>

            {/* Row 5: Budget */}
            <div className="space-y-2">
              <Label>Budget Range (Optional)</Label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="budget_min" className="text-xs text-muted-foreground">
                    Minimum
                  </Label>
                  <Input
                    id="budget_min"
                    type="number"
                    placeholder="0"
                    value={form.budget_range_min}
                    onChange={(e) => setForm({ ...form, budget_range_min: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="budget_max" className="text-xs text-muted-foreground">
                    Maximum
                  </Label>
                  <Input
                    id="budget_max"
                    type="number"
                    placeholder="0"
                    value={form.budget_range_max}
                    onChange={(e) => setForm({ ...form, budget_range_max: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>
              {errors.budget_range_min && (
                <p className="text-sm text-red-500">{errors.budget_range_min}</p>
              )}
            </div>

            {/* Divider */}
            <hr className="my-6" />

            {/* Row 6: Contact Information */}
            <div>
              <h3 className="font-semibold mb-4">Contact Information</h3>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="contact_person">Contact Person (Optional)</Label>
                  <Input
                    id="contact_person"
                    placeholder="Your name"
                    value={form.contact_person}
                    onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact_email" className="required">
                    Email <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="contact_email"
                    type="email"
                    placeholder="your.email@company.com"
                    value={form.contact_email}
                    onChange={(e) => {
                      setForm({ ...form, contact_email: e.target.value });
                      if (errors.contact_email) setErrors({ ...errors, contact_email: undefined });
                    }}
                    className={errors.contact_email ? "border-red-500" : ""}
                  />
                  {errors.contact_email && (
                    <p className="text-sm text-red-500">{errors.contact_email}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact_phone">Phone Number (Optional)</Label>
                  <Input
                    id="contact_phone"
                    type="tel"
                    placeholder="+27 123 456 7890"
                    value={form.contact_phone}
                    onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/")}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading} className="gap-2">
                <Send className="h-4 w-4" />
                {loading ? "Submitting..." : "Submit Inquiry"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Information Panel */}
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-base">What Happens Next?</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2">
          <p>
            ✓ Our team will review your inquiry within 24-48 hours
          </p>
          <p>
            ✓ We'll send a detailed proposal and quotation to your email
          </p>
          <p>
            ✓ You can track the status of your inquiry in your dashboard
          </p>
          <p>
            ✓ Once approved, your project will be created in our system
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
