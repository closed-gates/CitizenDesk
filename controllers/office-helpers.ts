// Browser-safe re-exports of pure office formatting and distance helpers for views.
// Kept separate from controllers/offices.ts so client components never pull in server/DB modules.
export {
  externalDirectionsUrl,
  formatDistanceKm,
  hasCompleteHours,
  rankOfficesByDistance,
  WEEKDAYS,
} from "@/models/office-rules";
