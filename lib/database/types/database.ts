import type {
  CompanyInsert,
  CompanyMembershipInsert,
  CompanyMembershipRow,
  CompanyMembershipUpdate,
  CompanyRow,
  CompanyUpdate,
  CustomerInsert,
  CustomerRow,
  CustomerUpdate,
  CustomerActivityInsert,
  CustomerActivityRow,
  CustomerEquipmentInsert,
  CustomerEquipmentRow,
  CustomerEquipmentUpdate,
  DispatchAssignmentInsert,
  DispatchAssignmentRow,
  DispatchAssignmentUpdate,
  BillingSignatureInsert,
  BillingSignatureRow,
  BillingSignatureUpdate,
  EstimateApprovalTokenInsert,
  EstimateApprovalTokenRow,
  EstimateApprovalTokenUpdate,
  EstimateActivityInsert,
  EstimateActivityRow,
  EstimateInsert,
  EstimateLineItemInsert,
  EstimateLineItemRow,
  EstimateRow,
  EstimateUpdate,
  ExpenseActivityInsert,
  ExpenseActivityRow,
  ExpenseInsert,
  ExpenseRow,
  ExpenseUpdate,
  InvoiceActivityInsert,
  InvoiceActivityRow,
  InvoiceInsert,
  InvoiceLineItemInsert,
  InvoiceLineItemRow,
  InvoicePaymentInsert,
  InvoicePaymentRow,
  PaymentAttemptInsert,
  PaymentAttemptRow,
  PaymentProviderEventInsert,
  PaymentProviderEventRow,
  PaymentDisputeInsert,
  PaymentDisputeRow,
  PaymentReconciliationInsert,
  PaymentReconciliationRow,
  PlatformAutomationRunInsert,
  PlatformAutomationRunRow,
  PlatformFounderSignalActionInsert,
  PlatformFounderSignalActionRow,
  CompanyPaymentAccountInsert,
  CompanyPaymentAccountRow,
  CompanyBillingAccountInsert,
  CompanyBillingAccountRow,
  CompanySubscriptionInsert,
  CompanySubscriptionRow,
  SubscriptionEventLedgerInsert,
  SubscriptionEventLedgerRow,
  SubscriptionDunningNoticeInsert,
  SubscriptionDunningNoticeRow,
  SaasTrialReminderInsert,
  SaasTrialReminderRow,
  InvoicePaymentTokenInsert,
  InvoicePaymentTokenRow,
  InvoicePaymentTokenUpdate,
  InvoiceRow,
  InvoiceUpdate,
  ServiceItemInsert,
  ServiceItemRow,
  ServiceItemUpdate,
  JobInsert,
  JobRow,
  JobUpdate,
  LeadActivityInsert,
  LeadActivityRow,
  LeadInsert,
  LeadRow,
  JobActivityInsert,
  JobActivityRow,
  JobAttachmentInsert,
  JobAttachmentRow,
  JobMaterialInsert,
  JobMaterialRow,
  MembershipActivityInsert,
  MembershipActivityRow,
  ProfileInsert,
  ProfileRow,
  ProfileUpdate,
  TimeActivityInsert,
  TimeActivityRow,
  TimeEntryInsert,
  TimeEntryRow,
  TimeEntryUpdate,
  NotificationInsert,
  NotificationRow,
  NotificationUpdate,
  WorkflowReminderInsert,
  WorkflowReminderRow,
  WorkflowReminderUpdate,
  AlphaTrackerItemInsert,
  AlphaTrackerItemRow,
  AlphaTrackerItemUpdate,
  DesignLabThemeInsert,
  DesignLabThemeRow,
  DesignLabThemeUpdate,
  BetaFeedbackReportInsert,
  BetaFeedbackReportRow,
  TimeClockEntryInsert,
  TimeClockEntryRow,
  TimeClockEntryUpdate,
  NetworkPartnerInsert,
  NetworkPartnerRow,
  NetworkPartnerUpdate,
  NetworkInviteInsert,
  NetworkInviteRow,
  NetworkInviteUpdate,
  NetworkProfileInsert,
  NetworkProfileRow,
  NetworkProfileUpdate,
  NetworkReferralInsert,
  NetworkReferralRow,
  NetworkReferralUpdate,
  NetworkHelpRequestInsert,
  NetworkHelpRequestRow,
  NetworkHelpRequestUpdate,
  NetworkHelpOfferInsert,
  NetworkHelpOfferRow,
  NetworkHelpOfferUpdate,
} from "./core-tables";
import type { Json } from "./enums";

