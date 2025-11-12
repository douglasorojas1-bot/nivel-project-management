# Implemented Schedule Improvements

- Weighted the schedule percent-complete signal by each task's recorded progress so partial completion contributes to the headline metric instead of being ignored until a task hits 100%.
- Recomputed critical-path duration solely from tasks flagged as critical and safeguarded against invalid spans, ensuring the executive summary reflects the true critical chain.
- Counted parallel activities by detecting overlapping windows among active and at-risk work, replacing the previous status-only tally with a concurrency-based measure.
- Broke out on-track and active task counts for the scope detail card to avoid subtracting overdue items twice and to keep the card in sync with task statuses.

These changes live in `client/src/pages/schedule.tsx` and align the dashboard narratives with the actual project data.

## PDF Export Lessons

- Chart screenshots captured from the live DOM can fail silently (empty images, clipping, missing renders) when timing or layout shifts. Prefer server-rendered PDF flows (headless Chromium hitting a dedicated export route) or narrative/table content when visual parity can't be guaranteed.
- If charts must be captured client-side, always verify the response content type/size before distributing the file so we fail fast instead of shipping corrupt PDFs.
