import fs from "node:fs";
import path from "node:path";
import { Workflow, Sequence, Ralph, Task } from "smithers-orchestrator";

import { smithers, tables } from "./smithers.js";
import { implementer } from "./agents.js";
import {
  PHASES,
  MAX_PASSES,
  SKIP_PHASES,
  MAX_ITERATIONS_PER_PASS,
  REPO_ROOT,
} from "./config.js";
import {
  Research,
  Implement,
  Validate,
  Review,
  ReviewFix,
  FinalReview,
} from "./components/index.js";
import { PassTrackerSchema } from "./components/PassTracker.schema.js";

// ── Load PRD ───────────────────────────────────────────────────────────────

const prdPath = path.resolve(import.meta.dirname, "prompts/prd.md");
const prdContent = fs.readFileSync(prdPath, "utf-8");

// ── Workflow ───────────────────────────────────────────────────────────────

export default smithers((ctx) => {
  // ── Gather latest outputs for loop control ───────────────────────────────

  const finalReviews = PHASES.map((phase) =>
    ctx.outputMaybe("finalReview", { nodeId: `${phase.id}:final-review` }),
  );

  const allPhasesComplete = PHASES.every((phase, i) => {
    if (SKIP_PHASES.has(phase.id)) return true;
    return finalReviews[i]?.readyToMoveOn ?? false;
  });

  // Track current pass from passTracker (0-indexed: 0 before first pass)
  const passTracker = ctx.outputMaybe("passTracker", { nodeId: "pass-tracker" });
  const currentPass = passTracker?.totalIterations ?? 0;
  const done = currentPass >= MAX_PASSES || allPhasesComplete;

  return (
    <Workflow name="hardhat-v3-migration">
      <Ralph
        until={done}
        maxIterations={MAX_PASSES * MAX_ITERATIONS_PER_PASS}
        onMaxReached="return-last"
      >
        <Sequence>
        {PHASES.map((phase, phaseIdx) => {
          const { id, name } = phase;
          const isPhaseSkipped = SKIP_PHASES.has(id);
          const isPhaseComplete = finalReviews[phaseIdx]?.readyToMoveOn ?? false;

          // ── Phase-scoped outputs ──────────────────────────────────────

          const latestResearch = ctx.outputMaybe("research", {
            nodeId: `${id}:research`,
          });
          const latestImplement = ctx.outputMaybe("implement", {
            nodeId: `${id}:implement`,
          });
          const latestValidate = ctx.outputMaybe("validate", {
            nodeId: `${id}:validate`,
          });
          const latestReviewClaude = ctx.outputMaybe("reviewClaude", {
            nodeId: `${id}:review-claude`,
          });
          const latestReviewCodex = ctx.outputMaybe("reviewCodex", {
            nodeId: `${id}:review-codex`,
          });
          const latestReviewFix = ctx.outputMaybe("reviewFix", {
            nodeId: `${id}:review-fix`,
          });
          const latestFinalReview = finalReviews[phaseIdx];

          const claudeApproved = latestReviewClaude?.approved ?? false;
          const codexApproved = latestReviewCodex?.approved ?? false;
          const allApproved = claudeApproved && codexApproved;

          // ── Collect issues for ReviewFix ──────────────────────────────

          const claudeIssues = latestReviewClaude?.issues;
          const codexIssues = latestReviewCodex?.issues;

          // ── Build previous-pass feedback ──────────────────────────────

          const previousIssues = [
            ...(claudeIssues ?? []),
            ...(codexIssues ?? []),
          ]
            .filter((i) => i.severity === "critical" || i.severity === "major")
            .map(
              (i) =>
                `[${i.severity}] ${i.file}: ${i.description}`,
            )
            .join("\n");

          const failingTests =
            latestValidate && !latestValidate.testsPass
              ? latestValidate.testOutput
              : undefined;

          // ── Phase 1 has a different pipeline (research-only) ──────────

          if (id === "phase-1-research") {
            return (
              <Sequence
                //@ts-expect-error - key is not a valid prop for Sequence
                key={id}
                skipIf={isPhaseComplete || isPhaseSkipped}
              >
                <Research
                  id={`${id}:research`}
                  phase={name}
                  prdContent={prdContent}
                  previousFeedback={latestFinalReview?.reasoning}
                />

                <FinalReview
                  id={`${id}:final-review`}
                  phase={name}
                  pass={currentPass + 1}
                  maxPasses={MAX_PASSES}
                  implementSummary={latestResearch?.summary}
                  buildPass={true}
                  typecheckPass={true}
                  testsPass={true}
                  claudeApproved={true}
                  codexApproved={true}
                  claudeSummary="Research phase — no code review needed"
                  codexSummary="Research phase — no code review needed"
                />
              </Sequence>
            );
          }

          // ── Phases 2-3: full pipeline ─────────────────────────────────

          // Get migration spec from phase 1
          const researchOutput = ctx.outputMaybe("research", {
            nodeId: "phase-1-research:research",
          });
          const migrationSpec = researchOutput?.migrationSpecWritten;

          return (
            <Sequence
              //@ts-expect-error - key is not a valid prop for Sequence
              key={id}
              skipIf={isPhaseComplete || isPhaseSkipped}
            >
              <Implement
                id={`${id}:implement`}
                phase={name}
                pass={currentPass + 1}
                migrationSpec={migrationSpec}
                areasToAddress={latestFinalReview?.remainingIssues}
                previousSummary={latestImplement?.summary}
                previousIssues={previousIssues || undefined}
                finalReviewFeedback={latestFinalReview?.reasoning}
                failingTests={failingTests}
                reviewFixSummary={latestReviewFix?.summary}
              />

              <Validate
                id={`${id}:validate`}
                phase={name}
                filesCreated={latestImplement?.filesCreated}
                filesModified={latestImplement?.filesModified}
              />

              <Review
                idClaude={`${id}:review-claude`}
                idCodex={`${id}:review-codex`}
                phase={name}
                pass={currentPass + 1}
                filesCreated={latestImplement?.filesCreated}
                filesModified={latestImplement?.filesModified}
                implementSummary={latestImplement?.summary}
                buildPass={latestValidate?.buildPass}
                typecheckPass={latestValidate?.typecheckPass}
                testsPass={latestValidate?.testsPass}
              />

              <ReviewFix
                id={`${id}:review-fix`}
                phase={name}
                claudeIssues={claudeIssues}
                codexIssues={codexIssues}
                claudeSummary={latestReviewClaude?.summary}
                codexSummary={latestReviewCodex?.summary}
                buildPass={latestValidate?.buildPass}
                typecheckPass={latestValidate?.typecheckPass}
                testsPass={latestValidate?.testsPass}
                allApproved={allApproved}
              />

              <FinalReview
                id={`${id}:final-review`}
                phase={name}
                pass={currentPass + 1}
                maxPasses={MAX_PASSES}
                implementSummary={latestImplement?.summary}
                buildPass={latestValidate?.buildPass}
                typecheckPass={latestValidate?.typecheckPass}
                testsPass={latestValidate?.testsPass}
                claudeApproved={claudeApproved}
                codexApproved={codexApproved}
                claudeSummary={latestReviewClaude?.summary}
                codexSummary={latestReviewCodex?.summary}
                reviewFixSummary={latestReviewFix?.summary}
              />
            </Sequence>
          );
        })}

        {/* ── Pass tracker ────────────────────────────────────────────── */}
        <Task
          id="pass-tracker"
          agent={implementer}
          outputSchema={PassTrackerSchema}
          output={tables.passTracker}
        >
          {`Record pass ${currentPass + 1} completion. Phases run: ${PHASES.filter((p) => !SKIP_PHASES.has(p.id)).map((p) => p.id).join(", ")}. Phases complete: ${PHASES.filter((_, i) => finalReviews[i]?.readyToMoveOn).map((p) => p.id).join(", ") || "none yet"}. Return JSON only.`}
        </Task>
        </Sequence>
      </Ralph>
    </Workflow>
  );
});
