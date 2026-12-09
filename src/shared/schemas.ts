/**
 * Single source of truth for Zod runtime schemas and inferred TypeScript types.
 * @module shared/schemas
 */

import { z } from "zod";
import {
  MAX_ID_LENGTH,
  MAX_LLM_FIELD_CHARS,
  MAX_NOTES_LENGTH,
  MAX_SURGE_MULTIPLIER,
  MIN_SURGE_MULTIPLIER,
} from "./constants.js";

export const RiskTierSchema = z.enum(["critical", "warning", "healthy"]);
export type RiskTier = z.infer<typeof RiskTierSchema>;

export const ExpiryActionSchema = z.enum([
  "redistribute",
  "prioritize_dispensing",
  "flag_disposal",
]);
export type ExpiryAction = z.infer<typeof ExpiryActionSchema>;

export const ProcurementStatusSchema = z.enum([
  "solved_via_redistribution",
  "requires_external_procurement",
]);
export type ProcurementStatus = z.infer<typeof ProcurementStatusSchema>;

export const FacilitySchema = z.object({
  facility_id: z.string(),
  name: z.string(),
  region: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  cold_chain_capable: z.boolean(),
  catchment_population: z.number().int(),
});
export type Facility = z.infer<typeof FacilitySchema>;

export const MedicineSchema = z.object({
  medicine_id: z.string(),
  name: z.string(),
  generic_name: z.string(),
  unit_cost_usd: z.number(),
  requires_cold_chain: z.boolean(),
  supplier_lead_time_days: z.number().int(),
  safety_stock_days: z.number().int(),
});
export type Medicine = z.infer<typeof MedicineSchema>;

export const InventoryBatchSchema = z.object({
  batch_id: z.string(),
  facility_id: z.string(),
  medicine_id: z.string(),
  quantity: z.number().int(),
  expiry_date: z.string(),
});
export type InventoryBatch = z.infer<typeof InventoryBatchSchema>;

export const StockForecastSchema = z.object({
  facility_id: z.string(),
  facility_name: z.string(),
  medicine_id: z.string(),
  medicine_name: z.string(),
  current_stock: z.number().int(),
  daily_burn_rate: z.number(),
  recent_7d_avg: z.number(),
  prior_23d_avg: z.number(),
  surge_pct: z.number(),
  days_remaining: z.number(),
  risk_tier: RiskTierSchema,
  projected_stockout_date: z.string(),
  history_30d: z.array(z.number()),
  forecast_14d: z.array(z.number()),
});
export type StockForecast = z.infer<typeof StockForecastSchema>;

export const ExpiryRiskItemSchema = z.object({
  batch_id: z.string(),
  facility_id: z.string(),
  facility_name: z.string(),
  medicine_id: z.string(),
  medicine_name: z.string(),
  quantity: z.number().int(),
  expiry_date: z.string(),
  days_until_expiry: z.number().int(),
  projected_depletion_days: z.number(),
  at_risk_units: z.number().int(),
  value_at_risk_usd: z.number(),
  recommended_action: ExpiryActionSchema,
  rationale: z.string(),
});
export type ExpiryRiskItem = z.infer<typeof ExpiryRiskItemSchema>;

export const TransferProposalSchema = z.object({
  proposal_id: z.string(),
  source_facility_id: z.string(),
  source_facility_name: z.string(),
  dest_facility_id: z.string(),
  dest_facility_name: z.string(),
  medicine_id: z.string(),
  medicine_name: z.string(),
  batch_id: z.string(),
  quantity: z.number().int(),
  distance_km: z.number(),
  eta_hours: z.number(),
  cold_chain_ok: z.boolean(),
  safety_stock_ok: z.boolean(),
  donor_post_transfer_days: z.number(),
  recipient_pre_days: z.number(),
  recipient_post_days: z.number(),
  expiry_waste_saved_units: z.number().int(),
  cost_saved_usd: z.number(),
  status: z.enum(["pending", "approved", "rejected"]),
  ai_rationale: z.string(),
});
export type TransferProposal = z.infer<typeof TransferProposalSchema>;

