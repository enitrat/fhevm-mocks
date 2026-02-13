import fs from "node:fs";
import path from "node:path";
import { Workflow, Sequence, Ralph, Task } from "smithers-orchestrator";

import { smithers, tables } from "./smithers.js";
import { makeImplementer, makeReviewer, makeResearcher } from "./agents.js";
import { getTarget } from "./target.js";
import { phases, MAX_PASSES, SKIP_PHASES, MAX_ITERATIONS_PER_PASS } from "./config.js";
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
import type {
  ContextOutput,
  ImplementOutput,
  TestOutput,
  ReviewOutput,
  ReviewFixOutput,
  ReviewResponseOutput,
  FinalReviewOutput,
  PassTrackerOutput,
  ResearchOutput,
} from "./schemas.js";

// ── Step prompts ────────────────────────────────────────────────────────────

import ContextPrompt from "./steps/0_context.mdx";
import ImplementPrompt from "./steps/1_implement.mdx";
import TestPrompt from "./steps/2_test.mdx";
import ReviewPrompt from "./steps/3_review.mdx";
import ReviewFixPrompt from "./steps/4_review-fix.mdx";
import ReviewResponsePrompt from "./steps/4.5_review-response.mdx";
import RefactorPrompt from "./steps/5_refactor.mdx";
import FinalReviewPrompt from "./steps/6_final-review.mdx";
import ResearchPrompt from "./steps/research.mdx";

// ── Load PRD ────────────────────────────────────────────────────────────────

const prdPath = path.resolve(import.meta.dirname, "prompts/prd.md");
const prdContent = fs.readFileSync(prdPath, "utf-8");

// ── Workflow ────────────────────────────────────────────────────────────────

