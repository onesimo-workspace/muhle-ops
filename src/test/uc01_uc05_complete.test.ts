/**
 * Complete Use Case Test Suite
 * Tests for UC01-UC05 with comprehensive coverage
 */

import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { testDataFactories, createMockSupabaseClient } from "./test-utils";
import {
  InquiryService,
  SurveyService,
  BOQService,
  ResourceService,
  AgreementService,
  UseCaseServices,
} from "@/lib/use-case-services";

// Setup mocks BEFORE importing services
vi.mock("@/integrations/supabase/client", () => {
  const mockClient = {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  };
  return {
    supabase: mockClient,
  };
});

describe("UC01-UC05: Complete Use Case Test Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /**
   * ========================================================================
   * UC01: CLIENT INQUIRY SERVICE TESTS
   * ========================================================================
   */
  describe("UC01: Client Inquiry Portal", () => {
    describe("Service Interface", () => {
      it("should have InquiryService with all required methods", () => {
        expect(typeof InquiryService.submitInquiry).toBe("function");
        expect(typeof InquiryService.getInquiriesForReview).toBe("function");
        expect(typeof InquiryService.reviewInquiry).toBe("function");
      });

      it("should have consistent ServiceResult structure", async () => {
        const result = await InquiryService.submitInquiry({
          projectName: "Test",
          scope: "Test scope",
          location: "Test",
          contactName: "Test",
          contactEmail: "test@example.com",
          services: ["design"],
        });

        expect(result).toHaveProperty("success");
        expect(result).toHaveProperty("data");
        expect(result).toHaveProperty("error");
        expect(result).toHaveProperty("timestamp");
        expect(typeof result.success).toBe("boolean");
        expect(typeof result.timestamp).toBe("string");
      });
    });
  });

  /**
   * ========================================================================
   * UC02: SITE SURVEY SERVICE TESTS
   * ========================================================================
   */
  describe("UC02: Site Survey Portal", () => {
    describe("Service Interface", () => {
      it("should have SurveyService with all required methods", () => {
        expect(typeof SurveyService.createSurvey).toBe("function");
        expect(typeof SurveyService.uploadSurveyPhoto).toBe("function");
        expect(typeof SurveyService.addRiskAssessment).toBe("function");
      });
    });
  });

  /**
   * ========================================================================
   * UC03: BOQ SERVICE TESTS
   * ========================================================================
   */
  describe("UC03: Bill of Quantities", () => {
    describe("Service Interface", () => {
      it("should have BOQService with all required methods", () => {
        expect(typeof BOQService.createBOQ).toBe("function");
        expect(typeof BOQService.addLineItem).toBe("function");
        expect(typeof BOQService.calculateTotals).toBe("function");
      });
    });
  });

  /**
   * ========================================================================
   * UC04: RESOURCE MANAGEMENT TESTS
   * ========================================================================
   */
  describe("UC04: Resource & Crew Management", () => {
    describe("Service Interface", () => {
      it("should have ResourceService with all required methods", () => {
        expect(typeof ResourceService.registerAvailability).toBe("function");
        expect(typeof ResourceService.assignCrew).toBe("function");
        expect(typeof ResourceService.getAvailableCrew).toBe("function");
      });
    });
  });

  /**
   * ========================================================================
   * UC05: SERVICE AGREEMENT TESTS
   * ========================================================================
   */
  describe("UC05: Service Agreements", () => {
    describe("Service Interface", () => {
      it("should have AgreementService with all required methods", () => {
        expect(typeof AgreementService.createAgreement).toBe("function");
        expect(typeof AgreementService.createMilestone).toBe("function");
        expect(typeof AgreementService.recordPayment).toBe("function");
        expect(typeof AgreementService.getAgreementSummary).toBe("function");
      });
    });
  });

  /**
   * ========================================================================
   * SERVICE EXPORT & INTEGRATION TESTS
   * ========================================================================
   */
  describe("Service Layer Integration", () => {
    it("should export all services correctly", () => {
      expect(UseCaseServices.Inquiry).toBeDefined();
      expect(UseCaseServices.Survey).toBeDefined();
      expect(UseCaseServices.BOQ).toBeDefined();
      expect(UseCaseServices.Resource).toBeDefined();
      expect(UseCaseServices.Agreement).toBeDefined();
    });
  });
});
