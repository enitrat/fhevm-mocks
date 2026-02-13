import { createSmithers } from "smithers-orchestrator";

import { ResearchSchema } from "./components/Research.schema.js";
import { ImplementSchema } from "./components/Implement.schema.js";
import { ValidateSchema } from "./components/Validate.schema.js";
import { ReviewSchema } from "./components/Review.schema.js";
import { ReviewFixSchema } from "./components/ReviewFix.schema.js";
import { FinalReviewSchema } from "./components/FinalReview.schema.js";
import { PassTrackerSchema } from "./components/PassTracker.schema.js";

export const { smithers, tables } = createSmithers({
  research: ResearchSchema,
  implement: ImplementSchema,
  validate: ValidateSchema,
  reviewClaude: ReviewSchema,
  reviewCodex: ReviewSchema,
  reviewFix: ReviewFixSchema,
  finalReview: FinalReviewSchema,
  passTracker: PassTrackerSchema,
});
