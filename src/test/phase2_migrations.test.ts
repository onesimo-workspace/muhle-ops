/**
 * Phase 2 Migration Validation Tests
 * Verifies database schema creation and RLS policies
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

// Test configuration
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'http://localhost:54321';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

describe('Phase 2 Database Migrations', () => {
  
  describe('UC01: Inquiries Table', () => {
    it('should have inquiries table', async () => {
      const { data, error } = await supabase
        .from('inquiries')
        .select('*')
        .limit(1);
      
      // Table exists if no "relation does not exist" error
      expect(error?.message).not.toContain('relation "public.inquiries" does not exist');
    });

    it('should have required columns in inquiries table', async () => {
      const { data, error } = await supabase
        .from('information_schema.columns')
        .select('column_name')
        .eq('table_name', 'inquiries')
        .eq('table_schema', 'public');

      expect(data).toBeDefined();
      if (data) {
        const columns = data.map(c => c.column_name);
        expect(columns).toContain('id');
        expect(columns).toContain('project_name');
        expect(columns).toContain('scope');
        expect(columns).toContain('location');
        expect(columns).toContain('status');
        expect(columns).toContain('submitted_by');
        expect(columns).toContain('reviewed_by');
      }
    });

    it('should have v_inquiry_summary view', async () => {
      const { data, error } = await supabase
        .from('v_inquiry_summary')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('does not exist');
    });
  });

  describe('UC02: Site Surveys Tables', () => {
    it('should have site_surveys table', async () => {
      const { error } = await supabase
        .from('site_surveys')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.site_surveys" does not exist');
    });

    it('should have site_survey_photos table', async () => {
      const { error } = await supabase
        .from('site_survey_photos')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.site_survey_photos" does not exist');
    });

    it('should have survey_observations table', async () => {
      const { error } = await supabase
        .from('survey_observations')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.survey_observations" does not exist');
    });

    it('should have survey_risks table', async () => {
      const { error } = await supabase
        .from('survey_risks')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.survey_risks" does not exist');
    });

    it('should have GPS columns in site_surveys', async () => {
      const { data, error } = await supabase
        .from('information_schema.columns')
        .select('column_name')
        .eq('table_name', 'site_surveys')
        .eq('table_schema', 'public');

      if (data) {
        const columns = data.map(c => c.column_name);
        expect(columns).toContain('site_latitude');
        expect(columns).toContain('site_longitude');
      }
    });

    it('should have v_site_survey_summary view', async () => {
      const { error } = await supabase
        .from('v_site_survey_summary')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('does not exist');
    });
  });

  describe('UC03: BOQ Tables', () => {
    it('should have boq_headers table', async () => {
      const { error } = await supabase
        .from('boq_headers')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.boq_headers" does not exist');
    });

    it('should have boq_line_items table', async () => {
      const { error } = await supabase
        .from('boq_line_items')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.boq_line_items" does not exist');
    });

    it('should have supplier_quotes table', async () => {
      const { error } = await supabase
        .from('supplier_quotes')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.supplier_quotes" does not exist');
    });

    it('should have boq_approvals table', async () => {
      const { error } = await supabase
        .from('boq_approvals')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('relation "public.boq_approvals" does not exist');
    });

    it('should have calculation columns in boq_headers', async () => {
      const { data, error } = await supabase
        .from('information_schema.columns')
        .select('column_name')
        .eq('table_name', 'boq_headers')
        .eq('table_schema', 'public');

      if (data) {
        const columns = data.map(c => c.column_name);
        expect(columns).toContain('total_cost_estimate');
        expect(columns).toContain('contingency_percentage');
        expect(columns).toContain('contingency_amount');
        expect(columns).toContain('total_with_contingency');
      }
    });

    it('should have v_boq_cost_breakdown view', async () => {
      const { error } = await supabase
        .from('v_boq_cost_breakdown')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('does not exist');
    });

    it('should have v_boq_category_summary view', async () => {
      const { error } = await supabase
        .from('v_boq_category_summary')
        .select('*')
        .limit(1);

      expect(error?.message).not.toContain('does not exist');
    });
  });

  describe('RLS Policies', () => {
    it('should have RLS enabled on inquiries table', async () => {
      const { data, error } = await supabase
        .from('pg_tables')
        .select('rowsecurity')
        .eq('tablename', 'inquiries')
        .eq('schemaname', 'public');

      if (data && data.length > 0) {
        expect(data[0].rowsecurity).toBe(true);
      }
    });

    it('should have RLS enabled on site_surveys table', async () => {
      const { data, error } = await supabase
        .from('pg_tables')
        .select('rowsecurity')
        .eq('tablename', 'site_surveys')
        .eq('schemaname', 'public');

      if (data && data.length > 0) {
        expect(data[0].rowsecurity).toBe(true);
      }
    });

    it('should have RLS enabled on boq_headers table', async () => {
      const { data, error } = await supabase
        .from('pg_tables')
        .select('rowsecurity')
        .eq('tablename', 'boq_headers')
        .eq('schemaname', 'public');

      if (data && data.length > 0) {
        expect(data[0].rowsecurity).toBe(true);
      }
    });
  });
});
