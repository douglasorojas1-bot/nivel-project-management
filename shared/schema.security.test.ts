import { describe, expect, it } from "vitest";
import {
  insertChatMessageSchema,
  insertProgressUpdateSchema,
  updateProjectSchema,
} from "./schema";

describe("security input length constraints", () => {
  it("rejects oversized progress update notes", () => {
    const result = insertProgressUpdateSchema.safeParse({
      taskId: 1,
      progressPercent: 50,
      actualCost: "0",
      notes: "a".repeat(1001),
    });

    expect(result.success).toBe(false);
  });

  it("accepts progress update notes at max length", () => {
    const result = insertProgressUpdateSchema.safeParse({
      taskId: 1,
      progressPercent: 50,
      actualCost: "0",
      notes: "a".repeat(1000),
    });

    expect(result.success).toBe(true);
  });

  it("rejects oversized chat context payloads", () => {
    const result = insertChatMessageSchema.safeParse({
      message: "hello",
      role: "user",
      context: "x".repeat(4001),
    });

    expect(result.success).toBe(false);
  });

  it("accepts partial project updates without injecting defaults", () => {
    const result = updateProjectSchema.safeParse({
      name: "Renamed Project",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data).toEqual({ name: "Renamed Project" });
    expect(result.data).not.toHaveProperty("status");
    expect(result.data).not.toHaveProperty("totalBudget");
  });

  it("rejects invalid project budget updates", () => {
    const result = updateProjectSchema.safeParse({
      totalBudget: "-1",
    });

    expect(result.success).toBe(false);
  });

  it("strips unknown keys from project updates", () => {
    const result = updateProjectSchema.safeParse({
      name: "Safe Name",
      organizationId: 999999,
    } as any);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect((result.data as any).organizationId).toBeUndefined();
  });
});
