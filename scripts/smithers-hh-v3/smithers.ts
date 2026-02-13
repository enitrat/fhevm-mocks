import { createSmithers } from "smithers-orchestrator";

import {
  contextSchema,
  implementSchema,
  testSchema,
  reviewSchema,
  reviewFixSchema,
  reviewResponseSchema,
  refactorSchema,
  researchSchema,
  finalReviewSchema,
  passTrackerSchema,
} from "./schemas.js";

export const { smithers, tables } = createSmithers({
  context: contextSchema,
  implement: implementSchema,
  test: testSchema,
  review: reviewSchema,
  reviewFix: reviewFixSchema,
  reviewResponse: reviewResponseSchema,
  refactor: refactorSchema,
  research: researchSchema,
  finalReview: finalReviewSchema,
  passTracker: passTrackerSchema,
});
