import { processOfflineQueue } from "./cache-management";

describe("processOfflineQueue", () => {
  it("processes queued mutations sequentially (no concurrent Promise.all replay)", async () => {
    vi.useFakeTimers();

    const now = Date.now();
    localStorage.setItem(
      "offline-mutation-queue",
      JSON.stringify([
        {
          id: "m1",
          userId: null,
          method: "PATCH",
          url: "/api/tasks/1",
          data: { progressPercent: 10 },
          timestamp: now,
        },
        {
          id: "m2",
          userId: null,
          method: "PATCH",
          url: "/api/tasks/2",
          data: { progressPercent: 20 },
          timestamp: now,
        },
        {
          id: "m3",
          userId: null,
          method: "PATCH",
          url: "/api/tasks/3",
          data: { progressPercent: 30 },
          timestamp: now,
        },
      ]),
    );

    // Keep the first request pending to detect concurrency
    const apiRequest = vi.fn(() => new Promise<Response>(() => {}));

    processOfflineQueue(apiRequest);

    // First mutation starts immediately
    expect(apiRequest).toHaveBeenCalledTimes(1);

    // If the queue is processed concurrently, later mutations will start after their internal timers
    // even while the first request is still pending. Sequential processing must NOT do that.
    if (typeof vi.advanceTimersByTimeAsync === "function") {
      await vi.advanceTimersByTimeAsync(1000);
    } else {
      vi.advanceTimersByTime(1000);
      await Promise.resolve();
    }

    expect(apiRequest).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});

