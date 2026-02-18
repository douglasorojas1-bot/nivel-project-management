import { describe, expect, it } from "vitest";
import {
  insertChatMessageSchema,
  insertProgressUpdateSchema,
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
});
