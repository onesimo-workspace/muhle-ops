/**
 * Enterprise-Grade Test Utilities
 * Provides reusable testing patterns with mocking, setup, and verification
 */

import React, { ReactElement } from "react";
import { render, RenderOptions } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { vi } from "vitest";

// Mock Auth Context Provider
const MockAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

// Enhanced render function with providers
const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">
) => {
  return render(ui, {
    wrapper: ({ children }) => (
      <BrowserRouter>
        <MockAuthProvider>{children}</MockAuthProvider>
      </BrowserRouter>
    ),
    ...options,
  });
};

export * from "@testing-library/react";
export { customRender as render };

/**
 * Mock Supabase client for consistent testing
 */
export const createMockSupabaseClient = () => ({
  from: vi.fn((table: string) => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockResolvedValue({ data: null, error: null }),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
  })),
  auth: {
    getUser: vi.fn().mockResolvedValue({
      data: { user: { id: "test-user-123", email: "test@example.com" } },
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    onAuthStateChange: vi.fn(),
  },
  storage: {
    from: vi.fn((bucket: string) => ({
      upload: vi.fn().mockResolvedValue({ data: null, error: null }),
      download: vi.fn().mockResolvedValue({ data: new Blob(), error: null }),
      remove: vi.fn().mockResolvedValue({ data: null, error: null }),
      getPublicUrl: vi.fn().mockReturnValue({
        data: { publicUrl: "https://example.com/file" },
      }),
      createSignedUrl: vi
        .fn()
        .mockResolvedValue({ data: { signedUrl: "https://signed.url" } }),
    })),
  },
});

/**
 * Mock Auth Hook
 */
export const createMockAuthHook = (overrides = {}) => ({
  user: { id: "test-user-123", email: "test@example.com" },
  session: { access_token: "test-token" },
  isLoading: false,
  isAuthenticated: true,
  isApproved: true,
  signOut: vi.fn(),
  ...overrides,
});

/**
 * Mock Role Hook
 */
export const createMockRoleHook = (roles = ["user"]) => ({
  roles,
  hasRole: (role: string) => roles.includes(role),
  isAdmin: roles.includes("admin"),
  isManager: roles.includes("manager") || roles.includes("admin"),
  isSupervisor:
    roles.includes("supervisor") ||
    roles.includes("manager") ||
    roles.includes("admin"),
});

/**
 * Wait for async operations with custom timeout
 */
export const waitForAsync = (ms: number = 100) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Assert common error scenarios
 */
export const expectErrorHandling = (
  expectedMessage: string,
  callback: () => void
) => {
  expect(callback).toThrow(expectedMessage);
};

/**
 * Create test data factories
 */
export const testDataFactories = {
  createProject: (overrides = {}) => ({
    id: "proj-123",
    project_name: "Test Project",
    client_id: "client-123",
    project_manager_id: "user-456",
    status: "active",
    start_date: new Date().toISOString(),
    end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    budget: 1000000,
    description: "Test project description",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  }),

  createInquiry: (overrides = {}) => ({
    id: "inq-123",
    project_name: "New Construction",
    scope: "Full building construction",
    location: "Durban, KZN",
    budget_min: 500000,
    budget_max: 2000000,
    contact_email: "client@example.com",
    phone: "+27123456789",
    status: "submitted",
    created_by: "user-123",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  }),

  createSurvey: (overrides = {}) => ({
    id: "surv-123",
    project_id: "proj-123",
    title: "Site Inspection",
    site_latitude: -29.8587,
    site_longitude: 31.0277,
    address: "123 Main St, Durban",
    soil_type: "clay",
    status: "draft",
    creator_id: "user-456",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  }),

  createBOQ: (overrides = {}) => ({
    id: "boq-123",
    project_id: "proj-123",
    title: "Building BOQ",
    reference: "BOQ-2026-001",
    status: "draft",
    contingency_percentage: 10,
    subtotal: 500000,
    contingency_amount: 50000,
    total_amount: 550000,
    created_by: "user-123",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  }),

  createInvoice: (overrides = {}) => ({
    id: "inv-123",
    client_id: "client-123",
    project_id: "proj-123",
    amount: 150000,
    vat_amount: 22500,
    total_amount: 172500,
    status: "pending",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  }),
};

/**
 * Common test assertions
 */
export const expectCommonErrorMessages = {
  notFound: expect.stringContaining("not found"),
  unauthorized: expect.stringContaining("not authorized"),
  serverError: expect.stringContaining("Server error"),
  validationError: expect.stringContaining("validation"),
};
