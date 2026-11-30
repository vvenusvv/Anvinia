import "server-only";
import type { Job, StepFn } from "./jobs";
import { failSource, sourceSteps } from "./source-steps";
import { checkSteps, failCheck } from "./check-steps";

// jobs.ts, steps.ts and source-steps.ts import each other, so the steps are looked up when they run, not when this module loads.
const lazy = <K extends keyof typeof sourceSteps>(name: K): StepFn => (job) => sourceSteps[name](job);
const lazyCheck = <K extends keyof typeof checkSteps>(name: K): StepFn => (job) => checkSteps[name](job);

/** Step functions by job kind, then step name. */
export const STEPS: Record<"source" | "check", Record<string, StepFn>> = {
  source: {
    fetch: lazy("fetch"), upload: lazy("upload"), transcribe: lazy("transcribe"),
    summarise: lazy("summarise"), cards: lazy("cards"), publish: lazy("publish"),
  },
  check: {
    read: lazyCheck("read"), waitSource: lazyCheck("waitSource"), verify: lazyCheck("verify"),
    cards: lazyCheck("cards"), mark: lazyCheck("mark"),
  },
};

/** Called when a job has used up its attempts and is marked failed. */
export async function onJobFailed(job: Job): Promise<void> {
  if (job.kind === "source") await failSource(job);
  else if (job.kind === "check") await failCheck(job);
}
