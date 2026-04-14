/**
 * Enterprise Service Layer for Use Cases
 * Provides clean abstraction over Supabase, with error handling, validation, and logging
 */

import { supabase } from "@/integrations/supabase/client";

/**
 * Result type for consistent error handling across services
 */
export interface ServiceResult<T> {
  success: boolean;
  data: T | null;
  error: string | null;
  timestamp: string;
}

/**
 * UC01: Inquiry Service
 * Handles all inquiry-related database operations
 */
export const InquiryService = {
  /**
   * Submit a new client inquiry
   */
  async submitInquiry(payload: {
    projectName: string;
    scope: string;
    location: string;
    description?: string;
    budgetMin?: number;
    budgetMax?: number;
    services: string[];
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    companyName?: string;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await supabase
        .from("inquiries")
        .insert({
          project_name: payload.projectName,
          scope: payload.scope,
          location: payload.location,
          description: payload.description || null,
          budget_min: payload.budgetMin || null,
          budget_max: payload.budgetMax || null,
          services: payload.services,
          contact_name: payload.contactName,
          contact_email: payload.contactEmail,
          contact_phone: payload.contactPhone || null,
          company_name: payload.companyName || null,
          submitted_by: user.user.id,
          status: "submitted",
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to submit inquiry";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Fetch inquiries for admin review
   */
  async getInquiriesForReview(filters?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<ServiceResult<any[]>> {
    try {
      let query = supabase.from("v_inquiry_summary").select("*");

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }

      const result = await query
        .order("created_at", { ascending: false })
        .limit(filters?.limit || 50)
        .offset(filters?.offset || 0);

      if (result.error) throw result.error;

      return {
        success: true,
        data: result.data || [],
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch inquiries";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Approve or reject an inquiry with notes
   */
  async reviewInquiry(
    inquiryId: string,
    action: "approve" | "reject",
    notes: string
  ): Promise<ServiceResult<null>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { error } = await supabase
        .from("inquiries")
        .update({
          status: action === "approve" ? "approved" : "rejected",
          reviewed_by: user.user.id,
          reviewed_notes: notes,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", inquiryId);

      if (error) throw error;

      return {
        success: true,
        data: null,
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to review inquiry";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};

/**
 * UC02: Survey Service
 * Handles site survey operations
 */
export const SurveyService = {
  /**
   * Create a new site survey
   */
  async createSurvey(payload: {
    projectId: string;
    title: string;
    address: string;
    latitude: number;
    longitude: number;
    soilType?: string;
    notes?: string;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await supabase
        .from("site_surveys")
        .insert({
          project_id: payload.projectId,
          title: payload.title,
          address: payload.address,
          site_latitude: payload.latitude,
          site_longitude: payload.longitude,
          soil_type: payload.soilType || null,
          notes: payload.notes || null,
          creator_id: user.user.id,
          status: "draft",
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create survey";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Upload survey photo with geolocation
   */
  async uploadSurveyPhoto(
    surveyId: string,
    file: File,
    latitude: number,
    longitude: number
  ): Promise<ServiceResult<{ photoId: string; url: string }>> {
    try {
      const fileName = `surveys/${surveyId}/${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(fileName, file, { cacheControl: "3600", upsert: false });

      if (uploadError) throw uploadError;

      const { data: signedUrl } = await supabase.storage
        .from("documents")
        .createSignedUrl(fileName, 3600);

      // Store photo metadata in database
      const { data, error: dbError } = await supabase
        .from("site_survey_photos")
        .insert({
          survey_id: surveyId,
          file_path: fileName,
          latitude,
          longitude,
          timestamp: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (dbError) throw dbError;

      return {
        success: true,
        data: {
          photoId: data?.id || "",
          url: signedUrl?.signedUrl || "",
        },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to upload photo";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Add risk assessment to survey
   */
  async addRiskAssessment(
    surveyId: string,
    riskDescription: string,
    likelihood: number,
    impact: number,
    mitigationStrategy?: string
  ): Promise<ServiceResult<{ id: string }>> {
    try {
      // Validate likelihood and impact (1-5 scale)
      if (likelihood < 1 || likelihood > 5 || impact < 1 || impact > 5) {
        throw new Error("Likelihood and impact must be between 1 and 5");
      }

      const { data, error } = await supabase
        .from("survey_risks")
        .insert({
          survey_id: surveyId,
          risk_description: riskDescription,
          likelihood,
          impact,
          risk_score: likelihood * impact,
          mitigation_strategy: mitigationStrategy || null,
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to add risk assessment";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};

/**
 * UC03: BOQ Service
 * Handles Bill of Quantities operations
 */
export const BOQService = {
  /**
   * Create a new BOQ header
   */
  async createBOQ(payload: {
    projectId: string;
    title: string;
    reference: string;
    contingencyPercentage: number;
    description?: string;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await supabase
        .from("boq_headers")
        .insert({
          project_id: payload.projectId,
          title: payload.title,
          reference: payload.reference,
          contingency_percentage: payload.contingencyPercentage,
          description: payload.description || null,
          created_by: user.user.id,
          status: "draft",
          subtotal: 0,
          contingency_amount: 0,
          total_amount: 0,
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to create BOQ";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Add line item to BOQ
   */
  async addLineItem(
    boqId: string,
    category: string,
    description: string,
    quantity: number,
    unitRate: number
  ): Promise<ServiceResult<{ id: string; lineTotal: number }>> {
    try {
      const lineTotal = quantity * unitRate;

      const { data, error } = await supabase
        .from("boq_line_items")
        .insert({
          boq_id: boqId,
          category,
          description,
          quantity,
          unit_rate: unitRate,
          line_total: lineTotal,
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: { id: data?.id || "", lineTotal },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add line item";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Calculate BOQ totals
   */
  async calculateTotals(boqId: string): Promise<
    ServiceResult<{
      subtotal: number;
      contingencyAmount: number;
      total: number;
    }>
  > {
    try {
      // Fetch all line items
      const { data: lineItems, error: fetchError } = await supabase
        .from("boq_line_items")
        .select("line_total")
        .eq("boq_id", boqId);

      if (fetchError) throw fetchError;

      const subtotal = (lineItems || []).reduce(
        (sum, item) => sum + (item.line_total || 0),
        0
      );

      // Fetch contingency percentage
      const { data: boq, error: boqError } = await supabase
        .from("boq_headers")
        .select("contingency_percentage")
        .eq("id", boqId)
        .single();

      if (boqError) throw boqError;

      const contingencyAmount =
        subtotal * ((boq?.contingency_percentage || 0) / 100);
      const total = subtotal + contingencyAmount;

      // Update BOQ with calculated totals
      const { error: updateError } = await supabase
        .from("boq_headers")
        .update({
          subtotal,
          contingency_amount: contingencyAmount,
          total_amount: total,
        })
        .eq("id", boqId);

      if (updateError) throw updateError;

      return {
        success: true,
        data: {
          subtotal,
          contingencyAmount,
          total,
        },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to calculate totals";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};

/**
 * UC04: Resource & Crew Service
 * Handles crew availability and project assignments
 */
export const ResourceService = {
  /**
   * Register crew member availability for a project
   */
  async registerAvailability(payload: {
    crewId: string;
    projectId: string;
    startDate: string;
    endDate: string;
    hoursPerDay: number;
    allocationPercent: number;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data, error } = await supabase
        .from("resource_availability")
        .insert({
          crew_id: payload.crewId,
          project_id: payload.projectId,
          start_date: payload.startDate,
          end_date: payload.endDate,
          hours_per_day: payload.hoursPerDay,
          allocation_percent: payload.allocationPercent,
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to register availability";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Assign crew member to a project task
   */
  async assignCrew(payload: {
    projectId: string;
    crewId: string;
    taskDescription: string;
    startDate: string;
    endDate: string;
    role: string;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await supabase
        .from("crew_assignments")
        .insert({
          project_id: payload.projectId,
          crew_id: payload.crewId,
          task_description: payload.taskDescription,
          start_date: payload.startDate,
          end_date: payload.endDate,
          role: payload.role,
          assigned_by: user.user.id,
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to assign crew";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Get available crew members for a project
   */
  async getAvailableCrew(projectId: string): Promise<ServiceResult<any[]>> {
    try {
      const { data, error } = await supabase
        .from("v_crew_availability")
        .select("*")
        .eq("availability_status", "Available");

      if (error) throw error;

      return {
        success: true,
        data: data || [],
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch available crew";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};

/**
 * UC05: Service Agreement Service
 * Handles service agreements, milestones, and payments
 */
export const AgreementService = {
  /**
   * Create a new service agreement
   */
  async createAgreement(payload: {
    projectId: string;
    clientId: string;
    agreementNumber: string;
    serviceScope: string;
    startDate: string;
    endDate: string;
    totalValue: number;
    paymentTerms: string;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await supabase
        .from("service_agreements")
        .insert({
          project_id: payload.projectId,
          client_id: payload.clientId,
          agreement_number: payload.agreementNumber,
          service_scope: payload.serviceScope,
          start_date: payload.startDate,
          end_date: payload.endDate,
          total_value: payload.totalValue,
          payment_terms: payload.paymentTerms,
          status: "draft",
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create agreement";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Create milestone for an agreement
   */
  async createMilestone(payload: {
    agreementId: string;
    milestoneNumber: number;
    description: string;
    targetDate: string;
    acceptanceCriteria: string;
    deliverables?: string[];
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data, error } = await supabase
        .from("agreement_milestones")
        .insert({
          agreement_id: payload.agreementId,
          milestone_number: payload.milestoneNumber,
          description: payload.description,
          target_date: payload.targetDate,
          acceptance_criteria: payload.acceptanceCriteria,
          deliverables: JSON.stringify(payload.deliverables || []),
          status: "pending",
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create milestone";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Record milestone payment
   */
  async recordPayment(payload: {
    milestoneId: string;
    paymentAmount: number;
    paymentDate: string;
    invoiceNumber: string;
    paymentMethod: string;
  }): Promise<ServiceResult<{ id: string }>> {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("User not authenticated");
      }

      const { data, error } = await supabase
        .from("milestone_payments")
        .insert({
          milestone_id: payload.milestoneId,
          payment_amount: payload.paymentAmount,
          payment_date: payload.paymentDate,
          invoice_number: payload.invoiceNumber,
          payment_method: payload.paymentMethod,
          recorded_by: user.user.id,
        })
        .select("id")
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data || { id: "" },
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to record payment";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },

  /**
   * Get agreement summary with payment tracking
   */
  async getAgreementSummary(
    agreementId: string
  ): Promise<ServiceResult<any>> {
    try {
      const { data, error } = await supabase
        .from("v_agreement_summary")
        .select("*")
        .eq("id", agreementId)
        .single();

      if (error) throw error;

      return {
        success: true,
        data: data,
        error: null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch agreement summary";
      return {
        success: false,
        data: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};

/**
 * Export all services
 */
export const UseCaseServices = {
  Inquiry: InquiryService,
  Survey: SurveyService,
  BOQ: BOQService,
  Resource: ResourceService,
  Agreement: AgreementService,
};
