import { describe, expect, it } from "vitest";
import type { Task } from "@shared/schema";

import { resolveCPMRequiredFinishDate } from "../cpm-deadline";

const makeTask = (baselineEndDate: Date | string | null): Task =>
  ({ baselineEndDate } as unknown as Task);

describe("resolveCPMRequiredFinishDate", () => {
  it("prioritizes an explicit project finish date", () => {
    const resolved = resolveCPMRequiredFinishDate({
      projectEndDate: "2026-08-31",
      tasks: [
        makeTask("2026-09-15"),
        makeTask("2026-09-30"),
      ],
    });

    expect(resolved).toBe("2026-08-31");
  });

  it("falls back to the latest task baseline finish date", () => {
    const resolved = resolveCPMRequiredFinishDate({
      projectEndDate: null,
      tasks: [
        makeTask("2026-07-05T00:00:00.000Z"),
        makeTask(new Date("2026-07-12T00:00:00.000Z")),
        makeTask("invalid-date"),
        makeTask(null),
      ],
    });

    expect(resolved).not.toBeNull();
    expect(new Date(String(resolved)).toISOString()).toBe(
      "2026-07-12T00:00:00.000Z",
    );
  });

  it("returns null when no valid project or baseline deadline exists", () => {
    const resolved = resolveCPMRequiredFinishDate({
      projectEndDate: "not-a-date",
      tasks: [makeTask(""), makeTask("nope"), makeTask(null)],
    });

    expect(resolved).toBeNull();
  });
});
