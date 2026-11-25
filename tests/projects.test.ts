import { describe, expect, it } from "vitest";
import { looseDoneVisible, taskOnAgenda } from "@/lib/modules/projects/logic";

describe("taskOnAgenda", () => {
  it("loose undated task stays visible", () => expect(taskOnAgenda({ projectId: null, projectDone: null, dueAt: null })).toBe(true));
  it("undated project task hidden", () => expect(taskOnAgenda({ projectId: 1, projectDone: false, dueAt: null })).toBe(false));
  it("dated project task shown", () => expect(taskOnAgenda({ projectId: 1, projectDone: false, dueAt: new Date() })).toBe(true));
  it("done project hides its tasks", () => expect(taskOnAgenda({ projectId: 1, projectDone: true, dueAt: new Date() })).toBe(false));
});

describe("looseDoneVisible", () => {
  const now = new Date("2026-11-25T12:00:00Z");
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
  it("shows a task done 6 days ago", () => expect(looseDoneVisible(ago(6), now)).toBe(true));
  it("hides a task done 8 days ago", () => expect(looseDoneVisible(ago(8), now)).toBe(false));
  it("hides a task with no done time", () => expect(looseDoneVisible(null, now)).toBe(false));
});