export type Database = {
  public: {
    Tables: {
      companies: {
        Row: CompanyRow;
        Insert: CompanyInsert;
        Update: CompanyUpdate;
        Relationships: [];
      };
      profiles: {
        Row: ProfileRow;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [
          {
            foreignKeyName: "profiles_default_company_id_fkey";
            columns: ["default_company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      company_memberships: {
        Row: CompanyMembershipRow;
        Insert: CompanyMembershipInsert;
        Update: CompanyMembershipUpdate;
        Relationships: [
          {
            foreignKeyName: "company_memberships_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_memberships_reports_to_member_id_fkey";
            columns: ["reports_to_member_id"];
            isOneToOne: false;
            referencedRelation: "company_memberships";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      alpha_tracker_items: {
        Row: AlphaTrackerItemRow;
        Insert: AlphaTrackerItemInsert;
        Update: AlphaTrackerItemUpdate;
        Relationships: [
          {
            foreignKeyName: "alpha_tracker_items_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "alpha_tracker_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      design_lab_themes: {
        Row: DesignLabThemeRow;
        Insert: DesignLabThemeInsert;
        Update: DesignLabThemeUpdate;
        Relationships: [
          {
            foreignKeyName: "design_lab_themes_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "design_lab_themes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      beta_feedback_reports: {
        Row: BetaFeedbackReportRow;
        Insert: BetaFeedbackReportInsert;
        Update: Partial<BetaFeedbackReportInsert>;
        Relationships: [
          {
            foreignKeyName: "beta_feedback_reports_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      membership_activities: {
        Row: MembershipActivityRow;
        Insert: MembershipActivityInsert;
        Update: Partial<MembershipActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "membership_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "membership_activities_membership_id_fkey";
            columns: ["membership_id"];
            isOneToOne: false;
            referencedRelation: "company_memberships";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "membership_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: CustomerRow;
        Insert: CustomerInsert;
        Update: CustomerUpdate;
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_activities: {
        Row: CustomerActivityRow;
        Insert: CustomerActivityInsert;
        Update: Partial<CustomerActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "customer_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_activities_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_equipment: {
        Row: CustomerEquipmentRow;
        Insert: CustomerEquipmentInsert;
        Update: CustomerEquipmentUpdate;
        Relationships: [
          {
            foreignKeyName: "customer_equipment_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_equipment_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_equipment_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_activities: {
        Row: LeadActivityRow;
        Insert: LeadActivityInsert;
        Update: Partial<LeadActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "lead_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_activities_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_activities_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: LeadRow;
        Insert: LeadInsert;
        Update: Partial<LeadInsert>;
        Relationships: [
          {
            foreignKeyName: "leads_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_assigned_user_id_fkey";
            columns: ["assigned_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_converted_customer_id_fkey";
            columns: ["converted_customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      network_profiles: {
        Row: NetworkProfileRow;
        Insert: NetworkProfileInsert;
        Update: NetworkProfileUpdate;
        Relationships: [
          {
            foreignKeyName: "network_profiles_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: true;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      network_partners: {
        Row: NetworkPartnerRow;
        Insert: NetworkPartnerInsert;
        Update: NetworkPartnerUpdate;
        Relationships: [
          {
            foreignKeyName: "network_partners_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_partners_linked_company_id_fkey";
            columns: ["linked_company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      network_invites: {
        Row: NetworkInviteRow;
        Insert: NetworkInviteInsert;
        Update: NetworkInviteUpdate;
        Relationships: [
          {
            foreignKeyName: "network_invites_source_company_id_fkey";
            columns: ["source_company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_invites_source_user_id_fkey";
            columns: ["source_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_invites_accepted_company_id_fkey";
            columns: ["accepted_company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_invites_accepted_user_id_fkey";
            columns: ["accepted_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      network_referrals: {
        Row: NetworkReferralRow;
        Insert: NetworkReferralInsert;
        Update: NetworkReferralUpdate;
        Relationships: [
          {
            foreignKeyName: "network_referrals_source_company_id_fkey";
            columns: ["source_company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_referrals_target_company_id_fkey";
            columns: ["target_company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_referrals_source_user_id_fkey";
            columns: ["source_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_referrals_target_lead_id_fkey";
            columns: ["target_lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_referrals_source_network_profile_id_fkey";
            columns: ["source_network_profile_id"];
            isOneToOne: false;
            referencedRelation: "network_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_referrals_target_network_profile_id_fkey";
            columns: ["target_network_profile_id"];
            isOneToOne: false;
            referencedRelation: "network_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      network_help_requests: {
        Row: NetworkHelpRequestRow;
        Insert: NetworkHelpRequestInsert;
        Update: NetworkHelpRequestUpdate;
        Relationships: [
          {
            foreignKeyName: "network_help_requests_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_help_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_help_requests_filled_referral_id_fkey";
            columns: ["filled_referral_id"];
            isOneToOne: false;
            referencedRelation: "network_referrals";
            referencedColumns: ["id"];
          },
        ];
      };
      network_help_offers: {
        Row: NetworkHelpOfferRow;
        Insert: NetworkHelpOfferInsert;
        Update: NetworkHelpOfferUpdate;
        Relationships: [
          {
            foreignKeyName: "network_help_offers_help_request_id_fkey";
            columns: ["help_request_id"];
            isOneToOne: false;
            referencedRelation: "network_help_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_help_offers_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "network_help_offers_offered_by_fkey";
            columns: ["offered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: JobRow;
        Insert: JobInsert;
        Update: JobUpdate;
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_assigned_technician_id_fkey";
            columns: ["assigned_technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      dispatch_assignments: {
        Row: DispatchAssignmentRow;
        Insert: DispatchAssignmentInsert;
        Update: DispatchAssignmentUpdate;
        Relationships: [
          {
            foreignKeyName: "dispatch_assignments_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dispatch_assignments_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dispatch_assignments_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      job_activities: {
        Row: JobActivityRow;
        Insert: JobActivityInsert;
        Update: Partial<JobActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "job_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_activities_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      job_attachments: {
        Row: JobAttachmentRow;
        Insert: JobAttachmentInsert;
        Update: Partial<JobAttachmentInsert>;
        Relationships: [
          {
            foreignKeyName: "job_attachments_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_attachments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_attachments_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_attachments_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      job_materials: {
        Row: JobMaterialRow;
        Insert: JobMaterialInsert;
        Update: Partial<JobMaterialInsert>;
        Relationships: [
          {
            foreignKeyName: "job_materials_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_materials_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_materials_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_materials_service_item_id_fkey";
            columns: ["service_item_id"];
            isOneToOne: false;
            referencedRelation: "service_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_materials_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: ExpenseRow;
        Insert: ExpenseInsert;
        Update: ExpenseUpdate;
        Relationships: [
          {
            foreignKeyName: "expenses_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_activities: {
        Row: ExpenseActivityRow;
        Insert: ExpenseActivityInsert;
        Update: Partial<ExpenseActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "expense_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_activities_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      billing_signatures: {
        Row: BillingSignatureRow;
        Insert: BillingSignatureInsert;
        Update: BillingSignatureUpdate;
        Relationships: [
          {
            foreignKeyName: "billing_signatures_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "billing_signatures_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      estimates: {
        Row: EstimateRow;
        Insert: EstimateInsert;
        Update: EstimateUpdate;
        Relationships: [
          {
            foreignKeyName: "estimates_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimates_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimates_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      estimate_line_items: {
        Row: EstimateLineItemRow;
        Insert: EstimateLineItemInsert;
        Update: Partial<EstimateLineItemInsert>;
        Relationships: [
          {
            foreignKeyName: "estimate_line_items_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimate_line_items_estimate_id_fkey";
            columns: ["estimate_id"];
            isOneToOne: false;
            referencedRelation: "estimates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimate_line_items_service_item_id_fkey";
            columns: ["service_item_id"];
            isOneToOne: false;
            referencedRelation: "service_items";
            referencedColumns: ["id"];
          },
        ];
      };
      service_items: {
        Row: ServiceItemRow;
        Insert: ServiceItemInsert;
        Update: ServiceItemUpdate;
        Relationships: [
          {
            foreignKeyName: "service_items_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      estimate_approval_tokens: {
        Row: EstimateApprovalTokenRow;
        Insert: EstimateApprovalTokenInsert;
        Update: EstimateApprovalTokenUpdate;
        Relationships: [
          {
            foreignKeyName: "estimate_approval_tokens_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimate_approval_tokens_estimate_id_fkey";
            columns: ["estimate_id"];
            isOneToOne: false;
            referencedRelation: "estimates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimate_approval_tokens_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      estimate_activities: {
        Row: EstimateActivityRow;
        Insert: EstimateActivityInsert;
        Update: Partial<EstimateActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "estimate_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimate_activities_estimate_id_fkey";
            columns: ["estimate_id"];
            isOneToOne: false;
            referencedRelation: "estimates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "estimate_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: InvoiceRow;
        Insert: InvoiceInsert;
        Update: InvoiceUpdate;
        Relationships: [
          {
            foreignKeyName: "invoices_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_estimate_id_fkey";
            columns: ["estimate_id"];
            isOneToOne: false;
            referencedRelation: "estimates";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_line_items: {
        Row: InvoiceLineItemRow;
        Insert: InvoiceLineItemInsert;
        Update: Partial<InvoiceLineItemInsert>;
        Relationships: [
          {
            foreignKeyName: "invoice_line_items_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_line_items_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_line_items_service_item_id_fkey";
            columns: ["service_item_id"];
            isOneToOne: false;
            referencedRelation: "service_items";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_activities: {
        Row: InvoiceActivityRow;
        Insert: InvoiceActivityInsert;
        Update: Partial<InvoiceActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "invoice_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_activities_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_payments: {
        Row: InvoicePaymentRow;
        Insert: InvoicePaymentInsert;
        Update: Partial<InvoicePaymentInsert>;
        Relationships: [
          {
            foreignKeyName: "invoice_payments_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_provider_events: {
        Row: PaymentProviderEventRow;
        Insert: PaymentProviderEventInsert;
        Update: Partial<PaymentProviderEventInsert>;
        Relationships: [
          {
            foreignKeyName: "payment_provider_events_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_attempts: {
        Row: PaymentAttemptRow;
        Insert: PaymentAttemptInsert;
        Update: Partial<PaymentAttemptInsert>;
        Relationships: [
          {
            foreignKeyName: "payment_attempts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_attempts_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_reconciliations: {
        Row: PaymentReconciliationRow;
        Insert: PaymentReconciliationInsert;
        Update: Partial<PaymentReconciliationInsert>;
        Relationships: [
          {
            foreignKeyName: "payment_reconciliations_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_reconciliations_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_reconciliations_payment_attempt_id_fkey";
            columns: ["payment_attempt_id"];
            isOneToOne: false;
            referencedRelation: "payment_attempts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_reconciliations_provider_event_id_fkey";
            columns: ["provider_event_id"];
            isOneToOne: true;
            referencedRelation: "payment_provider_events";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_disputes: {
        Row: PaymentDisputeRow;
        Insert: PaymentDisputeInsert;
        Update: Partial<PaymentDisputeInsert>;
        Relationships: [
          {
            foreignKeyName: "payment_disputes_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_disputes_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_disputes_invoice_payment_id_fkey";
            columns: ["invoice_payment_id"];
            isOneToOne: false;
            referencedRelation: "invoice_payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_disputes_payment_attempt_id_fkey";
            columns: ["payment_attempt_id"];
            isOneToOne: false;
            referencedRelation: "payment_attempts";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_automation_runs: {
        Row: PlatformAutomationRunRow;
        Insert: PlatformAutomationRunInsert;
        Update: Partial<PlatformAutomationRunInsert>;
        Relationships: [];
      };
      platform_founder_signal_actions: {
        Row: PlatformFounderSignalActionRow;
        Insert: PlatformFounderSignalActionInsert;
        Update: Partial<PlatformFounderSignalActionInsert>;
        Relationships: [
          {
            foreignKeyName: "platform_founder_signal_actions_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      company_payment_accounts: {
        Row: CompanyPaymentAccountRow;
        Insert: CompanyPaymentAccountInsert;
        Update: Partial<CompanyPaymentAccountInsert>;
        Relationships: [
          {
            foreignKeyName: "company_payment_accounts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      company_billing_accounts: {
        Row: CompanyBillingAccountRow;
        Insert: CompanyBillingAccountInsert;
        Update: Partial<CompanyBillingAccountInsert>;
        Relationships: [
          {
            foreignKeyName: "company_billing_accounts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: true;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      company_subscriptions: {
        Row: CompanySubscriptionRow;
        Insert: CompanySubscriptionInsert;
        Update: Partial<CompanySubscriptionInsert>;
        Relationships: [
          {
            foreignKeyName: "company_subscriptions_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: true;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_subscriptions_billing_account_id_fkey";
            columns: ["billing_account_id"];
            isOneToOne: false;
            referencedRelation: "company_billing_accounts";
            referencedColumns: ["id"];
          },
        ];
      };
      // subscription_dunning_notices: migration 199. Per-event idempotency
      // record for the payment-failed email (launch audit H8). service_role only.
      subscription_dunning_notices: {
        Row: SubscriptionDunningNoticeRow;
        Insert: SubscriptionDunningNoticeInsert;
        Update: Partial<SubscriptionDunningNoticeInsert>;
        Relationships: [
          {
            foreignKeyName: "subscription_dunning_notices_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      subscription_event_ledger: {
        Row: SubscriptionEventLedgerRow;
        Insert: SubscriptionEventLedgerInsert;
        Update: Partial<SubscriptionEventLedgerInsert>;
        Relationships: [
          {
            foreignKeyName: "subscription_event_ledger_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      // web_analytics_events: migration 202 — first-party analytics. Service
      // role only; written by /api/analytics/collect and the signup action,
      // read through platform_web_analytics_summary.
      web_analytics_events: {
        Row: {
          id: number;
          occurred_at: string;
          event_name: "pageview" | "page_engaged" | "signup_started" | "signup_completed" | "cta_click" | "video_play" | "calculator_used" | "template_download" | "results_email_requested" | "boss_share";
          /** Migration 209: which video / calculator / template / button. */
          event_label: string | null;
          /** 217: page_engaged only, visible milliseconds. */
          engaged_ms: number | null;
          path: string;
          referrer_host: string | null;
          channel: string;
          utm_source: string | null;
          utm_medium: string | null;
          utm_campaign: string | null;
          utm_content: string | null;
          utm_term: string | null;
          visitor_hash: string;
          session_hash: string | null;
          device: string;
          is_returning: boolean | null;
          user_id: string | null;
          dedupe_key: string;
        };
        Insert: {
          id?: never;
          occurred_at?: string;
          event_name: "pageview" | "page_engaged" | "signup_started" | "signup_completed" | "cta_click" | "video_play" | "calculator_used" | "template_download" | "results_email_requested" | "boss_share";
          event_label?: string | null;
          engaged_ms?: number | null;
          path: string;
          referrer_host?: string | null;
          channel?: string;
          utm_source?: string | null;
          utm_medium?: string | null;
          utm_campaign?: string | null;
          utm_content?: string | null;
          utm_term?: string | null;
          visitor_hash: string;
          session_hash?: string | null;
          device?: string;
          is_returning?: boolean | null;
          user_id?: string | null;
          dedupe_key: string;
        };
        Update: Partial<{
          event_name: "pageview" | "page_engaged" | "signup_started" | "signup_completed" | "cta_click" | "video_play" | "calculator_used" | "template_download" | "results_email_requested" | "boss_share";
          path: string;
        }>;
        Relationships: [];
      };
      // resource_email_subscribers: migration 209 — people who ticked "send me
      // new tools" on a free calculator. Double opt-in. Service role only.
      resource_email_subscribers: {
        Row: {
          id: string;
          email: string;
          status: "pending" | "confirmed" | "unsubscribed";
          source: string;
          consent_text: string;
          created_at: string;
          last_requested_at: string;
          confirmed_at: string | null;
          unsubscribed_at: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          status?: "pending" | "confirmed" | "unsubscribed";
          source: string;
          consent_text: string;
          created_at?: string;
          last_requested_at?: string;
          confirmed_at?: string | null;
          unsubscribed_at?: string | null;
        };
        Update: Partial<{
          status: "pending" | "confirmed" | "unsubscribed";
          source: string;
          consent_text: string;
          last_requested_at: string;
          confirmed_at: string | null;
          unsubscribed_at: string | null;
        }>;
        Relationships: [];
      };
      // directory_listings / directory_listing_reports: migration 210 — the
      // public contractor directory. Service role only; public pages read
      // through the directory_* functions, which never return contact_email.
      directory_listings: {
        Row: {
          id: string;
          slug: string;
          business_name: string;
          trade_type: string;
          city: string;
          state: string;
          postal_code: string | null;
          service_area: string;
          phone: string;
          website: string | null;
          description: string;
          accepts_sub_work: boolean;
          contact_email: string;
          status: "pending_email" | "pending_review" | "published" | "rejected" | "removed";
          pending_changes: Record<string, unknown> | null;
          consent_text: string;
          email_confirmed_at: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          review_note: string | null;
          published_at: string | null;
          removed_at: string | null;
          // Migration 211: the linked Altair workspace, and whether it is active.
          claimed_company_id: string | null;
          claimed_at: string | null;
          member_active: boolean;
          // Migration 214: optional details, approved images, the waiting
          // image set, and the monthly numbers email preference.
          services: string[];
          hours: Record<string, unknown> | null;
          license_number: string | null;
          license_state: string | null;
          insured: boolean | null;
          emergency_service: boolean | null;
          year_founded: number | null;
          service_radius_miles: number | null;
          languages: string[];
          logo_path: string | null;
          photo_paths: string[];
          pending_media: Record<string, unknown> | null;
          stats_email_opt_out: boolean;
          stats_email_opt_out_at: string | null;
          source: "self_listed" | "added_with_permission";
          permission_given_by: string | null;
          permission_given_at: string | null;
          permission_note: string | null;
          added_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          business_name: string;
          trade_type: string;
          city: string;
          state: string;
          postal_code?: string | null;
          service_area?: string;
          phone: string;
          website?: string | null;
          description: string;
          accepts_sub_work?: boolean;
          services?: string[];
          hours?: Record<string, unknown> | null;
          license_number?: string | null;
          license_state?: string | null;
          insured?: boolean | null;
          emergency_service?: boolean | null;
          year_founded?: number | null;
          service_radius_miles?: number | null;
          languages?: string[];
          source?: "self_listed" | "added_with_permission";
          permission_given_by?: string | null;
          permission_given_at?: string | null;
          permission_note?: string | null;
          added_by?: string | null;
          contact_email: string;
          status?: "pending_email" | "pending_review" | "published" | "rejected" | "removed";
          pending_changes?: Record<string, unknown> | null;
          consent_text: string;
          email_confirmed_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          review_note?: string | null;
          published_at?: string | null;
          removed_at?: string | null;
        };
        Update: Partial<{
          slug: string;
          business_name: string;
          trade_type: string;
          city: string;
          state: string;
          postal_code: string | null;
          service_area: string;
          phone: string;
          website: string | null;
          description: string;
          accepts_sub_work: boolean;
          status: "pending_email" | "pending_review" | "published" | "rejected" | "removed";
          pending_changes: Record<string, unknown> | null;
          consent_text: string;
          email_confirmed_at: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          review_note: string | null;
          published_at: string | null;
          removed_at: string | null;
          claimed_company_id: string | null;
          claimed_at: string | null;
          member_active: boolean;
          services: string[];
          hours: Record<string, unknown> | null;
          license_number: string | null;
          license_state: string | null;
          insured: boolean | null;
          emergency_service: boolean | null;
          year_founded: number | null;
          service_radius_miles: number | null;
          languages: string[];
          logo_path: string | null;
          photo_paths: string[];
          pending_media: Record<string, unknown> | null;
          stats_email_opt_out: boolean;
          stats_email_opt_out_at: string | null;
          source: "self_listed" | "added_with_permission";
          permission_given_by: string | null;
          permission_given_at: string | null;
          permission_note: string | null;
          added_by: string | null;
        }>;
        Relationships: [];
      };
      // Migration 214: listing owners' numbers, per listing per UTC day.
      // Counts only. Service role only.
      directory_listing_daily_stats: {
        Row: {
          listing_id: string;
          day: string;
          views: number;
          calls: number;
          website_taps: number;
          directions_taps: number;
        };
        Insert: {
          listing_id: string;
          day: string;
          views?: number;
          calls?: number;
          website_taps?: number;
          directions_taps?: number;
        };
        Update: Partial<{ views: number; calls: number; website_taps: number; directions_taps: number }>;
        Relationships: [];
      };
      // Migration 214: which months of numbers were emailed to which listing.
      directory_stats_emails: {
        Row: { listing_id: string; month: string; outcome: "claimed" | "sent" | "skipped" | "failed"; created_at: string };
        Insert: { listing_id: string; month: string; outcome?: "claimed" | "sent" | "skipped" | "failed" };
        Update: Partial<{ outcome: "claimed" | "sent" | "skipped" | "failed" }>;
        Relationships: [];
      };
      // accounting_*: migration 222 — the QuickBooks Online connection. The
      // connection is owner/admin read; the secrets are service role only;
      // sync records are billing-role read. All written by the service role
      // after an application check (lib/accounting).
      accounting_connections: {
        Row: {
          id: string;
          company_id: string;
          provider: "quickbooks_online";
          environment: "sandbox" | "production";
          realm_id: string;
          external_company_name: string | null;
          status: "setup" | "active" | "reauth_required" | "disconnected";
          start_mode: "from_today" | "from_today_with_open" | null;
          started_at: string | null;
          income_account_ref: string | null;
          income_account_name: string | null;
          deposit_account_ref: string | null;
          deposit_account_name: string | null;
          tax_mode: "automated" | "manual" | "none" | null;
          manual_tax_code_ref: string | null;
          manual_tax_code_name: string | null;
          custom_doc_numbers: boolean | null;
          general_item_ref: string | null;
          sync_lock_until: string | null;
          last_sync_at: string | null;
          connected_by: string | null;
          connected_at: string;
          disconnected_by: string | null;
          disconnected_at: string | null;
          previous_realm_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          provider: "quickbooks_online";
          environment: "sandbox" | "production";
          realm_id: string;
          external_company_name?: string | null;
          status?: "setup" | "active" | "reauth_required" | "disconnected";
          start_mode?: "from_today" | "from_today_with_open" | null;
          started_at?: string | null;
          income_account_ref?: string | null;
          income_account_name?: string | null;
          deposit_account_ref?: string | null;
          deposit_account_name?: string | null;
          tax_mode?: "automated" | "manual" | "none" | null;
          manual_tax_code_ref?: string | null;
          manual_tax_code_name?: string | null;
          custom_doc_numbers?: boolean | null;
          general_item_ref?: string | null;
          sync_lock_until?: string | null;
          last_sync_at?: string | null;
          connected_by?: string | null;
          connected_at?: string;
          disconnected_by?: string | null;
          disconnected_at?: string | null;
          previous_realm_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["accounting_connections"]["Insert"]>;
        Relationships: [];
      };
      accounting_connection_secrets: {
        Row: {
          connection_id: string;
          company_id: string;
          access_token_ciphertext: string;
          access_token_expires_at: string;
          refresh_token_ciphertext: string;
          refresh_token_expires_at: string | null;
          refresh_lock_until: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          connection_id: string;
          company_id: string;
          access_token_ciphertext: string;
          access_token_expires_at: string;
          refresh_token_ciphertext: string;
          refresh_token_expires_at?: string | null;
          refresh_lock_until?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["accounting_connection_secrets"]["Insert"]>;
        Relationships: [];
      };
      accounting_sync_records: {
        Row: {
          id: string;
          company_id: string;
          connection_id: string;
          entity_type: "customer" | "item" | "invoice" | "payment";
          local_id: string;
          remote_id: string | null;
          remote_sync_token: string | null;
          state: "pending" | "sent" | "attention" | "skipped";
          sent_fingerprint: string | null;
          attention_code: string | null;
          attention_detail: Json;
          attention_at: string | null;
          handled_at: string | null;
          attempts: number;
          next_attempt_at: string | null;
          last_attempt_at: string | null;
          last_intuit_tid: string | null;
          sent_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          connection_id: string;
          entity_type: "customer" | "item" | "invoice" | "payment";
          local_id: string;
          remote_id?: string | null;
          remote_sync_token?: string | null;
          state?: "pending" | "sent" | "attention" | "skipped";
          sent_fingerprint?: string | null;
          attention_code?: string | null;
          attention_detail?: Json;
          attention_at?: string | null;
          handled_at?: string | null;
          attempts?: number;
          next_attempt_at?: string | null;
          last_attempt_at?: string | null;
          last_intuit_tid?: string | null;
          sent_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["accounting_sync_records"]["Insert"]>;
        Relationships: [];
      };
      // calendar_feed_tokens: migration 223 — private calendar links. Service role
      // only (no grant to anon or authenticated); read and written only by
      // lib/calendar/feeds.ts after an application check.
      calendar_feed_tokens: {
        Row: {
          id: string;
          company_id: string;
          user_id: string;
          scope: "mine" | "all" | "technician";
          technician_id: string | null;
          token_hash: string;
          token_ciphertext: string;
          created_at: string;
          updated_at: string;
          revoked_at: string | null;
          last_fetched_at: string | null;
        };
        Insert: {
          id?: string;
          company_id: string;
          user_id: string;
          scope: "mine" | "all" | "technician";
          technician_id?: string | null;
          token_hash: string;
          token_ciphertext: string;
          revoked_at?: string | null;
          last_fetched_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["calendar_feed_tokens"]["Insert"]>;
        Relationships: [];
      };
      // website_forms: migration 232 — Website Form (a shop's own website
      // sends requests in as leads). Service role only; read and written only
      // by lib/website-forms/forms.ts after an application check.
      website_forms: {
        Row: {
          company_id: string;
          public_key: string;
          enabled: boolean;
          allowed_origins: string[];
          created_by: string | null;
          created_at: string;
          updated_at: string;
          last_received_at: string | null;
          received_count: number;
        };
        Insert: {
          company_id: string;
          public_key: string;
          enabled?: boolean;
          allowed_origins?: string[];
          created_by?: string | null;
          last_received_at?: string | null;
          received_count?: number;
        };
        Update: Partial<Database["public"]["Tables"]["website_forms"]["Insert"]>;
        Relationships: [];
      };
      // google_calendar_*: migration 226 — "Connect Google Calendar", instant
      // one-way sync. All four are service role only (no grant to anon or
      // authenticated); read and written only by lib/google-calendar/ after an
      // application check.
      google_calendar_connections: {
        Row: {
          id: string;
          company_id: string;
          user_id: string;
          status: "setup" | "active" | "reauth_required" | "disconnected";
          scope: "mine" | "all" | "technician";
          technician_id: string | null;
          google_calendar_id: string | null;
          calendar_name: string | null;
          connected_email: string | null;
          calendar_recreated_at: string | null;
          sync_lock_until: string | null;
          last_synced_at: string | null;
          last_error_code: string | null;
          last_error_at: string | null;
          connected_at: string;
          disconnected_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          user_id: string;
          status?: "setup" | "active" | "reauth_required" | "disconnected";
          scope?: "mine" | "all" | "technician";
          technician_id?: string | null;
          google_calendar_id?: string | null;
          calendar_name?: string | null;
          connected_email?: string | null;
          calendar_recreated_at?: string | null;
          sync_lock_until?: string | null;
          last_synced_at?: string | null;
          last_error_code?: string | null;
          last_error_at?: string | null;
          connected_at?: string;
          disconnected_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["google_calendar_connections"]["Insert"]>;
        Relationships: [];
      };
      google_calendar_connection_secrets: {
        Row: {
          connection_id: string;
          company_id: string;
          access_token_ciphertext: string;
          access_token_expires_at: string;
          refresh_token_ciphertext: string;
          refresh_token_expires_at: string | null;
          refresh_lock_until: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          connection_id: string;
          company_id: string;
          access_token_ciphertext: string;
          access_token_expires_at: string;
          refresh_token_ciphertext: string;
          refresh_token_expires_at?: string | null;
          refresh_lock_until?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["google_calendar_connection_secrets"]["Insert"]>;
        Relationships: [];
      };
      google_calendar_events: {
        Row: {
          connection_id: string;
          company_id: string;
          job_id: string;
          google_event_id: string;
          content_hash: string;
          sent_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          connection_id: string;
          company_id: string;
          job_id: string;
          google_event_id: string;
          content_hash: string;
          sent_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["google_calendar_events"]["Insert"]>;
        Relationships: [];
      };
      google_calendar_sync_queue: {
        Row: {
          connection_id: string;
          company_id: string;
          job_id: string;
          force: boolean;
          queued_at: string;
          state: "pending" | "attention";
          attempts: number;
          next_attempt_at: string;
          last_error_code: string | null;
          attention_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          connection_id: string;
          company_id: string;
          job_id: string;
          force?: boolean;
          queued_at?: string;
          state?: "pending" | "attention";
          attempts?: number;
          next_attempt_at?: string;
          last_error_code?: string | null;
          attention_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["google_calendar_sync_queue"]["Insert"]>;
        Relationships: [];
      };
      // company_business_numbers: migration 218 — one row per company with the
      // numbers the owner prices from. Owner/admin read (RLS); written by the
      // service role after an application check. Cents and percent.
      company_business_numbers: {
        Row: {
          company_id: string;
          labor_rate_cents: number | null;
          after_hours_multiplier: number | null;
          service_call_fee_cents: number | null;
          service_call_credited: boolean;
          parts_markup_percent: number | null;
          average_wage_cents: number | null;
          payroll_burden_percent: number | null;
          billed_hours_per_week: number | null;
          unbilled_hours_per_week: number | null;
          technician_count: number | null;
          monthly_overhead_cents: number | null;
          target_net_margin_percent: number | null;
          average_job_revenue_cents: number | null;
          job_variable_cost_percent: number | null;
          setup_steps: Json;
          setup_completed_at: string | null;
          setup_dismissed_at: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          company_id: string;
          labor_rate_cents?: number | null;
          after_hours_multiplier?: number | null;
          service_call_fee_cents?: number | null;
          service_call_credited?: boolean;
          parts_markup_percent?: number | null;
          average_wage_cents?: number | null;
          payroll_burden_percent?: number | null;
          billed_hours_per_week?: number | null;
          unbilled_hours_per_week?: number | null;
          technician_count?: number | null;
          monthly_overhead_cents?: number | null;
          target_net_margin_percent?: number | null;
          average_job_revenue_cents?: number | null;
          job_variable_cost_percent?: number | null;
          setup_steps?: Json;
          setup_completed_at?: string | null;
          setup_dismissed_at?: string | null;
          updated_by?: string | null;
        };
        Update: Partial<{
          labor_rate_cents: number | null;
          after_hours_multiplier: number | null;
          service_call_fee_cents: number | null;
          service_call_credited: boolean;
          parts_markup_percent: number | null;
          average_wage_cents: number | null;
          payroll_burden_percent: number | null;
          billed_hours_per_week: number | null;
          unbilled_hours_per_week: number | null;
          technician_count: number | null;
          monthly_overhead_cents: number | null;
          target_net_margin_percent: number | null;
          average_job_revenue_cents: number | null;
          job_variable_cost_percent: number | null;
          setup_steps: Json;
          setup_completed_at: string | null;
          setup_dismissed_at: string | null;
          updated_by: string | null;
        }>;
        Relationships: [];
      };
      // company_review_settings, review_requests, review_request_opt_outs:
      // migration 224 — automatic Google review requests after a paid
      // invoice. Owner/admin read; written by the service role after an
      // application check (lib/review-requests).
      company_review_settings: {
        Row: {
          company_id: string;
          google_review_url: string | null;
          enabled: boolean;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          company_id: string;
          google_review_url?: string | null;
          enabled?: boolean;
          updated_by?: string | null;
        };
        Update: Partial<{
          google_review_url: string | null;
          enabled: boolean;
          updated_by: string | null;
        }>;
        Relationships: [];
      };
      review_requests: {
        Row: {
          id: string;
          company_id: string;
          customer_id: string;
          invoice_id: string;
          status: "sending" | "sent" | "skipped" | "failed";
          reason:
            | "no_email"
            | "opted_out"
            | "asked_recently"
            | "not_configured"
            | "email_unavailable"
            | "send_failed"
            | null;
          sent_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          customer_id: string;
          invoice_id: string;
          status: "sending" | "sent" | "skipped" | "failed";
          reason?:
            | "no_email"
            | "opted_out"
            | "asked_recently"
            | "not_configured"
            | "email_unavailable"
            | "send_failed"
            | null;
          sent_at?: string | null;
        };
        Update: Partial<{
          status: "sending" | "sent" | "skipped" | "failed";
          reason:
            | "no_email"
            | "opted_out"
            | "asked_recently"
            | "not_configured"
            | "email_unavailable"
            | "send_failed"
            | null;
          sent_at: string | null;
        }>;
        Relationships: [];
      };
      review_request_opt_outs: {
        Row: {
          id: string;
          company_id: string;
          customer_id: string;
          source: "email_link";
          opted_out_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          customer_id: string;
          source?: "email_link";
          opted_out_at?: string;
        };
        Update: Partial<{ opted_out_at: string }>;
        Relationships: [];
      };
      // affiliate_applications: migration 213 — applications to the affiliate
      // program and the owner's decision on each. Service role only; every
      // column is private.
      affiliate_applications: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          business_name: string;
          partner_type: string;
          audience_url: string;
          linkedin_url: string | null;
          audience_size: string;
          audience_description: string;
          promotion_plan: string;
          existing_partnerships: string;
          state: string;
          rules_text: string;
          status: "new" | "approved" | "declined";
          partner_code: string | null;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          email: string;
          business_name: string;
          partner_type: string;
          audience_url: string;
          linkedin_url?: string | null;
          audience_size: string;
          audience_description: string;
          promotion_plan: string;
          existing_partnerships?: string;
          state: string;
          rules_text: string;
          status?: "new" | "approved" | "declined";
          partner_code?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
        };
        Update: Partial<{
          full_name: string;
          business_name: string;
          partner_type: string;
          audience_url: string;
          linkedin_url: string | null;
          audience_size: string;
          audience_description: string;
          promotion_plan: string;
          existing_partnerships: string;
          state: string;
          rules_text: string;
          status: "new" | "approved" | "declined";
          partner_code: string | null;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
        }>;
        Relationships: [];
      };
      // platform_cost_bills, platform_costs: migration 225 — Company costs
      // (what it costs to run the platform itself). Service role only, after
      // a platform admin check. Money is whole cents.
      platform_cost_bills: {
        Row: {
          id: string;
          paid_to: string;
          category: string;
          amount_cents: number;
          cadence: "monthly" | "yearly";
          starts_on: string;
          note: string | null;
          cancelled_on: string | null;
          filled_through: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          paid_to: string;
          category: string;
          amount_cents: number;
          cadence: "monthly" | "yearly";
          starts_on: string;
          note?: string | null;
          cancelled_on?: string | null;
          filled_through?: string | null;
          created_by?: string | null;
        };
        Update: Partial<{
          paid_to: string;
          category: string;
          amount_cents: number;
          note: string | null;
          cancelled_on: string | null;
          filled_through: string | null;
        }>;
        Relationships: [];
      };
      platform_costs: {
        Row: {
          id: string;
          bill_id: string | null;
          period: string | null;
          paid_on: string;
          paid_to: string;
          category: string;
          amount_cents: number;
          amount_overridden: boolean;
          note: string | null;
          skipped: boolean;
          receipt_path: string | null;
          receipt_name: string | null;
          receipt_mime_type: string | null;
          receipt_size_bytes: number | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bill_id?: string | null;
          period?: string | null;
          paid_on: string;
          paid_to: string;
          category: string;
          amount_cents: number;
          amount_overridden?: boolean;
          note?: string | null;
          skipped?: boolean;
          receipt_path?: string | null;
          receipt_name?: string | null;
          receipt_mime_type?: string | null;
          receipt_size_bytes?: number | null;
          created_by?: string | null;
        };
        Update: Partial<{
          paid_on: string;
          paid_to: string;
          category: string;
          amount_cents: number;
          amount_overridden: boolean;
          note: string | null;
          skipped: boolean;
          receipt_path: string | null;
          receipt_name: string | null;
          receipt_mime_type: string | null;
          receipt_size_bytes: number | null;
        }>;
        Relationships: [];
      };
      directory_listing_reports: {
        Row: {
          id: string;
          listing_id: string;
          reason: "wrong_details" | "closed" | "not_a_real_business" | "offensive" | "other";
          note: string;
          status: "open" | "resolved";
          created_at: string;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          listing_id: string;
          reason: "wrong_details" | "closed" | "not_a_real_business" | "offensive" | "other";
          note?: string;
          status?: "open" | "resolved";
        };
        Update: Partial<{
          status: "open" | "resolved";
          resolved_at: string | null;
        }>;
        Relationships: [];
      };
      // directory_quote_requests: migration 216 — a quote or sub-work request
      // sent from a listing page. Visitor contact details: service role only.
      directory_quote_requests: {
        Row: {
          id: string;
          listing_id: string;
          kind: "customer" | "sub";
          sender_name: string;
          sender_phone: string;
          sender_email: string | null;
          sender_company: string | null;
          place: string;
          timing: string;
          details: string;
          status: "sent" | "not_sent";
          lead_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          listing_id: string;
          kind: "customer" | "sub";
          sender_name: string;
          sender_phone: string;
          sender_email?: string | null;
          sender_company?: string | null;
          place?: string;
          timing?: string;
          details: string;
          status?: "sent" | "not_sent";
          lead_id?: string | null;
        };
        Update: Partial<{
          status: "sent" | "not_sent";
          lead_id: string | null;
        }>;
        Relationships: [];
      };
      // web_analytics_internal_visitors: migration 206 — the owner's own
      // browsers (HMAC of the analytics browser id), left out of every website
      // figure. Service role only.
      web_analytics_internal_visitors: {
        Row: {
          visitor_hash: string;
          reason: "platform_admin" | "internal_account" | "manual" | "automated";
          first_marked_at: string;
          last_marked_at: string;
        };
        Insert: {
          visitor_hash: string;
          reason?: "platform_admin" | "internal_account" | "manual" | "automated";
          first_marked_at?: string;
          last_marked_at?: string;
        };
        Update: Partial<{
          reason: "platform_admin" | "internal_account" | "manual" | "automated";
          last_marked_at: string;
        }>;
        Relationships: [];
      };
      saas_trial_reminders: {
        Row: SaasTrialReminderRow;
        Insert: SaasTrialReminderInsert;
        Update: Partial<SaasTrialReminderInsert>;
        Relationships: [
          {
            foreignKeyName: "saas_trial_reminders_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_payment_tokens: {
        Row: InvoicePaymentTokenRow;
        Insert: InvoicePaymentTokenInsert;
        Update: InvoicePaymentTokenUpdate;
        Relationships: [
          {
            foreignKeyName: "invoice_payment_tokens_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_payment_tokens_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_payment_tokens_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      time_entries: {
        Row: TimeEntryRow;
        Insert: TimeEntryInsert;
        Update: TimeEntryUpdate;
        Relationships: [
          {
            foreignKeyName: "time_entries_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_entries_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_entries_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      time_clock_entries: {
        Row: TimeClockEntryRow;
        Insert: TimeClockEntryInsert;
        Update: TimeClockEntryUpdate;
        Relationships: [
          {
            foreignKeyName: "time_clock_entries_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_clock_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      time_activities: {
        Row: TimeActivityRow;
        Insert: TimeActivityInsert;
        Update: Partial<TimeActivityInsert>;
        Relationships: [
          {
            foreignKeyName: "time_activities_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_activities_time_entry_id_fkey";
            columns: ["time_entry_id"];
            isOneToOne: false;
            referencedRelation: "time_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_activities_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_activities_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_activities_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_reminders: {
        Row: WorkflowReminderRow;
        Insert: WorkflowReminderInsert;
        Update: WorkflowReminderUpdate;
        Relationships: [
          {
            foreignKeyName: "workflow_reminders_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: NotificationRow;
        Insert: NotificationInsert;
        Update: NotificationUpdate;
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      bootstrap_company_for_new_user: {
        Args: {
          p_company_name: string;
          p_trade?: string | null;
        };
        Returns: string;
      };
      list_active_member_user_ids_by_roles: {
        Args: {
          p_company_id: string;
          p_roles: CompanyMembershipRow["role"][];
        };
        Returns: string[];
      };
      assign_job_to_technician: {
        Args: {
          p_company_id: string;
          p_job_id: string;
          p_technician_id: string;
        };
        Returns: Json;
      };
      finalize_job_dispatch_assignments: {
        Args: {
          p_company_id: string;
          p_job_id: string;
          p_final_status: DispatchAssignmentRow["status"];
        };
        Returns: undefined;
      };
      transition_job_workflow_status: {
        Args: {
          p_company_id: string;
          p_job_id: string;
          p_from_status: JobRow["status"];
          p_action_id: string;
          p_completion_notes?: string | null;
          p_follow_up_notes?: string | null;
        };
        Returns: undefined;
      };
      close_time_entry: {
        Args: {
          p_company_id: string;
          p_entry_id: string;
          p_ended_at: string;
          p_notes?: string | null;
          p_update_notes?: boolean;
        };
        Returns: TimeEntryRow;
      };
      create_time_entry: {
        Args: {
          p_company_id: string;
          p_entry_type: TimeEntryRow["entry_type"];
          p_job_id?: string | null;
          p_notes?: string | null;
        };
        Returns: TimeEntryRow;
      };
      // check_and_record_ai_request / record_ai_usage: migration 155 — wire
      // into Database types on next gen types run.
      check_and_record_ai_request: {
        Args: {
          p_company_id: string;
          p_feature: string;
          p_cooldown_seconds: number;
          p_window_seconds: number;
          p_window_limit: number;
          p_default_monthly_token_ceiling: number;
        };
        Returns: Json;
      };
      record_ai_usage: {
        Args: {
          p_company_id: string;
          p_feature: string;
          p_model: string | null;
          p_prompt_tokens: number;
          p_completion_tokens: number;
        };
        Returns: undefined;
      };
      // get_company_dashboard_aggregates: migration 151 — wire into Database
      // types on next gen types run. Returns a jsonb envelope; the caller
      // (lib/database/queries/dashboard-aggregates.ts) coerces every field
      // defensively because PostgREST serializes numeric inconsistently.
      get_company_dashboard_aggregates: {
        Args: {
          p_company_id: string;
          p_reference?: string;
        };
        Returns: Json;
      };
      // get_company_lead_pipeline_metrics: migration 160 — wire into Database
      // types on next gen types run. Returns a jsonb envelope of counts only;
      // the rates are derived in shared/lib/leads/lead-metrics.ts.
      get_company_lead_pipeline_metrics: {
        Args: {
          p_company_id: string;
          p_follow_up_cutoff: string;
        };
        Returns: Json;
      };
      // get_company_document_queue_metrics: migration 161 — wire into
      // Database types on next gen types run. Returns a jsonb envelope of
      // per-queue counts and sums for invoices and estimates.
      get_company_document_queue_metrics: {
        Args: {
          p_company_id: string;
        };
        Returns: Json;
      };
      // get_company_operations_summary: migration 166 — wire into Database
      // types on next gen types run. Returns a jsonb envelope of the dashboard
      // operations-summary counts and sums, plus candidate counts for the
      // sections that must stay in TypeScript.
      get_company_operations_summary: {
        Args: {
          p_company_id: string;
        };
        Returns: Json;
      };
      // get_company_dashboard_lists: migration 167 — wire into Database types
      // on next gen types run. Returns the dashboard's card lists bounded by
      // p_limit, with the two business thresholds passed in so they stay
      // defined once, in TypeScript.
      get_company_dashboard_lists: {
        Args: {
          p_company_id: string;
          p_reference: string;
          p_follow_up_days: number;
          p_recovery_days: number;
          p_limit: number;
        };
        Returns: Json;
      };
      // get_company_job_completeness_summary: migration 168 — wire into
      // Database types on next gen types run. The structural half of job
      // profitability, counted in SQL; the money half stays in TypeScript.
      get_company_job_completeness_summary: {
        Args: {
          p_company_id: string;
          p_reference: string;
          p_stalled_days: number;
          p_limit: number;
        };
        Returns: Json;
      };
      // Company deletion lifecycle: migration 175 — wire into Database types
      // on next gen types run. Requesting and cancelling are customer actions;
      // claim/progress/finish are operator machinery and service_role only.
      request_company_deletion: {
        Args: {
          p_company_id: string;
          p_confirmation: string;
          p_grace_days: number;
        };
        Returns: Json;
      };
      cancel_company_deletion: {
        Args: { p_company_id: string };
        Returns: Json;
      };
      claim_company_deletion: {
        Args: { p_company_id: string };
        Returns: Json;
      };
      record_company_deletion_progress: {
        Args: { p_company_id: string; p_progress: Json };
        Returns: undefined;
      };
      finish_company_deletion: {
        Args: {
          p_company_id: string;
          p_status: string;
          p_failure_reason: string | null;
        };
        Returns: undefined;
      };
      // record_security_audit_event: migration 174 — wire into Database types
      // on next gen types run. Writes one authentication/security event.
      // Hashes only; no address, email or token reaches it. service_role only.
      record_security_audit_event: {
        Args: {
          p_event_type: string;
          p_outcome: string;
          p_user_id: string | null;
          p_company_id: string | null;
          p_subject_hash: string | null;
          p_address_hash: string | null;
          p_reason: string | null;
          p_metadata: Json;
        };
        Returns: string;
      };
      // sweep_security_audit_events: migration 174. Retention sweep; not
      // scheduled, because the retention period is a policy decision.
      sweep_security_audit_events: {
        Args: { p_retain_days: number };
        Returns: number;
      };
      // check_public_request_rate_limit: migration 173 — wire into Database
      // types on next gen types run. Advances one durable counter atomically
      // and returns the post-update decision. service_role only.
      check_public_request_rate_limit: {
        Args: {
          p_scope: string;
          p_dimension: string;
          p_subject_hash: string;
          p_window_seconds: number;
          p_limit: number;
        };
        Returns: Json;
      };
      // sweep_public_request_rate_limits: migration 173. Removes counters that
      // can no longer affect a decision.
      sweep_public_request_rate_limits: {
        Args: { p_older_than_hours: number };
        Returns: number;
      };
      // export_boundary: migration 178 — wire into Database types on next gen
      // types run. The database clock, so the workspace export draws its
      // boundary with the same clock that stamps created_at rather than the
      // application host's, which was measured running ahead of it.
      export_boundary: {
        Args: Record<string, never>;
        Returns: string;
      };
      // get_company_operational_inconsistencies: migration 172 — wire into
      // Database types on next gen types run. Whole-tenant counts for the
      // data-integrity scan plus a bounded page of offending jobs carrying the
      // facts the shipped detector needs to rebuild its entries.
      get_company_operational_inconsistencies: {
        Args: {
          p_company_id: string;
          p_limit: number;
          p_offset: number;
        };
        Returns: Json;
      };
      // get_company_payment_ledger_totals: migration 171 — wire into Database
      // types on next gen types run. Count and sum over the payment ledger,
      // optionally windowed; null bounds mean all time.
      get_company_payment_ledger_totals: {
        Args: {
          p_company_id: string;
          p_start_date: string | null;
          p_end_date: string | null;
        };
        Returns: Json;
      };
      // get_company_reports_summary: migration 169 — wire into Database types
      // on next gen types run. Every scalar, group and top-N the reports page
      // needs, with the aging reference date and the follow-up cutoff passed in
      // so the time-zone rules stay defined once, in TypeScript.
      // Migration 221 adds p_time_zone (default 'UTC'): the zone a timestamp
      // is turned into a calendar day in. Before 221 the function has eight
      // arguments and a nine-argument call is answered PGRST202.
      get_company_reports_summary: {
        Args: {
          p_company_id: string;
          p_start_date: string;
          p_end_date: string;
          p_prev_start_date: string;
          p_prev_end_date: string;
          p_today: string;
          p_follow_up_cutoff: string;
          p_limit: number;
          p_time_zone?: string;
        };
        Returns: Json;
      };
      // get_company_report_daily_series: migration 170 — wire into Database
      // types on next gen types run. Per-DAY totals for the four charts and the
      // sparklines, so the bucketing rules stay in TypeScript.
      // Migration 220 adds p_time_zone (default 'UTC'): the zone a timestamp
      // is turned into a calendar day in. Before 220 the function has three
      // arguments and a four-argument call is answered PGRST202.
      get_company_report_daily_series: {
        Args: {
          p_company_id: string;
          p_start_date: string;
          p_end_date: string;
          p_time_zone?: string;
        };
        Returns: Json;
      };
      // get_company_job_completeness_counters: migration 168. Per-job raw
      // counters, for the differential only — the application does not call it.
      get_company_job_completeness_counters: {
        Args: {
          p_company_id: string;
          p_offset: number;
          p_limit: number;
        };
        Returns: {
          job_id: string;
          job_status: string;
          active_invoice_count: number | string;
          materials_missing_unit_cost: number | string;
          pending_expense_count: number | string;
          rejected_expense_count: number | string;
          materials_expense_count: number | string;
          expenses_missing_amount: number | string;
          open_labor_entry_count: number | string;
        }[];
      };
      // directory_*: migration 210 — service_role only. The public directory's
      // only read path: public columns of published listings, as jsonb.
      directory_search_listings: {
        Args: {
          p_trade?: string | null;
          p_state?: string | null;
          p_place?: string | null;
          p_sub_only?: boolean;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: unknown;
      };
      directory_public_listing: {
        Args: { p_slug: string };
        Returns: unknown;
      };
      directory_published_paths: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      // Migration 214: place-and-trade counts of published listings, and the
      // counter behind listing owners' numbers. Service role only.
      directory_facets: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      directory_record_listing_event: {
        Args: { p_slug: string; p_event: string };
        Returns: boolean;
      };
      // platform_web_analytics_engagement: migration 209 — service_role only.
      // Counts of deliberate visitor actions by event and label; one jsonb
      // array, parsed defensively by lib/database/services/platform-analytics.ts.
      platform_web_analytics_engagement: {
        Args: { p_from: string; p_to: string };
        Returns: unknown;
      };
      // platform_web_analytics_summary: migration 202, replaced by 206 (owner's
      // browsers excluded, session detail, optional p_tz) — service_role only.
      // Returns one jsonb document; shape parsed defensively by
      // lib/database/services/platform-analytics.ts.
      platform_web_analytics_summary: {
        Args: { p_from: string; p_to: string; p_tz?: string };
        Returns: unknown;
      };
      // sweep_web_analytics_events: migration 203 — service_role only. Deletes
      // one batch of expired rows, oldest first; returns the count.
      sweep_web_analytics_events: {
        Args: { p_retain_months: number; p_batch_size?: number };
        Returns: number;
      };
      // get_platform_company_rollups: migration 164 — wire into Database types
      // on next gen types run. Granted to service_role ONLY: it deliberately
      // crosses tenants, which nothing reachable from a user session may do.
      // bigint columns arrive as strings; the caller coerces.
      get_platform_company_rollups: {
        Args: Record<string, never>;
        Returns: {
          company_id: string;
          job_count: number | string;
          customer_count: number | string;
          estimate_count: number | string;
          invoice_count: number | string;
          real_job_count: number | string;
          real_customer_count: number | string;
          real_estimate_count: number | string;
          real_invoice_count: number | string;
          payment_count: number | string;
          max_job_updated_at: string | null;
          max_job_activity_at: string | null;
          first_invoice_at: string | null;
        }[];
      };
      // allocate_company_document_number: migration 148 — wire into Database
      // types on next gen types run. Returns bigint; PostgREST may serialize
      // that as a JSON number or a string, so the caller
      // (lib/database/queries/document-numbers.ts) parses defensively.
      allocate_company_document_number: {
        Args: {
          p_company_id: string;
          p_document_type: "job" | "estimate" | "invoice" | "expense";
        };
        Returns: number;
      };
      /** @deprecated migration 148 — shim over allocate_company_document_number. */
      generate_expense_number: {
        Args: {
          p_company_id: string;
        };
        Returns: string;
      };
      get_public_estimate_approval_view: {
        Args: {
          p_raw_token: string;
        };
        Returns: Json;
      };
      get_public_invoice_payment_view: {
        Args: {
          p_raw_token: string;
        };
        Returns: Json;
      };
      record_invoice_payment_atomic: {
        Args: {
          p_company_id: string;
          p_invoice_id: string;
          p_amount: number;
          p_payment_method: string;
          p_payment_date: string;
          p_reference?: string | null;
          p_notes?: string | null;
          p_expected_updated_at?: string | null;
          p_idempotency_key?: string | null;
          p_source?: string;
          p_provider?: string | null;
          p_provider_checkout_session_id?: string | null;
          p_provider_payment_id?: string | null;
          p_provider_metadata?: Json;
        };
        Returns: Json;
      };
      record_payment_reconciliation_atomic: {
        Args: {
          p_company_id: string;
          p_invoice_id: string;
          p_payment_attempt_id: string;
          p_provider_event_id: string;
          p_provider_checkout_session_id: string;
          p_captured_amount: number;
          p_reason_code: string;
          p_provider?: string;
          p_provider_payment_id?: string | null;
          p_currency?: string;
        };
        Returns: Json;
      };
      get_public_network_invite_preview: {
        Args: {
          p_raw_token: string;
        };
        Returns: Json;
      };
      accept_network_invite: {
        Args: {
          p_raw_token: string;
          p_accepted_company_id: string;
          p_accepted_user_id: string;
          p_signup_email: string;
        };
        Returns: Json;
      };
      accept_incoming_network_invite: {
        Args: {
          p_invite_id: string;
          p_accepted_company_id: string;
        };
        Returns: Json;
      };
      list_incoming_network_invites_for_user: {
        Args: {
          p_active_company_id: string;
        };
        Returns: Json;
      };
      repair_accepted_invite_partner_links_for_company: {
        Args: {
          p_company_id: string;
        };
        Returns: number;
      };
      remove_linked_network_partner: {
        Args: {
          p_company_id: string;
          p_linked_company_id: string;
        };
        Returns: NetworkPartnerRow;
      };
      rotate_network_invite_token: {
        Args: {
          p_invite_id: string;
          p_source_company_id: string;
          p_new_token_hash: string;
        };
        Returns: boolean;
      };
      update_received_network_referral_status: {
        Args: {
          p_referral_id: string;
          p_target_company_id: string;
          p_status: NetworkReferralRow["status"];
          p_decline_reason?: string | null;
        };
        Returns: NetworkReferralRow;
      };
      sync_network_referral_job_completion: {
        Args: {
          p_job_id: string;
          p_target_company_id: string;
        };
        Returns: NetworkReferralRow | null;
      };
      get_network_referral_trust_stats: {
        Args: {
          p_profile_ids: string[];
        };
        Returns: {
          profile_id: string;
          referrals_handled: number;
          accepted_count: number;
          declined_count: number;
          won_count: number;
          median_response_seconds: number | null;
          response_samples: number;
        }[];
      };
      get_nearby_network_profiles: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_miles: number;
          p_exclude_company_id?: string | null;
        };
        Returns: {
          id: string;
          company_id: string;
          distance_miles: number;
        }[];
      };
      accept_network_help_offer: {
        Args: {
          p_help_request_id: string;
          p_offer_id: string;
          p_acting_company_id: string;
          p_referral_id: string;
        };
        Returns: NetworkHelpRequestRow;
      };
      expire_stale_network_help_requests: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      sync_network_referral_outcome_for_lead: {
        Args: {
          p_lead_id: string;
          p_target_company_id: string;
          p_new_status: Extract<
            NetworkReferralRow["status"],
            "converted" | "won" | "lost"
          >;
        };
        Returns: NetworkReferralRow | null;
      };
      upsert_linked_network_partner: {
        Args: {
          p_company_id: string;
          p_linked_company_id: string;
          p_partner_company_name: string;
          p_trade_type: string;
          p_service_area?: string;
          p_city?: string;
          p_state?: string;
        };
        Returns: NetworkPartnerRow;
      };
      submit_public_estimate_approval: {
        Args: {
          p_raw_token: string;
          p_signer_name: string;
          p_signature_data: string;
          p_authorized: boolean;
        };
        Returns: Json;
      };
      clear_company_demo_data: {
        Args: {
          p_company_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      company_role: CompanyMembershipRow["role"];
      membership_status: CompanyMembershipRow["status"];
      membership_activity_type: MembershipActivityRow["event_type"];
      company_status: CompanyRow["status"];
      customer_status: CustomerRow["status"];
      customer_activity_type: CustomerActivityRow["event_type"];
      job_status: JobRow["status"];
      job_priority: JobRow["priority"];
      dispatch_assignment_status: DispatchAssignmentRow["status"];
      job_activity_type: JobActivityRow["event_type"];
      estimate_status: EstimateRow["status"];
      estimate_activity_type: EstimateActivityRow["event_type"];
      invoice_status: InvoiceRow["status"];
      invoice_activity_type: InvoiceActivityRow["event_type"];
      invoice_payment_method: InvoicePaymentRow["payment_method"];
      payment_attempt_status: PaymentAttemptRow["status"];
      expense_status: ExpenseRow["status"];
      expense_category: ExpenseRow["category"];
      expense_payment_method: ExpenseRow["payment_method"];
      receipt_status: ExpenseRow["receipt_status"];
      expense_activity_type: ExpenseActivityRow["event_type"];
      time_entry_type: TimeEntryRow["entry_type"];
      time_activity_type: TimeActivityRow["event_type"];
      notification_type: NotificationRow["type"];
      notification_entity_type: NotificationRow["entity_type"];
      alpha_tracker_type: AlphaTrackerItemRow["type"];
      alpha_tracker_severity: AlphaTrackerItemRow["severity"];
      alpha_tracker_status: AlphaTrackerItemRow["status"];
      alpha_tracker_device: AlphaTrackerItemRow["device"];
      network_referral_urgency: NetworkReferralRow["urgency"];
      network_referral_status: NetworkReferralRow["status"];
      network_invite_status: NetworkInviteRow["status"];
    };
    CompositeTypes: Record<string, never>;
  };
};

/**
 * Replace this file with generated types after running:
 * npx supabase gen types typescript --project-id <id> > lib/database/types/database.ts
 */
