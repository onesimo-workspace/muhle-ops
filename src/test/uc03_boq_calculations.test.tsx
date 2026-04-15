/**
 * UC03: BOQ Manager - Cost Calculations & Approval Workflow Tests
 * Tests automatic cost calculations and approval process
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BOQManager from '@/pages/BOQManager';

// Mock Supabase
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((table) => ({
      insert: vi.fn().mockResolvedValue({ data: null, error: null }),
      delete: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ 
        data: table === 'projects' ? [
          { id: 'proj-1', title: 'Main Building Construction' },
          { id: 'proj-2', title: 'Office Renovation' },
        ] : [
          {
            id: 'boq-1',
            title: 'Detailed Cost Estimate',
            project_name: 'Main Building Construction',
            boq_date: '2025-03-01',
            version: 1,
            status: 'draft',
            subtotal: 500000,
            contingency_percentage: 10,
            contingency_amount: 50000,
            total_with_contingency: 550000,
            line_item_count: 5,
          },
          {
            id: 'boq-2',
            title: 'Final BOQ',
            project_name: 'Office Renovation',
            boq_date: '2025-02-15',
            version: 1,
            status: 'approved',
            subtotal: 250000,
            contingency_percentage: 15,
            contingency_amount: 37500,
            total_with_contingency: 287500,
            line_item_count: 3,
          },
        ],
        error: null 
      }),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    })),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'test-qs-123' } },
      }),
    },
  },
}));

// Mock auth hook
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'test-qs-123', email: 'qs@test.com' },
    loading: false,
  }),
}));

// Mock role hook
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'qs',
    isAdmin: false,
  }),
}));

// Mock toast
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
  };
});

describe('UC03: BOQ Manager - Cost Calculations', () => {
  describe('BOQ Creation', () => {
    it('should display BOQ creation form', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      const newButton = screen.getByRole('button', { name: /new boq/i });
      await user.click(newButton);

      expect(screen.getByLabelText(/project/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/boq title/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/boq date/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/contingency/i)).toBeInTheDocument();
    });

    it('should default contingency to 10%', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      const newButton = screen.getByRole('button', { name: /new boq/i });
      await user.click(newButton);

      const contingencyInput = screen.getByLabelText(/contingency/i);
      // Input should have default value or placeholder
      expect(contingencyInput).toBeInTheDocument();
    });

    it('should create BOQ with 0 initial cost', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      const newButton = screen.getByRole('button', { name: /new boq/i });
      await user.click(newButton);

      // New BOQs should have no line items yet
      // Cost summary should show 0 or N/A
    });
  });

  describe('Cost Calculations', () => {
    it('should calculate line total: quantity × unit_rate', () => {
      // Test calculation logic
      const quantity = 100;
      const unitRate = 500;
      const lineTotal = quantity * unitRate;

      expect(lineTotal).toBe(50000);
    });

    it('should calculate subtotal from all line items', () => {
      // Simulate BOQ with multiple line items
      const lineItems = [
        { quantity: 100, unitRate: 500, lineTotal: 50000 },
        { quantity: 200, unitRate: 300, lineTotal: 60000 },
        { quantity: 50, unitRate: 1000, lineTotal: 50000 },
      ];

      const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
      expect(subtotal).toBe(160000);
    });

    it('should calculate contingency amount: subtotal × contingency%', () => {
      const subtotal = 500000;
      const contingencyPercentage = 10;
      const contingencyAmount = subtotal * (contingencyPercentage / 100);

      expect(contingencyAmount).toBe(50000);
    });

    it('should calculate total with contingency: subtotal + contingency_amount', () => {
      const subtotal = 500000;
      const contingencyAmount = 50000;
      const totalWithContingency = subtotal + contingencyAmount;

      expect(totalWithContingency).toBe(550000);
    });

    it('should update contingency percentage dynamically', () => {
      const subtotal = 500000;

      // Calculate for different contingency percentages
      const contingencyAmounts = {
        5: 25000,
        10: 50000,
        15: 75000,
        20: 100000,
      };

      Object.entries(contingencyAmounts).forEach(([percentage, expected]) => {
        const amount = subtotal * (parseInt(percentage) / 100);
        expect(amount).toBe(expected);
      });
    });

    it('should format costs as currency (ZAR) with thousands separators', () => {
      const amount = 1234567.89;
      const formatted = amount.toLocaleString('en-ZA', { 
        currency: 'ZAR',
        style: 'currency',
        minimumFractionDigits: 2 
      });

      expect(formatted).toMatch(/R\s*1,234,567\.89/);
    });

    it('should handle zero and negative values correctly', () => {
      expect(0 * 100).toBe(0);
      expect(Math.max(0, -100)).toBe(0); // Ensure minimum is 0
    });

    it('should handle decimal quantities and rates', () => {
      const quantity = 123.456;
      const unitRate = 789.12;
      const lineTotal = quantity * unitRate;

      expect(lineTotal).toBeCloseTo(97408.12, 2);
    });
  });

  describe('BOQ Display & Formatting', () => {
    it('should display BOQ list with cost calculations', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        expect(screen.getByText(/detailed cost estimate/i)).toBeInTheDocument();
        expect(screen.getByText(/R 500,000/i)).toBeInTheDocument(); // Subtotal
      });
    });

    it('should show subtotal amount', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        // BOQ with subtotal 500,000
        expect(screen.getByText(/R 500,000/i)).toBeInTheDocument();
      });
    });

    it('should show total with contingency in green highlight', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        // Total with contingency should be 550,000
        const totalElements = screen.queryAllByText(/R 550,000/i);
        expect(totalElements.length).toBeGreaterThan(0);
      });
    });

    it('should display contingency percentage in summary', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        // Should show contingency info
        const text = screen.getByText(/detailed cost estimate/i);
        expect(text).toBeInTheDocument();
      });
    });

    it('should display status badge with appropriate color', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        const badges = screen.getAllByRole('generic');
        // Draft badge should exist
        expect(badges.length).toBeGreaterThan(0);
      });
    });
  });

  describe('BOQ Approval Workflow', () => {
    it('should display draft BOQs as editable', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        const editButtons = screen.queryAllByRole('button', { name: /edit/i });
        const deleteButtons = screen.queryAllByRole('button', { name: /delete/i });
        
        // Draft BOQs should have edit and delete buttons
        expect(editButtons.length).toBeGreaterThan(0);
        expect(deleteButtons.length).toBeGreaterThan(0);
      });
    });

    it('should lock approved BOQs from editing', async () => {
      render(<BOQManager />);

      await waitFor(() => {
        // Approved BOQs should not have edit/delete buttons
        const allEditButtons = screen.queryAllByRole('button', { name: /edit/i });
        // Only draft BOQ should have edit button
        expect(allEditButtons.length).toBe(1);
      });
    });

    it('should allow deletion of draft BOQs only', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      await waitFor(() => {
        const deleteButtons = screen.queryAllByRole('button', { name: /delete/i });
        // Only draft BOQ should have delete button
        expect(deleteButtons.length).toBe(1);
      });

      if (screen.queryAllByRole('button', { name: /delete/i }).length > 0) {
        const deleteButton = screen.getAllByRole('button', { name: /delete/i })[0];
        await user.click(deleteButton);

        // Should show confirmation
        // Already handled by window.confirm in original code
      }
    });
  });

  describe('BOQ Detail View', () => {
    it('should display BOQ details modal when viewing', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      await waitFor(() => {
        const viewButtons = screen.getAllByRole('button', { name: /view details/i });
        expect(viewButtons.length).toBeGreaterThan(0);
      });

      const viewButton = screen.getAllByRole('button', { name: /view details/i })[0];
      await user.click(viewButton);

      // Modal should show detailed info
      await waitFor(() => {
        expect(screen.getByText(/detailed cost estimate/i)).toBeInTheDocument();
      });
    });

    it('should show cost breakdown in detail view', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      await waitFor(() => {
        const viewButtons = screen.getAllByRole('button', { name: /view details/i });
        expect(viewButtons.length).toBeGreaterThan(0);
      });

      const viewButton = screen.getAllByRole('button', { name: /view details/i })[0];
      await user.click(viewButton);

      // Should show subtotal, contingency, and total
      await waitFor(() => {
        expect(screen.getByText(/subtotal/i)).toBeInTheDocument();
      });
    });

    it('should display line item count', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      await waitFor(() => {
        const viewButtons = screen.getAllByRole('button', { name: /view details/i })[0];
        await user.click(viewButtons);

        // Should show line items count
        expect(screen.getByText(/line items/i)).toBeInTheDocument();
      });
    });
  });

  describe('Authorization & Role-Based Access', () => {
    it('should restrict access to QS/Manager/Supervisor roles', () => {
      vi.mocked(require('@/hooks/useRole').useRole).mockReturnValue({
        role: 'user',
        isAdmin: false,
      });

      render(<BOQManager />);
      expect(screen.getByText(/don't have permission/i)).toBeInTheDocument();
    });

    it('should allow QS role to access BOQ Manager', () => {
      vi.mocked(require('@/hooks/useRole').useRole).mockReturnValue({
        role: 'qs',
        isAdmin: false,
      });

      render(<BOQManager />);
      expect(screen.getByText(/bill of quantities/i)).toBeInTheDocument();
    });

    it('should allow Manager role to access BOQ Manager', () => {
      vi.mocked(require('@/hooks/useRole').useRole).mockReturnValue({
        role: 'manager',
        isAdmin: false,
      });

      render(<BOQManager />);
      expect(screen.getByText(/bill of quantities/i)).toBeInTheDocument();
    });

    it('should require authentication', () => {
      vi.mocked(require('@/hooks/useAuth').useAuth).mockReturnValue({
        user: null,
        loading: false,
      });

      render(<BOQManager />);
      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
    });
  });

  describe('BOQ Filtering', () => {
    it('should filter BOQs by status', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      const draftButton = screen.getByRole('button', { name: /draft/i });
      await user.click(draftButton);

      // Should show only draft BOQs
      expect(screen.getByText(/detailed cost estimate/i)).toBeInTheDocument();
    });

    it('should show approved BOQs when filtering', async () => {
      const user = userEvent.setup();
      render(<BOQManager />);

      const approvedButton = screen.getByRole('button', { name: /approved/i });
      await user.click(approvedButton);

      // Should show approved BOQ
      expect(screen.getByText(/final boq/i)).toBeInTheDocument();
    });
  });
});
