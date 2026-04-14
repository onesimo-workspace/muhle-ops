import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Auth from "@/pages/Auth";
import PendingApproval from "@/pages/PendingApproval";
import Dashboard from "@/pages/Dashboard";
import Projects from "@/pages/Projects";
import ProjectForm from "@/pages/ProjectForm";
import Tasks from "@/pages/Tasks";
import ProjectDetail from "@/pages/ProjectDetail";
import TimeTracking from "@/pages/TimeTracking";
import WorkforceDashboard from "@/pages/WorkforceDashboard";
import EmployeeHistory from "@/pages/EmployeeHistory";
import Inventory from "@/pages/Inventory";
import Procurement from "@/pages/Procurement";
import Equipment from "@/pages/Equipment";
import Financials from "@/pages/Financials";
import Clients from "@/pages/Clients";
import Documents from "@/pages/Documents";
import AdminRoles from "@/pages/AdminRoles";
import ClientInquiries from "@/pages/ClientInquiries";
import AdminInquiries from "@/pages/AdminInquiries";
import SiteSurveys from "@/pages/SiteSurveys";
import BOQManager from "@/pages/BOQManager";
import NotFound from "@/pages/NotFound";
import { ReactNode } from "react";
import { queryClient } from "@/lib/query-client-config";
import { useApprovalStatus } from "@/hooks/useQuery";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { approved, isLoading: approvalLoading } = useApprovalStatus(user?.id);

  if (loading || approvalLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!approved) return <Navigate to="/pending-approval" replace />;
  return <AppLayout>{children}</AppLayout>;
}

function AuthRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <Auth />;
}

function PendingRoute() {
  const { user, loading } = useAuth();
  const { approved, isLoading: approvalLoading } = useApprovalStatus(user?.id);

  if (loading || approvalLoading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (approved === true) return <Navigate to="/" replace />;
  return <PendingApproval />;
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/auth" element={<AuthRoute />} />
              <Route path="/pending-approval" element={<PendingRoute />} />
              <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
              <Route path="/projects/new" element={<ProtectedRoute><ProjectForm /></ProtectedRoute>} />
              <Route path="/projects/:id" element={<ProtectedRoute><ProjectDetail /></ProtectedRoute>} />
              <Route path="/projects/:id/edit" element={<ProtectedRoute><ProjectForm /></ProtectedRoute>} />
              <Route path="/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
              <Route path="/time-tracking" element={<ProtectedRoute><TimeTracking /></ProtectedRoute>} />
              <Route path="/workforce" element={<ProtectedRoute><WorkforceDashboard /></ProtectedRoute>} />
              <Route path="/workforce/employee/:id" element={<ProtectedRoute><EmployeeHistory /></ProtectedRoute>} />
              <Route path="/inventory" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
              <Route path="/procurement" element={<ProtectedRoute><Procurement /></ProtectedRoute>} />
              <Route path="/equipment" element={<ProtectedRoute><Equipment /></ProtectedRoute>} />
              <Route path="/financials" element={<ProtectedRoute><Financials /></ProtectedRoute>} />
              <Route path="/clients" element={<ProtectedRoute><Clients /></ProtectedRoute>} />
              <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />
              <Route path="/surveys" element={<ProtectedRoute><SiteSurveys /></ProtectedRoute>} />
              <Route path="/boq" element={<ProtectedRoute><BOQManager /></ProtectedRoute>} />
              <Route path="/inquiries" element={<ProtectedRoute><ClientInquiries /></ProtectedRoute>} />
              <Route path="/admin/inquiries" element={<ProtectedRoute><AdminInquiries /></ProtectedRoute>} />
              <Route path="/admin/roles" element={<ProtectedRoute><AdminRoles /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
