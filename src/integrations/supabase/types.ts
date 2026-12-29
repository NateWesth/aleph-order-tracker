export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3"
  }
  public: {
    Tables: {
      app_stock_balances: {
        Row: {
          available: number
          created_at: string
          initialized: boolean
          item_name: string
          revision: number
          sku: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: number
          created_at?: string
          initialized?: boolean
          item_name: string
          revision?: number
          sku: string
          updated_at?: string
        }
        Update: {
          available?: number
          created_at?: string
          initialized?: boolean
          item_name?: string
          revision?: number
          sku?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_stock_movements: {
        Row: {
          action: string
          balance_after: number
          command: NonNullable<Json>
          created_at: string
          created_by: string
          delta: number
          id: string
          order_item_id: string | null
          quantity: number
          reason: string
          sku: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          balance_after: number
          command: NonNullable<Json>
          created_at?: string
          created_by: string
          delta: number
          id: string
          order_item_id?: string | null
          quantity: number
          reason: string
          sku: string
          updated_at?: string
        }
        Update: {
          action?: string
          balance_after?: number
          command?: NonNullable<Json>
          created_at?: string
          created_by?: string
          delta?: number
          id?: string
          order_item_id?: string | null
          quantity?: number
          reason?: string
          sku?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_stock_movements_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_stock_movements_sku_fkey"
            columns: ["sku"]
            isOneToOne: false
            referencedRelation: "app_stock_balances"
            referencedColumns: ["sku"]
          },
        ]
      }
      buying_sheet_cache: {
        Row: {
          fetched_at: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          id: string
          payload: NonNullable<Json>
        }
        Update: {
          fetched_at?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      buying_sync_state: {
        Row: {
          cycle_started_at: string | null
          error: string | null
          id: boolean
          inventory_data: NonNullable<Json>
          last_attempt_at: string | null
          last_success_at: string | null
          next_page: number
          running: boolean
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cycle_started_at?: string | null
          error?: string | null
          id?: boolean
          inventory_data?: NonNullable<Json>
          last_attempt_at?: string | null
          last_success_at?: string | null
          next_page?: number
          running?: boolean
          source?: string
          updated_at?: string
        }
        Update: {
          cycle_started_at?: string | null
          error?: string | null
          id?: boolean
          inventory_data?: NonNullable<Json>
          last_attempt_at?: string | null
          last_success_at?: string | null
          next_page?: number
          running?: boolean
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      calibration_assets: {
        Row: {
          asset_code: string
          calibration_interval_months: number
          certificate_reference: string | null
          certificate_url: string | null
          created_at: string
          created_by: string
          id: string
          last_calibrated_on: string | null
          next_due_on: string
          notes: string | null
          provider: string | null
          responsible_user_id: string | null
          serial_number: string | null
          status: string
          tool_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          calibration_interval_months?: number
          certificate_reference?: string | null
          certificate_url?: string | null
          created_at?: string
          created_by?: string
          id?: string
          last_calibrated_on?: string | null
          next_due_on: string
          notes?: string | null
          provider?: string | null
          responsible_user_id?: string | null
          serial_number?: string | null
          status?: string
          tool_name: string
          updated_at?: string
        }
        Update: {
          asset_code?: string
          calibration_interval_months?: number
          certificate_reference?: string | null
          certificate_url?: string | null
          created_at?: string
          created_by?: string
          id?: string
          last_calibrated_on?: string | null
          next_due_on?: string
          notes?: string | null
          provider?: string | null
          responsible_user_id?: string | null
          serial_number?: string | null
          status?: string
          tool_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calibration_assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_assets_responsible_user_id_fkey"
            columns: ["responsible_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_invitations: {
        Row: {
          accepted_at: string | null
          company_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          company_id: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          status?: string
          token?: string
        }
        Update: {
          accepted_at?: string | null
          company_id?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_invitations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_dismissals: {
        Row: {
          active: boolean
          current_signature: Json | null
          dismissed_at: string
          dismissed_by: string | null
          dismissed_signature: Json | null
          purchase_order_id: string
          purchase_order_number: string
          review_required: boolean
          reviewed_at: string | null
          reviewed_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          current_signature?: Json | null
          dismissed_at?: string
          dismissed_by?: string | null
          dismissed_signature?: Json | null
          purchase_order_id: string
          purchase_order_number: string
          review_required?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
        }
        Update: {
          active?: boolean
          current_signature?: Json | null
          dismissed_at?: string
          dismissed_by?: string | null
          dismissed_signature?: Json | null
          purchase_order_id?: string
          purchase_order_number?: string
          review_required?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collection_dismissals_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_dismissals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_receipt_requests: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          purchase_order_id: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id: string
          payload: NonNullable<Json>
          purchase_order_id: string
          result: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          purchase_order_id?: string
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "collection_receipt_requests_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_adjustments: {
        Row: {
          adjustment_type: string
          amount: number
          batch_id: string | null
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string | null
          invoice_number: string | null
          line_index: number | null
          note: string | null
          period_month: string
          reason: string
          rep_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjustment_type?: string
          amount?: number
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          line_index?: number | null
          note?: string | null
          period_month: string
          reason: string
          rep_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          adjustment_type?: string
          amount?: number
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          line_index?: number | null
          note?: string | null
          period_month?: string
          reason?: string
          rep_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_adjustments_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "commission_payout_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_adjustments_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_bill_cache: {
        Row: {
          bill_date: string | null
          bill_id: string
          fetched_at: string
          last_modified_time: string | null
          line_items: NonNullable<Json>
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          bill_date?: string | null
          bill_id: string
          fetched_at?: string
          last_modified_time?: string | null
          line_items?: NonNullable<Json>
          vendor_name?: string | null
        }
        Update: {
          bill_date?: string | null
          bill_id?: string
          fetched_at?: string
          last_modified_time?: string | null
          line_items?: NonNullable<Json>
          vendor_name?: string | null
        }
        Relationships: []
      }
      commission_invoice_links: {
        Row: {
          created_at: string
          created_by: string | null
          customer_name: string | null
          invoice_date: string | null
          invoice_id: string
          invoice_number: string | null
          rep_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          invoice_date?: string | null
          invoice_id: string
          invoice_number?: string | null
          rep_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          invoice_date?: string | null
          invoice_id?: string
          invoice_number?: string | null
          rep_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_invoice_links_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_item_cost_overrides: {
        Row: {
          cost: number
          created_at: string
          created_by: string | null
          id: string
          item_description: string
          item_name: string
          note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost: number
          created_at?: string
          created_by?: string | null
          id?: string
          item_description?: string
          item_name: string
          note?: string | null
          updated_at?: string
        }
        Update: {
          cost?: number
          created_at?: string
          created_by?: string | null
          id?: string
          item_description?: string
          item_name?: string
          note?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      commission_line_overrides: {
        Row: {
          commission: number | null
          commission_rate: number | null
          cost: number | null
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          line_index: number
          note: string | null
          rep_id: string
          sell_rate: number | null
          sub_total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission?: number | null
          commission_rate?: number | null
          cost?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          line_index: number
          note?: string | null
          rep_id: string
          sell_rate?: number | null
          sub_total?: number | null
          updated_at?: string
        }
        Update: {
          commission?: number | null
          commission_rate?: number | null
          cost?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          line_index?: number
          note?: string | null
          rep_id?: string
          sell_rate?: number | null
          sub_total?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      commission_payout_batches: {
        Row: {
          adjustments_total: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          gross_commission: number
          id: string
          invoice_count: number
          net_payout: number
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          paid_reference: string | null
          period_month: string
          rep_id: string
          status: string
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          adjustments_total?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          gross_commission?: number
          id?: string
          invoice_count?: number
          net_payout?: number
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          paid_reference?: string | null
          period_month: string
          rep_id: string
          status?: string
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          adjustments_total?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          gross_commission?: number
          id?: string
          invoice_count?: number
          net_payout?: number
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          paid_reference?: string | null
          period_month?: string
          rep_id?: string
          status?: string
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commission_payout_batches_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_payouts: {
        Row: {
          batch_id: string | null
          commission_amount: number
          commission_rate: number
          created_at: string
          customer_name: string | null
          id: string
          invoice_date: string | null
          invoice_id: string
          invoice_number: string | null
          line_items: NonNullable<Json>
          locked_at: string
          locked_by: string | null
          period_month: string
          rep_id: string
          sub_total: number
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          customer_name?: string | null
          id?: string
          invoice_date?: string | null
          invoice_id: string
          invoice_number?: string | null
          line_items?: NonNullable<Json>
          locked_at?: string
          locked_by?: string | null
          period_month: string
          rep_id: string
          sub_total?: number
        }
        Update: {
          batch_id?: string | null
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          customer_name?: string | null
          id?: string
          invoice_date?: string | null
          invoice_id?: string
          invoice_number?: string | null
          line_items?: NonNullable<Json>
          locked_at?: string
          locked_by?: string | null
          period_month?: string
          rep_id?: string
          sub_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "commission_payouts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "commission_payout_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_payouts_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_rep_access: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          rep_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          rep_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          rep_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_rep_access_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_report_cache: {
        Row: {
          created_at: string
          date_end: string
          date_start: string
          id: string
          period_month: string
          refreshed_at: string
          rep_id: string | null
          report: NonNullable<Json>
          updated_at: string
          zoho_cost_prices: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_end: string
          date_start: string
          id?: string
          period_month: string
          refreshed_at?: string
          rep_id?: string | null
          report: NonNullable<Json>
          updated_at?: string
          zoho_cost_prices?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          date_end?: string
          date_start?: string
          id?: string
          period_month?: string
          refreshed_at?: string
          rep_id?: string | null
          report?: NonNullable<Json>
          updated_at?: string
          zoho_cost_prices?: NonNullable<Json>
        }
        Relationships: []
      }
      companies: {
        Row: {
          account_manager: string | null
          address: string | null
          code: string
          contact_person: string | null
          created_at: string | null
          email: string | null
          id: string
          logo: string | null
          name: string
          phone: string | null
          purchasing_invoicing_user_id: string | null
          updated_at: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          account_manager?: string | null
          address?: string | null
          code: string
          contact_person?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          logo?: string | null
          name: string
          phone?: string | null
          purchasing_invoicing_user_id?: string | null
          updated_at?: string | null
          vat_number?: string | null
        }
        Update: {
          account_manager?: string | null
          address?: string | null
          code?: string
          contact_person?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          logo?: string | null
          name?: string
          phone?: string | null
          purchasing_invoicing_user_id?: string | null
          updated_at?: string | null
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_purchasing_invoicing_user_id_fkey"
            columns: ["purchasing_invoicing_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_area_links: {
        Row: {
          address_override: string | null
          area_id: string
          created_at: string
          created_by: string | null
          id: string
          source_id: string
          source_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_override?: string | null
          area_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          source_id: string
          source_type: string
          updated_at?: string
        }
        Update: {
          address_override?: string | null
          area_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          source_id?: string
          source_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_area_links_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "dispatch_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_area_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_areas: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_areas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_document_receipts: {
        Row: {
          actor_id: string
          created_at: string
          document_id: string
          id: string
          notes: string
          quantities: NonNullable<Json>
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          document_id: string
          id: string
          notes?: string
          quantities: NonNullable<Json>
          result: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          created_at?: string
          document_id?: string
          id?: string
          notes?: string
          quantities?: NonNullable<Json>
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_document_receipts_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_document_receipts_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "dispatch_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_documents: {
        Row: {
          address: string | null
          assigned_to: string | null
          completed_quantities: NonNullable<Json>
          contact_name: string
          document_date: string | null
          fetched_at: string
          id: string
          kind: string
          lines: NonNullable<Json>
          method: string
          notes: string
          organization_id: string
          reference: string
          review_required: boolean
          revision: number
          scheduled_for: string | null
          source_closed: boolean
          source_created_at: string
          source_id: string
          source_modified_at: string | null
          source_payload: NonNullable<Json>
          source_status: string
          status: string
          updated_at: string
          urgent: boolean
          dispatch_remaining: number | null
        }
        ComputedFields: "dispatch_remaining"
        Insert: {
          address?: string | null
          assigned_to?: string | null
          completed_quantities?: NonNullable<Json>
          contact_name: string
          document_date?: string | null
          fetched_at?: string
          id: string
          kind: string
          lines: NonNullable<Json>
          method?: string
          notes?: string
          organization_id: string
          reference: string
          review_required?: boolean
          revision?: number
          scheduled_for?: string | null
          source_closed?: boolean
          source_created_at: string
          source_id: string
          source_modified_at?: string | null
          source_payload: NonNullable<Json>
          source_status: string
          status?: string
          updated_at?: string
          urgent?: boolean
        }
        Update: {
          address?: string | null
          assigned_to?: string | null
          completed_quantities?: NonNullable<Json>
          contact_name?: string
          document_date?: string | null
          fetched_at?: string
          id?: string
          kind?: string
          lines?: NonNullable<Json>
          method?: string
          notes?: string
          organization_id?: string
          reference?: string
          review_required?: boolean
          revision?: number
          scheduled_for?: string | null
          source_closed?: boolean
          source_created_at?: string
          source_id?: string
          source_modified_at?: string | null
          source_payload?: NonNullable<Json>
          source_status?: string
          status?: string
          updated_at?: string
          urgent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_documents_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_receipts: {
        Row: {
          actor_id: string
          created_at: string
          fully_done: boolean
          id: string
          lines: NonNullable<Json>
          notes: string | null
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          fully_done: boolean
          id: string
          lines: NonNullable<Json>
          notes?: string | null
          order_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          fully_done?: boolean
          id?: string
          lines?: NonNullable<Json>
          notes?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_receipts_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_receipts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_route_requests: {
        Row: {
          actor_id: string
          id: string
          payload: NonNullable<Json>
          route_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          id: string
          payload: NonNullable<Json>
          route_id: string
        }
        Update: {
          actor_id?: string
          id?: string
          payload?: NonNullable<Json>
          route_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_route_requests_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_route_requests_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "dispatch_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_routes: {
        Row: {
          completed_stops: number
          created_at: string
          created_by: string
          driver_id: string | null
          id: string
          map_url: string | null
          name: string
          notes: string | null
          route_date: string
          status: string
          stops: NonNullable<Json>
          total_stops: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_stops?: number
          created_at?: string
          created_by?: string
          driver_id?: string | null
          id?: string
          map_url?: string | null
          name: string
          notes?: string | null
          route_date?: string
          status?: string
          stops?: NonNullable<Json>
          total_stops?: number
          updated_at?: string
        }
        Update: {
          completed_stops?: number
          created_at?: string
          created_by?: string
          driver_id?: string | null
          id?: string
          map_url?: string | null
          name?: string
          notes?: string | null
          route_date?: string
          status?: string
          stops?: NonNullable<Json>
          total_stops?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_routes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_routes_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_sync_state: {
        Row: {
          cycle_started_at: string | null
          error: string | null
          kind: string
          last_attempt_at: string | null
          last_success_at: string | null
          next_page: number
          scanned: number
        }
        ComputedFields: never
        Insert: {
          cycle_started_at?: string | null
          error?: string | null
          kind: string
          last_attempt_at?: string | null
          last_success_at?: string | null
          next_page?: number
          scanned?: number
        }
        Update: {
          cycle_started_at?: string | null
          error?: string | null
          kind?: string
          last_attempt_at?: string | null
          last_success_at?: string | null
          next_page?: number
          scanned?: number
        }
        Relationships: []
      }
      entity_comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          emoji: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          emoji: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          emoji?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "entity_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_comments: {
        Row: {
          body: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          mentioned_user_ids: string[]
          order_id: string | null
          reply_to_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          mentioned_user_ids?: string[]
          order_id?: string | null
          reply_to_id?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          mentioned_user_ids?: string[]
          order_id?: string | null
          reply_to_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_comments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_comments_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "entity_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fabrication_change_requests: {
        Row: {
          created_at: string
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          project_id: string
          requested_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          project_id: string
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          project_id?: string
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fabrication_change_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "fabrication_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      fabrication_files: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          project_id: string
          storage_path: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          project_id: string
          storage_path: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          project_id?: string
          storage_path?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fabrication_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "fabrication_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      fabrication_materials: {
        Row: {
          created_at: string
          id: string
          material: string
          needs_reorder: boolean
          notes: string | null
          project_id: string
          quantity: number
          sku: string | null
          sort_order: number
          stock_deducted_at: string | null
          unit: string | null
          unit_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material: string
          needs_reorder?: boolean
          notes?: string | null
          project_id: string
          quantity?: number
          sku?: string | null
          sort_order?: number
          stock_deducted_at?: string | null
          unit?: string | null
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material?: string
          needs_reorder?: boolean
          notes?: string | null
          project_id?: string
          quantity?: number
          sku?: string | null
          sort_order?: number
          stock_deducted_at?: string | null
          unit?: string | null
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fabrication_materials_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "fabrication_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      fabrication_parts: {
        Row: {
          created_at: string
          id: string
          name: string
          project_id: string
          quantity: number
          sort_order: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          project_id: string
          quantity?: number
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          project_id?: string
          quantity?: number
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fabrication_parts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "fabrication_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      fabrication_projects: {
        Row: {
          assigned_to: string | null
          client_name: string | null
          company_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          estimated_cost: number | null
          id: string
          labour_rate: number
          name: string
          notes: string | null
          priority: string
          project_number: string | null
          project_type: string
          quoted_price: number | null
          stage: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          client_name?: string | null
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          labour_rate?: number
          name: string
          notes?: string | null
          priority?: string
          project_number?: string | null
          project_type?: string
          quoted_price?: number | null
          stage?: string
          start_date?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          client_name?: string | null
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          labour_rate?: number
          name?: string
          notes?: string | null
          priority?: string
          project_number?: string | null
          project_type?: string
          quoted_price?: number | null
          stage?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fabrication_projects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      fabrication_time_entries: {
        Row: {
          created_at: string
          created_by: string | null
          hourly_rate_snapshot: number | null
          hours: number
          id: string
          note: string | null
          project_id: string
          timer_session_id: string | null
          updated_at: string
          work_date: string
          worker_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          hourly_rate_snapshot?: number | null
          hours?: number
          id?: string
          note?: string | null
          project_id: string
          timer_session_id?: string | null
          updated_at?: string
          work_date?: string
          worker_name?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          hourly_rate_snapshot?: number | null
          hours?: number
          id?: string
          note?: string | null
          project_id?: string
          timer_session_id?: string | null
          updated_at?: string
          work_date?: string
          worker_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fabrication_time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "fabrication_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fabrication_time_entries_timer_session_id_fkey"
            columns: ["timer_session_id"]
            isOneToOne: true
            referencedRelation: "workshop_timer_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_logs: {
        Row: {
          cost: number | null
          created_at: string
          id: string
          litres: number | null
          log_type: string
          logged_by: string | null
          notes: string | null
          odometer: number | null
          route_id: string | null
          slip_path: string | null
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          cost?: number | null
          created_at?: string
          id?: string
          litres?: number | null
          log_type?: string
          logged_by?: string | null
          notes?: string | null
          odometer?: number | null
          route_id?: string | null
          slip_path?: string | null
          vehicle_id: string
        }
        Update: {
          cost?: number | null
          created_at?: string
          id?: string
          litres?: number | null
          log_type?: string
          logged_by?: string | null
          notes?: string | null
          odometer?: number | null
          route_id?: string | null
          slip_path?: string | null
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleet_logs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "dispatch_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fleet_logs_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "fleet_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      fleet_vehicles: {
        Row: {
          active: boolean
          created_at: string
          id: string
          last_service_date: string | null
          last_service_odometer: number
          make_model: string | null
          name: string
          next_service_date: string | null
          odometer: number
          registration: string | null
          service_interval_km: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          last_service_date?: string | null
          last_service_odometer?: number
          make_model?: string | null
          name: string
          next_service_date?: string | null
          odometer?: number
          registration?: string | null
          service_interval_km?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          last_service_date?: string | null
          last_service_odometer?: number
          make_model?: string | null
          name?: string
          next_service_date?: string | null
          odometer?: number
          registration?: string | null
          service_interval_km?: number
          updated_at?: string
        }
        Relationships: []
      }
      fulfillment_settings: {
        Row: {
          auto_assign_enabled: boolean
          default_method: string
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_assign_enabled?: boolean
          default_method?: string
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auto_assign_enabled?: boolean
          default_method?: string
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fulfillment_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fulfillment_timeline_events: {
        Row: {
          actor_id: string | null
          created_at: string
          description: string | null
          entity_id: string
          entity_type: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          order_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          description?: string | null
          entity_id: string
          entity_type: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          order_id?: string | null
          title: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string
          entity_type?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          order_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "fulfillment_timeline_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fulfillment_timeline_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          name: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      loan_assets: {
        Row: {
          asset_code: string
          borrower_name: string
          borrower_type: string
          checked_out_at: string
          condition_in: string | null
          condition_out: string | null
          created_at: string
          created_by: string
          due_back_at: string
          id: string
          notes: string | null
          responsible_user_id: string | null
          returned_at: string | null
          serial_number: string | null
          tool_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          borrower_name: string
          borrower_type?: string
          checked_out_at?: string
          condition_in?: string | null
          condition_out?: string | null
          created_at?: string
          created_by?: string
          due_back_at: string
          id?: string
          notes?: string | null
          responsible_user_id?: string | null
          returned_at?: string | null
          serial_number?: string | null
          tool_name: string
          updated_at?: string
        }
        Update: {
          asset_code?: string
          borrower_name?: string
          borrower_type?: string
          checked_out_at?: string
          condition_in?: string | null
          condition_out?: string | null
          created_at?: string
          created_by?: string
          due_back_at?: string
          id?: string
          notes?: string | null
          responsible_user_id?: string | null
          returned_at?: string | null
          serial_number?: string | null
          tool_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loan_assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_assets_responsible_user_id_fkey"
            columns: ["responsible_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          metadata: Json | null
          order_id: string | null
          order_number: string | null
          pushed_at: string | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          metadata?: Json | null
          order_id?: string | null
          order_number?: string | null
          pushed_at?: string | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          metadata?: Json | null
          order_id?: string | null
          order_number?: string | null
          pushed_at?: string | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      operational_leave_cover: {
        Row: {
          cancelled: boolean
          created_at: string
          created_by: string
          delegate_id: string
          ends_at: string
          id: string
          notes: string | null
          owner_id: string
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled?: boolean
          created_at?: string
          created_by?: string
          delegate_id: string
          ends_at: string
          id?: string
          notes?: string | null
          owner_id: string
          starts_at: string
          updated_at?: string
        }
        Update: {
          cancelled?: boolean
          created_at?: string
          created_by?: string
          delegate_id?: string
          ends_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operational_leave_cover_delegate_id_fkey"
            columns: ["delegate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operational_leave_cover_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operational_rules: {
        Row: {
          action_type: string
          configuration: NonNullable<Json>
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          name: string
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          configuration?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          name: string
          trigger_type: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          configuration?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          name?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operational_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operational_saved_views: {
        Row: {
          configuration: NonNullable<Json>
          created_at: string
          id: string
          is_default: boolean
          name: string
          updated_at: string
          user_id: string
          workspace: string
        }
        ComputedFields: never
        Insert: {
          configuration?: NonNullable<Json>
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
          user_id?: string
          workspace?: string
        }
        Update: {
          configuration?: NonNullable<Json>
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
          user_id?: string
          workspace?: string
        }
        Relationships: [
          {
            foreignKeyName: "operational_saved_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operations_exceptions: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          created_by: string
          description: string | null
          due_at: string | null
          entity_id: string | null
          entity_type: string
          id: string
          order_id: string | null
          resolution: string | null
          resolved_at: string | null
          severity: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string
          created_by?: string
          description?: string | null
          due_at?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          order_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          created_by?: string
          description?: string | null
          due_at?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          order_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operations_exceptions_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_exceptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_activity_log: {
        Row: {
          activity_type: string
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          order_id: string
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          order_id: string
          title: string
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          order_id?: string
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_activity_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_draft_requests: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          order_id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id: string
          order_id: string
          payload: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          order_id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "order_draft_requests_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_draft_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_files: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          mime_type: string | null
          order_id: string
          updated_at: string
          uploaded_by_role: string
          uploaded_by_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          mime_type?: string | null
          order_id: string
          updated_at?: string
          uploaded_by_role: string
          uploaded_by_user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          mime_type?: string | null
          order_id?: string
          updated_at?: string
          uploaded_by_role?: string
          uploaded_by_user_id?: string
        }
        Relationships: []
      }
      order_item_comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          emoji: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          emoji: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          emoji?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "order_item_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          mentioned_user_ids: string[]
          order_item_id: string
          reply_to_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[]
          order_item_id: string
          reply_to_id?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[]
          order_item_id?: string
          reply_to_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_comments_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_comments_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "order_item_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_po_allocations: {
        Row: {
          created_at: string
          id: string
          order_id: string
          order_item_id: string
          purchase_order_number: string | null
          quantity_ordered: number
          quantity_received: number
          sku: string | null
          updated_at: string
          vendor_name: string | null
          zoho_purchaseorder_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          order_item_id: string
          purchase_order_number?: string | null
          quantity_ordered?: number
          quantity_received?: number
          sku?: string | null
          updated_at?: string
          vendor_name?: string | null
          zoho_purchaseorder_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          order_item_id?: string
          purchase_order_number?: string | null
          quantity_ordered?: number
          quantity_received?: number
          sku?: string | null
          updated_at?: string
          vendor_name?: string | null
          zoho_purchaseorder_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_item_po_allocations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_po_allocations_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          code: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          notes: string | null
          order_id: string
          progress_stage: string
          qty_completed: number
          qty_invoiced: number
          qty_on_po: number
          qty_received: number
          quantity: number
          stock_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          notes?: string | null
          order_id: string
          progress_stage?: string
          qty_completed?: number
          qty_invoiced?: number
          qty_on_po?: number
          qty_received?: number
          quantity?: number
          stock_status?: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          notes?: string | null
          order_id?: string
          progress_stage?: string
          qty_completed?: number
          qty_invoiced?: number
          qty_on_po?: number
          qty_received?: number
          quantity?: number
          stock_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_purchase_orders: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          order_id: string
          purchase_order_number: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          order_id: string
          purchase_order_number: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          order_id?: string
          purchase_order_number?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_purchase_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      order_relationships: {
        Row: {
          created_at: string
          created_by: string
          id: string
          related_order_id: string
          relationship_type: string
          source_order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          related_order_id: string
          relationship_type: string
          source_order_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          related_order_id?: string
          relationship_type?: string
          source_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_relationships_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_relationships_related_order_id_fkey"
            columns: ["related_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_relationships_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_tag_assignments: {
        Row: {
          assigned_by: string
          created_at: string
          id: string
          order_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          created_at?: string
          id?: string
          order_id: string
          tag_id: string
        }
        Update: {
          assigned_by?: string
          created_at?: string
          id?: string
          order_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_tag_assignments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_tag_assignments_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "order_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      order_tags: {
        Row: {
          color: string
          created_at: string
          created_by: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          created_by: string
          id?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      order_templates: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string
          default_items: Json | null
          default_notes: string | null
          default_urgency: string | null
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by: string
          default_items?: Json | null
          default_notes?: string | null
          default_urgency?: string | null
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string
          default_items?: Json | null
          default_notes?: string | null
          default_urgency?: string | null
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      order_update_reads: {
        Row: {
          id: string
          order_update_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_update_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          id?: string
          order_update_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      order_updates: {
        Row: {
          created_at: string
          id: string
          mentioned_user_ids: string[]
          message: string
          order_id: string
          parent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentioned_user_ids?: string[]
          message: string
          order_id: string
          parent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mentioned_user_ids?: string[]
          message?: string
          order_id?: string
          parent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_order_updates_user_id"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          assigned_to: string | null
          company_id: string | null
          completed_date: string | null
          created_at: string | null
          description: string | null
          fulfillment_assigned_to: string | null
          fulfillment_method: string
          fulfillment_notes: string | null
          fulfillment_routed_at: string | null
          fulfillment_scheduled_for: string | null
          fulfillment_status: string
          id: string
          notes: string | null
          order_number: string
          progress_stage: string | null
          purchase_order_number: string | null
          reference: string | null
          required_by: string | null
          status: string | null
          supplier_id: string | null
          total_amount: number | null
          updated_at: string | null
          urgency: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          company_id?: string | null
          completed_date?: string | null
          created_at?: string | null
          description?: string | null
          fulfillment_assigned_to?: string | null
          fulfillment_method?: string
          fulfillment_notes?: string | null
          fulfillment_routed_at?: string | null
          fulfillment_scheduled_for?: string | null
          fulfillment_status?: string
          id?: string
          notes?: string | null
          order_number: string
          progress_stage?: string | null
          purchase_order_number?: string | null
          reference?: string | null
          required_by?: string | null
          status?: string | null
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string | null
          urgency?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          company_id?: string | null
          completed_date?: string | null
          created_at?: string | null
          description?: string | null
          fulfillment_assigned_to?: string | null
          fulfillment_method?: string
          fulfillment_notes?: string | null
          fulfillment_routed_at?: string | null
          fulfillment_scheduled_for?: string | null
          fulfillment_status?: string
          id?: string
          notes?: string | null
          order_number?: string
          progress_stage?: string | null
          purchase_order_number?: string | null
          reference?: string | null
          required_by?: string | null
          status?: string | null
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string | null
          urgency?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_fulfillment_assigned_to_fkey"
            columns: ["fulfillment_assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      po_collection_event_lines: {
        Row: {
          created_at: string
          description: string | null
          event_id: string
          id: string
          line_key: string
          name: string
          quantity_collected: number
          sku: string | null
          source_unbilled_quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          event_id: string
          id?: string
          line_key: string
          name: string
          quantity_collected: number
          sku?: string | null
          source_unbilled_quantity?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          event_id?: string
          id?: string
          line_key?: string
          name?: string
          quantity_collected?: number
          sku?: string | null
          source_unbilled_quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "po_collection_event_lines_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "po_collection_events"
            referencedColumns: ["id"]
          },
        ]
      }
      po_collection_events: {
        Row: {
          collected_at: string
          collected_by: string
          created_at: string
          fully_collected: boolean
          id: string
          notes: string | null
          purchase_order_id: string
          purchase_order_number: string
          source_snapshot: NonNullable<Json>
          total_units: number
          vendor_id: string | null
          vendor_name: string
        }
        ComputedFields: never
        Insert: {
          collected_at?: string
          collected_by: string
          created_at?: string
          fully_collected?: boolean
          id?: string
          notes?: string | null
          purchase_order_id: string
          purchase_order_number: string
          source_snapshot?: NonNullable<Json>
          total_units?: number
          vendor_id?: string | null
          vendor_name?: string
        }
        Update: {
          collected_at?: string
          collected_by?: string
          created_at?: string
          fully_collected?: boolean
          id?: string
          notes?: string | null
          purchase_order_id?: string
          purchase_order_number?: string
          source_snapshot?: NonNullable<Json>
          total_units?: number
          vendor_id?: string | null
          vendor_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "po_collection_events_collected_by_fkey"
            columns: ["collected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      po_collection_state: {
        Row: {
          assigned_to: string | null
          collection_method: string
          completed_at: string | null
          created_at: string
          dismissed_at: string | null
          dismissed_by: string | null
          is_urgent: boolean
          last_seen_at: string
          notes: string | null
          purchase_order_id: string
          purchase_order_number: string
          scheduled_for: string | null
          status: string
          updated_at: string
          vendor_id: string | null
          vendor_name: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          collection_method?: string
          completed_at?: string | null
          created_at?: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          is_urgent?: boolean
          last_seen_at?: string
          notes?: string | null
          purchase_order_id: string
          purchase_order_number: string
          scheduled_for?: string | null
          status?: string
          updated_at?: string
          vendor_id?: string | null
          vendor_name?: string
        }
        Update: {
          assigned_to?: string | null
          collection_method?: string
          completed_at?: string | null
          created_at?: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          is_urgent?: boolean
          last_seen_at?: string
          notes?: string | null
          purchase_order_id?: string
          purchase_order_number?: string
          scheduled_for?: string | null
          status?: string
          updated_at?: string
          vendor_id?: string | null
          vendor_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "po_collection_state_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "po_collection_state_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      po_tracking_cache: {
        Row: {
          created_at: string
          fetched_at: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetched_at?: string
          id?: string
          payload: NonNullable<Json>
        }
        Update: {
          created_at?: string
          fetched_at?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      portal_reorder_requests: {
        Row: {
          company_id: string
          created_at: string
          id: string
          lines: NonNullable<Json>
          notes: string | null
          requested_by: string
          source_order_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id: string
          lines: NonNullable<Json>
          notes?: string | null
          requested_by?: string
          source_order_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          lines?: NonNullable<Json>
          notes?: string | null
          requested_by?: string
          source_order_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_reorder_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_reorder_requests_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_substitutions: {
        Row: {
          active: boolean
          alternative_item_id: string
          compatibility_note: string | null
          created_at: string
          created_by: string
          id: string
          preference_rank: number
          source_item_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          alternative_item_id: string
          compatibility_note?: string | null
          created_at?: string
          created_by?: string
          id?: string
          preference_rank?: number
          source_item_id: string
        }
        Update: {
          active?: boolean
          alternative_item_id?: string
          compatibility_note?: string | null
          created_at?: string
          created_by?: string
          id?: string
          preference_rank?: number
          source_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_substitutions_alternative_item_id_fkey"
            columns: ["alternative_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_substitutions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_substitutions_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approved: boolean | null
          can_edit_commission: boolean
          company_code: string | null
          company_id: string | null
          created_at: string | null
          daily_afternoon_report: boolean
          daily_morning_report: boolean
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          position: string | null
          updated_at: string | null
          weekly_digest_email: boolean
        }
        ComputedFields: never
        Insert: {
          approved?: boolean | null
          can_edit_commission?: boolean
          company_code?: string | null
          company_id?: string | null
          created_at?: string | null
          daily_afternoon_report?: boolean
          daily_morning_report?: boolean
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          position?: string | null
          updated_at?: string | null
          weekly_digest_email?: boolean
        }
        Update: {
          approved?: boolean | null
          can_edit_commission?: boolean
          company_code?: string | null
          company_id?: string | null
          created_at?: string | null
          daily_afternoon_report?: boolean
          daily_morning_report?: boolean
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          position?: string | null
          updated_at?: string | null
          weekly_digest_email?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rep_company_assignment_history: {
        Row: {
          change_type: string
          commission_rate: number | null
          company_id: string
          created_at: string
          created_by: string | null
          effective_from: string
          effective_to: string | null
          id: string
          rep_id: string
        }
        ComputedFields: never
        Insert: {
          change_type?: string
          commission_rate?: number | null
          company_id: string
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          rep_id: string
        }
        Update: {
          change_type?: string
          commission_rate?: number | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          rep_id?: string
        }
        Relationships: []
      }
      rep_company_assignments: {
        Row: {
          commission_rate: number | null
          company_id: string
          created_at: string
          id: string
          rep_id: string
        }
        ComputedFields: never
        Insert: {
          commission_rate?: number | null
          company_id: string
          created_at?: string
          id?: string
          rep_id: string
        }
        Update: {
          commission_rate?: number | null
          company_id?: string
          created_at?: string
          id?: string
          rep_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rep_company_assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rep_company_assignments_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      rep_rate_history: {
        Row: {
          commission_method: string
          commission_rate: number
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          rep_id: string
        }
        ComputedFields: never
        Insert: {
          commission_method: string
          commission_rate: number
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          rep_id: string
        }
        Update: {
          commission_method?: string
          commission_rate?: number
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          rep_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rep_rate_history_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "reps"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_tickets: {
        Row: {
          assigned_to: string | null
          client: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          customer_information: string | null
          date_received_back_from_supplier: string | null
          date_received_by_client: string
          deadline_date: string | null
          id: string
          invoice_number: string | null
          invoiced: boolean
          is_warranty: boolean
          notes: string | null
          priority: string
          scrap_reason: string | null
          scrapped_at: string | null
          scrapped_by: string | null
          status: string
          supplier_information: string | null
          ticket_number: string
          tool_code: string
          tool_information: string
          updated_at: string
          warranty_expires_at: string | null
          warranty_months: number | null
          warranty_source_ticket_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          client: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_information?: string | null
          date_received_back_from_supplier?: string | null
          date_received_by_client?: string
          deadline_date?: string | null
          id?: string
          invoice_number?: string | null
          invoiced?: boolean
          is_warranty?: boolean
          notes?: string | null
          priority?: string
          scrap_reason?: string | null
          scrapped_at?: string | null
          scrapped_by?: string | null
          status?: string
          supplier_information?: string | null
          ticket_number: string
          tool_code: string
          tool_information: string
          updated_at?: string
          warranty_expires_at?: string | null
          warranty_months?: number | null
          warranty_source_ticket_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          client?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_information?: string | null
          date_received_back_from_supplier?: string | null
          date_received_by_client?: string
          deadline_date?: string | null
          id?: string
          invoice_number?: string | null
          invoiced?: boolean
          is_warranty?: boolean
          notes?: string | null
          priority?: string
          scrap_reason?: string | null
          scrapped_at?: string | null
          scrapped_by?: string | null
          status?: string
          supplier_information?: string | null
          ticket_number?: string
          tool_code?: string
          tool_information?: string
          updated_at?: string
          warranty_expires_at?: string | null
          warranty_months?: number | null
          warranty_source_ticket_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "repair_tickets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_tickets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_tickets_scrapped_by_fkey"
            columns: ["scrapped_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_tickets_warranty_source_ticket_id_fkey"
            columns: ["warranty_source_ticket_id"]
            isOneToOne: false
            referencedRelation: "repair_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      reps: {
        Row: {
          commission_method: string
          commission_rate: number
          created_at: string
          email: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission_method?: string
          commission_rate?: number
          created_at?: string
          email?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          commission_method?: string
          commission_rate?: number
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      responsibility_delegations: {
        Row: {
          created_at: string
          created_by: string
          delegate_id: string
          ends_at: string
          id: string
          notes: string | null
          owner_id: string
          scopes: string[]
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          delegate_id: string
          ends_at: string
          id?: string
          notes?: string | null
          owner_id: string
          scopes?: string[]
          starts_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          delegate_id?: string
          ends_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          scopes?: string[]
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responsibility_delegations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responsibility_delegations_delegate_id_fkey"
            columns: ["delegate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responsibility_delegations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      return_cases: {
        Row: {
          assigned_to: string | null
          client_name: string
          completed_at: string | null
          created_at: string
          created_by: string
          due_date: string | null
          id: string
          item_description: string
          order_id: string | null
          priority: string
          quantity: number
          reason: string
          resolution: string | null
          rma_number: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          client_name: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          item_description: string
          order_id?: string | null
          priority?: string
          quantity?: number
          reason: string
          resolution?: string | null
          rma_number: string
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          client_name?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          item_description?: string
          order_id?: string | null
          priority?: string
          quantity?: number
          reason?: string
          resolution?: string | null
          rma_number?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_cases_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_cases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_cases_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      sharpening_jobs: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          customer_name: string
          date_received: string
          deadline_date: string | null
          id: string
          invoice_number: string | null
          invoiced: boolean
          job_number: string
          legacy_assignee_names: string | null
          notes: string | null
          order_number: string | null
          priority: string
          quantity: number
          status: string
          third_party_name: string | null
          third_party_quantity: number | null
          third_party_reference: string | null
          third_party_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_name: string
          date_received?: string
          deadline_date?: string | null
          id?: string
          invoice_number?: string | null
          invoiced?: boolean
          job_number: string
          legacy_assignee_names?: string | null
          notes?: string | null
          order_number?: string | null
          priority?: string
          quantity?: number
          status?: string
          third_party_name?: string | null
          third_party_quantity?: number | null
          third_party_reference?: string | null
          third_party_status?: string | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_name?: string
          date_received?: string
          deadline_date?: string | null
          id?: string
          invoice_number?: string | null
          invoiced?: boolean
          job_number?: string
          legacy_assignee_names?: string | null
          notes?: string | null
          order_number?: string | null
          priority?: string
          quantity?: number
          status?: string
          third_party_name?: string | null
          third_party_quantity?: number | null
          third_party_reference?: string | null
          third_party_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sharpening_jobs_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sharpening_jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_alert_state: {
        Row: {
          active: boolean
          created_at: string
          daily_demand: number | null
          days_remaining: number | null
          episode: string
          sku: string
          stock_on_hand: number | null
          stock_updated_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          daily_demand?: number | null
          days_remaining?: number | null
          episode?: string
          sku: string
          stock_on_hand?: number | null
          stock_updated_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          daily_demand?: number | null
          days_remaining?: number | null
          episode?: string
          sku?: string
          stock_on_hand?: number | null
          stock_updated_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      supplier_delivery_tracking: {
        Row: {
          cancelled: boolean
          created_at: string
          created_by: string
          expected_date: string
          id: string
          notes: string
          ordered_date: string
          purchase_order_number: string
          received_date: string | null
          supplier_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          cancelled?: boolean
          created_at?: string
          created_by?: string
          expected_date: string
          id?: string
          notes?: string
          ordered_date: string
          purchase_order_number: string
          received_date?: string | null
          supplier_id: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          cancelled?: boolean
          created_at?: string
          created_by?: string
          expected_date?: string
          id?: string
          notes?: string
          ordered_date?: string
          purchase_order_number?: string
          received_date?: string | null
          supplier_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_delivery_tracking_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          code: string
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          zoho_contact_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          code: string
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          zoho_contact_id?: string | null
        }
        Update: {
          address?: string | null
          code?: string
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          zoho_contact_id?: string | null
        }
        Relationships: []
      }
      team_action_items: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          due_at: string | null
          entity_id: string | null
          id: string
          priority: string
          status: string
          title: string
          updated_at: string
          workspace: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_at?: string | null
          entity_id?: string | null
          id?: string
          priority?: string
          status?: string
          title: string
          updated_at?: string
          workspace?: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_at?: string | null
          entity_id?: string | null
          id?: string
          priority?: string
          status?: string
          title?: string
          updated_at?: string
          workspace?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_action_items_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_action_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity_checkpoints: {
        Row: {
          last_seen_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_checkpoints_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_hidden_pages: {
        Row: {
          created_at: string
          created_by: string | null
          page: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          page: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          page?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_hidden_pages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Relationships: []
      }
      workshop_timer_sessions: {
        Row: {
          accumulated_seconds: number
          created_at: string
          entity_id: string
          entity_type: string
          hourly_rate: number
          id: string
          note: string | null
          running_since: string | null
          state: string
          technician_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accumulated_seconds?: number
          created_at?: string
          entity_id: string
          entity_type: string
          hourly_rate?: number
          id: string
          note?: string | null
          running_since?: string | null
          state?: string
          technician_id: string
          updated_at?: string
        }
        Update: {
          accumulated_seconds?: number
          created_at?: string
          entity_id?: string
          entity_type?: string
          hourly_rate?: number
          id?: string
          note?: string | null
          running_since?: string | null
          state?: string
          technician_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workshop_timer_sessions_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      zoho_document_cache: {
        Row: {
          document_id: string
          document_type: string
          organization_id: string
          payload: NonNullable<Json>
          payload_hash: string
          source_modified_at: string | null
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          document_type: string
          organization_id: string
          payload: NonNullable<Json>
          payload_hash: string
          source_modified_at?: string | null
          synced_at?: string
        }
        Update: {
          document_id?: string
          document_type?: string
          organization_id?: string
          payload?: NonNullable<Json>
          payload_hash?: string
          source_modified_at?: string | null
          synced_at?: string
        }
        Relationships: []
      }
      zoho_sync_locks: {
        Row: {
          lock_key: string
          locked_until: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          lock_key: string
          locked_until: string
          updated_at?: string
        }
        Update: {
          lock_key?: string
          locked_until?: string
          updated_at?: string
        }
        Relationships: []
      }
      zoho_sync_log: {
        Row: {
          completed_at: string | null
          error_message: string | null
          id: string
          items_synced: number | null
          started_at: string
          status: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          error_message?: string | null
          id?: string
          items_synced?: number | null
          started_at?: string
          status?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          error_message?: string | null
          id?: string
          items_synced?: number | null
          started_at?: string
          status?: string
          sync_type?: string
        }
        Relationships: []
      }
      zoho_tokens: {
        Row: {
          access_token: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          organization_id: string | null
          refresh_token: string
          scope: string | null
          token_type: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          organization_id?: string | null
          refresh_token: string
          scope?: string | null
          token_type?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          organization_id?: string | null
          refresh_token?: string
          scope?: string | null
          token_type?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      zoho_webhook_events: {
        Row: {
          dedupe_key: string
          document_id: string
          document_type: string
          error_message: string | null
          event_type: string | null
          id: string
          operation: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          received_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          dedupe_key: string
          document_id: string
          document_type: string
          error_message?: string | null
          event_type?: string | null
          id?: string
          operation?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Update: {
          dedupe_key?: string
          document_id?: string
          document_type?: string
          error_message?: string | null
          event_type?: string | null
          id?: string
          operation?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_item_substitution: {
        Args: { p_alternative_item_id: string; p_order_item_id: string }
        Returns: undefined
      }
      can_edit_commission: { Args: { _user_id: string }; Returns: boolean }
      company_name_key: { Args: { p: string }; Returns: string }
      complete_fulfillment_delivery: {
        Args: { p_order_id: string }
        Returns: Json
      }
      create_dispatch_route_safe: {
        Args: { p_changes: Json; p_route: Json }
        Returns: string
      }
      create_order_draft_safe: {
        Args: {
          p_items: Json
          p_order: Json
          p_purchase_orders: Json
          p_request_id: string
        }
        Returns: string
      }
      dispatch_remaining: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["dispatch_documents"]["Row"],
            Database["public"]["Tables"]["dispatch_documents"]["ComputedFields"]
          >
        }
        Returns: number
      }
      effective_operational_owner: {
        Args: { p_owner: string }
        Returns: string
      }
      emit_stock_depletion_notifications: {
        Args: { p_payload: Json }
        Returns: number
      }
      finish_dispatch_route_stop: {
        Args: {
          p_id: string
          p_notes?: string
          p_quantities?: Json
          p_request_id: string
          p_revision: number
        }
        Returns: Json
      }
      generate_my_overdue_fulfillment_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_buying_sheet_live_coverage: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          company_code: string
          company_id: string
          company_name: string
          email: string
          expires_at: string
          id: string
          status: string
        }[]
      }
      get_supplier_price_history: {
        Args: { p_skus: string[] }
        Returns: {
          bill_date: string
          bill_id: string
          sku: string
          unit_rate: number
          vendor_name: string
        }[]
      }
      get_unread_updates_count: {
        Args: { order_uuid: string; user_uuid: string }
        Returns: number
      }
      get_user_role: {
        Args: { user_uuid: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_role_safe: {
        Args: { user_uuid: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_role_simple: {
        Args: { user_uuid: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ingest_dispatch_document: {
        Args: { p_doc: Json; p_org: string; p_type: string }
        Returns: Json
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_user_approved: { Args: { user_uuid: string }; Returns: boolean }
      mark_order_update_as_read: {
        Args: { update_id: string; user_uuid: string }
        Returns: undefined
      }
      merge_duplicate_companies: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      merge_orders: {
        Args: { p_source_order_id: string; p_target_order_id: string }
        Returns: string
      }
      plan_source_dispatch: {
        Args: { p_plan: Json; p_request_id: string }
        Returns: string
      }
      reconcile_operational_leave_cover: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      record_app_stock: {
        Args: {
          p_action: string
          p_item_name: string
          p_order_item_id?: string
          p_quantity: number
          p_reason: string
          p_request_id: string
          p_revision: number
          p_sku: string
        }
        Returns: Json
      }
      record_dispatch_receipt: {
        Args: {
          p_id: string
          p_notes?: string
          p_quantities: Json
          p_request_id: string
          p_revision: number
        }
        Returns: Json
      }
      record_partial_delivery: {
        Args: {
          p_lines: Json
          p_notes?: string
          p_order_id: string
          p_request_id: string
        }
        Returns: Json
      }
      record_po_collection: {
        Args: {
          p_collection_method?: string
          p_fully_collected: boolean
          p_lines: Json
          p_notes?: string
          p_purchase_order_id: string
          p_purchase_order_number: string
          p_source_snapshot?: Json
          p_vendor_id: string
          p_vendor_name: string
        }
        Returns: Json
      }
      record_po_collection_safe: {
        Args: {
          p_expected_event_ids: Json
          p_payload: Json
          p_request_id: string
        }
        Returns: Json
      }
      release_zoho_sync_lock: {
        Args: { requested_key: string }
        Returns: undefined
      }
      resolve_rep_for_company_as_of: {
        Args: { _as_of: string; _company_id: string }
        Returns: {
          commission_rate: number
          rep_id: string
        }[]
      }
      resolve_rep_rate_as_of: {
        Args: { _as_of: string; _rep_id: string }
        Returns: {
          commission_method: string
          commission_rate: number
        }[]
      }
      review_collection_dismissal: {
        Args: { p_action: string; p_id: string; p_signature: Json }
        Returns: undefined
      }
      review_fabrication_change: {
        Args: { p_approve: boolean; p_id: string }
        Returns: undefined
      }
      save_dispatch_document: {
        Args: { p_id: string; p_patch: Json; p_revision: number }
        Returns: undefined
      }
      save_workflow_batch: { Args: { p_changes: Json }; Returns: undefined }
      save_workflow_record: {
        Args: {
          p_expected_updated_at: string
          p_id: string
          p_patch: Json
          p_table: string
        }
        Returns: Json
      }
      split_order_items: {
        Args: {
          p_item_ids: string[]
          p_new_order_number: string
          p_source_order_id: string
        }
        Returns: string
      }
      stock_alert_days: {
        Args: { p_daily: number; p_entry: Json; p_now: string }
        Returns: number
      }
      try_acquire_zoho_sync_lock: {
        Args: { lease_seconds?: number; requested_key: string }
        Returns: boolean
      }
      validate_company_code: {
        Args: { company_code: string }
        Returns: boolean
      }
      workflow_po_signature: { Args: { po: Json }; Returns: Json }
      workshop_timer_command: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_hourly_rate?: number
          p_id: string
        }
        Returns: {
          accumulated_seconds: number
          created_at: string
          entity_id: string
          entity_type: string
          hourly_rate: number
          id: string
          note: string | null
          running_since: string | null
          state: string
          technician_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workshop_timer_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
