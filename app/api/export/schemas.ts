// Re-export only to avoid odd tree-shaking in route handlers.
// We keep `auditFileSchemaPlaceholder` as a direct alias to `auditFileSchema`
// from `lib/ai/audit.ts` (imported late to avoid cycles).

export { auditFileSchema as auditFileSchemaPlaceholder } from "@/lib/ai/audit";
export {
  activityFileSchema,
  integrationsFileSchema,
  physicalStoresMonthFileSchema,
} from "@/lib/state/types";
