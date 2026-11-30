import "server-only";
import type { Job, StepFn } from "./jobs";

/** Step functions by job kind, then step name. Tasks 7 and 8 fill these in. */
export const STEPS: Record<"source" | "check", Record<string, StepFn>> = { source: {}, check: {} };

/** Called when a job has used up its attempts and is marked failed. */
export async function onJobFailed(_job: Job): Promise<void> {}
