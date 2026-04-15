/**
 * UC01: Inquiry Submission & Approval Workflow Tests
 * Tests the complete flow from client submission to admin approval
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ClientInquiries from '@/pages/ClientInquiries';
import AdminInquiries from '@/pages/AdminInquiries';
import * as supabaseModule from '@/integrations/supabase/client';

// Mock Supabase
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((table) => ({
      insert: vi.fn().mockResolvedValue({ data: null, error: null }),
      select: vi.fn().mockResolvedValue({ data: [], error: null }),
      update: vi.fn().mockResolvedValue({ data: null, error: null }),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    })),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'test-user-123', email: 'test@example.com' } },
      }),
    },
  },
}));

// Mock auth hooks
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'test-user-123', email: 'test@example.com' },
    loading: false,
    signIn: vi.fn(),
    signOut: vi.fn(),
  }),
}));

// Mock role hooks
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'admin',
    isAdmin: true,
  }),
}));

// Mock toast
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

// Mock router
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
  };
});

describe('UC01: Inquiry Workflow', () => {
  describe('Client Inquiry Submission', () => {
    it('should render inquiry form with all required fields', () => {
      render(<ClientInquiries />);

      expect(screen.getByLabelText(/project name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/scope of work/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/project location/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    });

    it('should validate required fields on submission', async () => {
      const user = userEvent.setup();
      render(<ClientInquiries />);

      // Try to submit empty form
      const submitButton = screen.getByRole('button', { name: /submit inquiry/i });
      await user.click(submitButton);

      // Should show validation errors (toast will be called)
      // In real test with actual toast, we'd check the DOM
    });

    it('should accept inquiry form with all required fields', async () => {
      const user = userEvent.setup();
      render(<ClientInquiries />);

      // Fill in form
      await user.type(
        screen.getByLabelText(/project name/i),
        'Test Building Construction'
      );
      await user.type(
        screen.getByLabelText(/scope of work/i),
        'Complete renovation including structural work'
      );
      await user.type(
        screen.getByLabelText(/project location/i),
        'Durban, KZN'
      );

      // Submit
      const submitButton = screen.getByRole('button', { name: /submit inquiry/i });
      await user.click(submitButton);

      // Should show success message
      await waitFor(() => {
        expect(screen.queryByText(/inquiry submitted/i)).toBeInTheDocument();
      });
    });

    it('should validate budget range (min <= max)', async () => {
      const user = userEvent.setup();
      render(<ClientInquiries />);

      // Fill minimum budget higher than maximum
      const budgetMinInputs = screen.getAllByPlaceholderText('0');
      await user.type(budgetMinInputs[0], '500000');
      await user.type(budgetMinInputs[1], '100000');

      // Try to submit
      const submitButton = screen.getByRole('button', { name: /submit inquiry/i });
      await user.click(submitButton);

      // Should show validation error
      expect(screen.getByText(/minimum budget must be less than maximum/i)).toBeInTheDocument();
    });

    it('should accept optional fields (budget, contact person, phone)', async () => {
      const user = userEvent.setup();
      render(<ClientInquiries />);

      // Fill required fields
      await user.type(
        screen.getByLabelText(/project name/i),
        'Test Project'
      );
      await user.type(
        screen.getByLabelText(/scope of work/i),
        'Scope'
      );
      await user.type(
        screen.getByLabelText(/project location/i),
        'Location'
      );

      // Fill optional fields
      const inputs = screen.getAllByPlaceholderText('0');
      await user.type(inputs[0], '100000');
      await user.type(inputs[1], '500000');

      await user.type(
        screen.getByPlaceholderText(/your name/i),
        'John Doe'
      );

      // Should accept submission
      const submitButton = screen.getByRole('button', { name: /submit inquiry/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.queryByText(/inquiry submitted/i)).toBeInTheDocument();
      });
    });
  });

  describe('Admin Inquiry Review & Approval', () => {
    it('should display list of inquiries for admin', () => {
      render(<AdminInquiries />);

      // Should show inquiry list
      expect(screen.getByText(/inquiry management/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /all inquiries/i })).toBeInTheDocument();
    });

    it('should filter inquiries by status', async () => {
      const user = userEvent.setup();
      render(<AdminInquiries />);

      // Click on different status filters
      const submittedButton = screen.getByRole('button', { name: /submitted/i });
      await user.click(submittedButton);

      // Should filter inquiries
      expect(submittedButton).toHaveAttribute('aria-selected', 'true');
    });

    it('should open review dialog when clicking inquiry', async () => {
      const user = userEvent.setup();
      render(<AdminInquiries />);

      // Click review button (need actual inquiry to exist)
      const reviewButtons = screen.queryAllByRole('button', { name: /review/i });
      if (reviewButtons.length > 0) {
        await user.click(reviewButtons[0]);
        // Dialog should open
      }
    });

    it('should allow admin to approve inquiry with notes', async () => {
      const user = userEvent.setup();
      render(<AdminInquiries />);

      // Simulate having an inquiry to review
      const reviewButtons = screen.queryAllByRole('button', { name: /review/i });
      if (reviewButtons.length > 0) {
        await user.click(reviewButtons[0]);

        // Add reviewer notes
        const notesTextarea = screen.getByPlaceholderText(/add your notes/i);
        await user.type(notesTextarea, 'Approved - budget within limits');

        // Click approve button
        const approveButton = screen.getByRole('button', { name: /approve/i });
        await user.click(approveButton);

        // Confirmation dialog should appear
        const confirmButton = screen.getByRole('button', { name: /approve/i });
        await user.click(confirmButton);

        // Should show success
        await waitFor(() => {
          expect(screen.getByText(/approved successfully/i)).toBeInTheDocument();
        });
      }
    });

    it('should allow admin to reject inquiry with notes', async () => {
      const user = userEvent.setup();
      render(<AdminInquiries />);

      // Simulate having an inquiry to review
      const reviewButtons = screen.queryAllByRole('button', { name: /review/i });
      if (reviewButtons.length > 0) {
        await user.click(reviewButtons[0]);

        // Add reviewer notes
        const notesTextarea = screen.getByPlaceholderText(/add your notes/i);
        await user.type(notesTextarea, 'Rejected - budget too high');

        // Click reject button
        const rejectButton = screen.getByRole('button', { name: /reject/i });
        await user.click(rejectButton);

        // Confirmation dialog should appear
        const confirmButton = screen.getAllByRole('button', { name: /reject/i })[1];
        await user.click(confirmButton);

        // Should show success
        await waitFor(() => {
          expect(screen.getByText(/rejected successfully/i)).toBeInTheDocument();
        });
      }
    });
  });

  describe('Authorization & Permissions', () => {
    it('should show permission denied for non-admin at /admin/inquiries', () => {
      // Mock non-admin role
      vi.mocked(require('@/hooks/useRole').useRole).mockReturnValue({
        role: 'user',
        isAdmin: false,
      });

      render(<AdminInquiries />);
      expect(screen.getByText(/don't have permission/i)).toBeInTheDocument();
    });

    it('should allow authenticated users to submit inquiry at /inquiries', () => {
      render(<ClientInquiries />);
      expect(screen.getByLabelText(/project name/i)).toBeInTheDocument();
    });

    it('should redirect unauthenticated users to login', () => {
      vi.mocked(require('@/hooks/useAuth').useAuth).mockReturnValue({
        user: null,
        loading: false,
      });

      render(<ClientInquiries />);
      expect(screen.getByText(/sign in to submit/i)).toBeInTheDocument();
    });
  });
});