export const ProcurementRecommendationSchema = z.object({
  facility_id: z.string(),
  facility_name: z.string(),
  medicine_id: z.string(),
  medicine_name: z.string(),
  current_stock: z.number().int(),
  daily_burn_rate: z.number(),
  supplier_lead_time_days: z.number().int(),
  safety_stock_units: z.number().int(),
  reorder_point_units: z.number().int(),
  incoming_transfer_units: z.number().int(),
  recommended_po_units: z.number().int(),
  estimated_po_cost_usd: z.number(),
  status: ProcurementStatusSchema,
  lead_time_warning: z.string(),
});
export type ProcurementRecommendation = z.infer<typeof ProcurementRecommendationSchema>;

export const DecisionExplanationSchema = z.object({
  target_id: z.string(),
  headline: z.string().min(1).max(MAX_LLM_FIELD_CHARS),
  why_occurring: z.string().min(1).max(MAX_LLM_FIELD_CHARS),
  affected_scope: z.string().min(1).max(MAX_LLM_FIELD_CHARS),
  recommended_action: z.string().min(1).max(MAX_LLM_FIELD_CHARS),
  expected_impact: z.string().min(1).max(MAX_LLM_FIELD_CHARS),
  source: z.enum(["deterministic_engine", "external_llm"]),
});
export type DecisionExplanation = z.infer<typeof DecisionExplanationSchema>;

export const KpiSummarySchema = z.object({
  active_stockout_risks: z.number().int(),
  critical_count: z.number().int(),
  warning_count: z.number().int(),
  units_at_risk_of_expiry: z.number().int(),
  value_at_risk_usd: z.number(),
  pending_transfer_proposals: z.number().int(),
  approved_transfers_count: z.number().int(),
  estimated_cost_saved_usd: z.number(),
});
export type KpiSummary = z.infer<typeof KpiSummarySchema>;

export const SurgeStateSchema = z.object({
  facility_id: z.string(),
  medicine_id: z.string(),
  multiplier: z.number(),
});
export type SurgeState = z.infer<typeof SurgeStateSchema>;

export const RecentImpactSchema = z.object({
  proposal_id: z.string(),
  summary: z.string(),
  before_active_risks: z.number().int(),
  after_active_risks: z.number().int(),
  before_expiry_units: z.number().int(),
  after_expiry_units: z.number().int(),
  recipient_pre_days: z.number(),
  recipient_post_days: z.number(),
  cost_saved_usd: z.number(),
});
export type RecentImpact = z.infer<typeof RecentImpactSchema>;

export const DashboardSnapshotSchema = z.object({
  baseline_date: z.string(),
  kpis: KpiSummarySchema,
  surge: SurgeStateSchema,
  facilities: z.array(FacilitySchema),
  medicines: z.array(MedicineSchema),
  forecasts: z.array(StockForecastSchema),
  batches: z.array(InventoryBatchSchema),
  expiry_watchlist: z.array(ExpiryRiskItemSchema),
  transfer_proposals: z.array(TransferProposalSchema),
  procurement_plan: z.array(ProcurementRecommendationSchema),
  explanations: z.record(z.string(), DecisionExplanationSchema),
  recent_impact: RecentImpactSchema.nullable(),
});
export type DashboardSnapshot = z.infer<typeof DashboardSnapshotSchema>;

export const TransferActionRequestSchema = z.object({
  proposal_id: z.string().trim().min(1).max(MAX_ID_LENGTH),
});
export type TransferActionRequest = z.infer<typeof TransferActionRequestSchema>;

export const SurgeRequestSchema = z.object({
  facility_id: z.string().trim().min(1).max(MAX_ID_LENGTH),
  medicine_id: z.string().trim().min(1).max(MAX_ID_LENGTH),
  multiplier: z.number().finite().min(MIN_SURGE_MULTIPLIER).max(MAX_SURGE_MULTIPLIER),
});
export type SurgeRequest = z.infer<typeof SurgeRequestSchema>;

export const ExplainRequestSchema = z.object({
  target_id: z.string().trim().min(1).max(MAX_ID_LENGTH),
  use_llm: z.boolean().optional().default(false),
  user_note: z.string().max(MAX_NOTES_LENGTH).optional().default(""),
});
export type ExplainRequest = z.infer<typeof ExplainRequestSchema>;