export default smithers((ctx) => {
  const target = getTarget();
  const implementer = makeImplementer(target);
  const reviewer = makeReviewer(target);
  const researcher = makeResearcher(target);

  // ── Pass tracking ───────────────────────────────────────────────────────

  const passTracker = ctx.outputMaybe("passTracker", {
    nodeId: "pass-tracker",
  }) as PassTrackerOutput | undefined;
  const currentPass = passTracker?.totalIterations ?? 0;

  const allPhasesComplete = phases.every(({ id }) => {
    if (SKIP_PHASES.has(id)) return true;
    const review = ctx.outputMaybe("finalReview", {
      nodeId: `${id}:final-review`,
    }) as FinalReviewOutput | undefined;
    return review?.readyToMoveOn ?? false;
  });

  const done = currentPass >= MAX_PASSES && allPhasesComplete;

  return (
    <Workflow name="hardhat-v3-migration">
      <Ralph
        until={done}
        maxIterations={MAX_PASSES * MAX_ITERATIONS_PER_PASS}
        onMaxReached="return-last"
      >
        <Sequence>
          {phases.map(({ id, name }) => {
            const phase = `[pass ${currentPass + 1}/${MAX_PASSES}] ${id} (${name})`;
            const phaseId = id;

            // ── Phase-scoped outputs ────────────────────────────────────

            const latestFinalReview = ctx.outputMaybe("finalReview", {
              nodeId: `${id}:final-review`,
            }) as FinalReviewOutput | undefined;

            const latestContext = ctx.outputMaybe("context", {
              nodeId: `${id}:context`,
            }) as ContextOutput | undefined;

            const latestImplement1 = ctx.outputMaybe("implement", {
              nodeId: `${id}:implement-1`,
            }) as ImplementOutput | undefined;

            const latestImplement2 = ctx.outputMaybe("implement", {
              nodeId: `${id}:implement-2`,
            }) as ImplementOutput | undefined;

            const latestImplement = latestImplement2 ?? latestImplement1;

            const latestTest = ctx.outputMaybe("test", {
              nodeId: `${id}:test`,
            }) as TestOutput | undefined;

            const latestReview = ctx.outputMaybe("review", {
              nodeId: `${id}:review`,
            }) as ReviewOutput | undefined;

            const latestReviewFix = ctx.outputMaybe("reviewFix", {
              nodeId: `${id}:review-fix`,
            }) as ReviewFixOutput | undefined;

            const latestReviewResponse = ctx.outputMaybe("reviewResponse", {
              nodeId: `${id}:review-response`,
            }) as ReviewResponseOutput | undefined;

            const isPhaseComplete =
              latestFinalReview?.readyToMoveOn ?? false;
            const isPhaseSkipped = SKIP_PHASES.has(id);

            // ── Phase 1: Research-only pipeline ─────────────────────────

            if (id === "phase-1-research") {
              return (
                <Sequence
                  // @ts-expect-error key not in Sequence props
                  key={id}
                  skipIf={isPhaseComplete || isPhaseSkipped}
                >
                  <Task
                    id={`${id}:research`}
                    output={tables.research}
                    outputSchema={researchSchema}
                    agent={researcher}
                    timeoutMs={3_600_000}
                    retries={3}
                  >
                    <ResearchPrompt
                      phase={phase}
                      target={target}
                      prdContent={prdContent}
                      previousFeedback={latestFinalReview?.reasoning}
                    />
                  </Task>

                  <Task
                    id={`${id}:final-review`}
                    output={tables.finalReview}
                    outputSchema={finalReviewSchema}
                    agent={reviewer}
                    timeoutMs={600_000}
                    retries={1}
                  >
                    <FinalReviewPrompt
                      phase={phase}
                      phaseId={phaseId}
                      target={target}
                      typecheckPassed={true}
                      testsPassed={true}
                      reviewSeverity="none"
                      reviewFeedback="Research phase — no code review needed"
                      fixesAccepted={true}
                      remainingIssues={null}
                    />
                  </Task>
                </Sequence>
              );
            }

            // ── Phases 2-3: Full 9-step pipeline ────────────────────────

            const researchOutput = ctx.outputMaybe("research", {
              nodeId: "phase-1-research:research",
            }) as ResearchOutput | undefined;
            const migrationSpec = researchOutput?.migrationSpecWritten;

            return (
              <Sequence
                // @ts-expect-error key not in Sequence props
                key={id}
                skipIf={isPhaseComplete || isPhaseSkipped}
              >
                {/* ── 0. Context ──────────────────────────────────────── */}
                <Task
                  id={`${id}:context`}
                  output={tables.context}
                  outputSchema={contextSchema}
                  agent={implementer}
                  timeoutMs={3_600_000}
                  retries={3}
                >
                  <ContextPrompt
                    phase={phase}
                    phaseId={phaseId}
                    target={target}
                    previousFeedback={latestFinalReview?.reasoning}
                    reviewFeedback={latestReview?.feedback}
                    failingTests={
                      latestTest && !latestTest.testsPassed
                        ? latestTest.failingSummary
                        : null
                    }
                  />
                </Task>

                {/* ── 1. Implement pass 1 ─────────────────────────────── */}
                <Task
                  id={`${id}:implement-1`}
                  output={tables.implement}
                  outputSchema={implementSchema}
                  agent={implementer}
                  timeoutMs={3_600_000}
                  retries={5}
                >
                  <ImplementPrompt
                    phase={phase}
                    phaseId={phaseId}
                    target={target}
                    contextFilePath={
                      latestContext?.contextFilePath ??
                      `docs/context/${id}.md`
                    }
                    previousWork={latestImplement1 ?? null}
                    migrationSpec={migrationSpec ?? null}
                    failingTests={latestTest?.failingSummary ?? null}
                    reviewFixes={latestReviewFix?.summary ?? null}
                    finalReviewFeedback={
                      latestFinalReview?.reasoning ?? null
                    }
                    implementPass={1}
                  />
                </Task>

                {/* ── 2. Implement pass 2 ─────────────────────────────── */}
                <Task
                  id={`${id}:implement-2`}
                  output={tables.implement}
                  outputSchema={implementSchema}
                  agent={implementer}
                  timeoutMs={3_600_000}
                  retries={5}
                >
                  <ImplementPrompt
                    phase={phase}
                    phaseId={phaseId}
                    target={target}
                    contextFilePath={
                      latestContext?.contextFilePath ??
                      `docs/context/${id}.md`
                    }
                    previousWork={latestImplement1 ?? null}
                    migrationSpec={migrationSpec ?? null}
                    failingTests={latestTest?.failingSummary ?? null}
                    reviewFixes={latestReviewFix?.summary ?? null}
                    finalReviewFeedback={null}
                    implementPass={2}
                  />
                </Task>

                {/* ── 3. Test ─────────────────────────────────────────── */}
                <Task
                  id={`${id}:test`}
                  output={tables.test}
                  outputSchema={testSchema}
                  agent={implementer}
                  timeoutMs={600_000}
                  retries={2}
                >
                  <TestPrompt phase={phase} target={target} />
                </Task>

                {/* ── 4. Review ───────────────────────────────────────── */}
                <Task
                  id={`${id}:review`}
                  output={tables.review}
                  outputSchema={reviewSchema}
                  agent={reviewer}
                  timeoutMs={600_000}
                  retries={1}
                >
                  <ReviewPrompt
                    phase={phase}
                    target={target}
                    filesCreated={latestImplement?.filesCreated ?? []}
                    filesModified={latestImplement?.filesModified ?? []}
                    typecheckPassed={latestTest?.typecheckPassed ?? false}
                    testsPassed={latestTest?.testsPassed ?? false}
                    failingSummary={latestTest?.failingSummary ?? null}
                  />
                </Task>

                {/* ── 5. Review Fix ───────────────────────────────────── */}
                <Task
                  id={`${id}:review-fix`}
                  output={tables.reviewFix}
                  outputSchema={reviewFixSchema}
                  agent={implementer}
                  timeoutMs={1_800_000}
                  retries={3}
                  skipIf={latestReview?.severity === "none"}
                >
                  <ReviewFixPrompt
                    phase={phase}
                    phaseId={phaseId}
                    target={target}
                    severity={latestReview?.severity ?? ""}
                    feedback={latestReview?.feedback ?? ""}
                    issues={latestReview?.issues ?? []}
                  />
                </Task>

                {/* ── 5.5 Review Response ─────────────────────────────── */}
                <Task
                  id={`${id}:review-response`}
                  output={tables.reviewResponse}
                  outputSchema={reviewResponseSchema}
                  agent={reviewer}
                  timeoutMs={600_000}
                  retries={1}
                  skipIf={latestReview?.severity === "none"}
                >
                  <ReviewResponsePrompt
                    phase={phase}
                    target={target}
                    originalSeverity={latestReview?.severity ?? ""}
                    originalFeedback={latestReview?.feedback ?? ""}
                    originalIssues={latestReview?.issues ?? []}
                    fixesMade={latestReviewFix?.fixesMade ?? []}
                    fixSummary={latestReviewFix?.summary ?? ""}
                    fixCommitMessage={latestReviewFix?.commitMessage ?? ""}
                  />
                </Task>

                {/* ── 6. Refactor ─────────────────────────────────────── */}
                <Task
                  id={`${id}:refactor`}
                  output={tables.refactor}
                  outputSchema={refactorSchema}
                  agent={implementer}
                  timeoutMs={1_800_000}
                  retries={2}
                >
                  <RefactorPrompt
                    phase={phase}
                    phaseId={phaseId}
                    target={target}
                  />
                </Task>

                {/* ── 7. Final Review ─────────────────────────────────── */}
                <Task
                  id={`${id}:final-review`}
                  output={tables.finalReview}
                  outputSchema={finalReviewSchema}
                  agent={reviewer}
                  timeoutMs={600_000}
                  retries={1}
                >
                  <FinalReviewPrompt
                    phase={phase}
                    phaseId={phaseId}
                    target={target}
                    typecheckPassed={latestTest?.typecheckPassed ?? false}
                    testsPassed={latestTest?.testsPassed ?? false}
                    reviewSeverity={latestReview?.severity}
                    reviewFeedback={latestReview?.feedback}
                    fixesAccepted={latestReviewResponse?.fixesAccepted}
                    remainingIssues={
                      latestReviewResponse?.remainingIssues ?? null
                    }
                  />
                </Task>
              </Sequence>
            );
          })}

          {/* ── Pass tracker ──────────────────────────────────────────── */}
          <Task
            id="pass-tracker"
            output={tables.passTracker}
            outputSchema={passTrackerSchema}
            agent={implementer}
            timeoutMs={60_000}
          >
            {`Pass ${currentPass + 1} complete. Return JSON: {"totalIterations":${currentPass + 1},"phasesCompleted":${JSON.stringify(
              phases
                .filter(({ id }) => {
                  const r = ctx.outputMaybe("finalReview", {
                    nodeId: `${id}:final-review`,
                  }) as FinalReviewOutput | undefined;
                  return r?.readyToMoveOn;
                })
                .map((p) => p.id),
            )},"summary":"pass ${currentPass + 1} done"}`}
          </Task>
        </Sequence>
      </Ralph>
    </Workflow>
  );
});
