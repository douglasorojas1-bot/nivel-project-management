# Operation “Showtime” – Golden Demo Script

## 1. The Setup (Pre-Flight)

1. **Safety Net:** `npx tsx scripts/run-backup.ts` (or `npm run backup` if you wire it later). Confirm the console shows the latest timestamped JSON in `storage/backups`.
2. **Seed the Ferrari:** `npx tsx scripts/seed-golden-demo.ts`. Wait for the “Seed Complete: Harbor Point Tower created.” log so you know you’re showing the exact data set we rehearsed.
3. **Login:** Open the app and sign in as the admin account. This keeps permissions wide open for the walkthrough.

## 2. The Narrative – Why Nivel Exists

- **Project:** Harbor Point Tower, a $2.5M waterfront build.
- **Tension:** Foundation (Phase 1) actually finished, but overspent by ~20%. Structure (Phase 2) should be complete, yet is stuck at 50% and already past its planned finish. Without Nivel, you discover this during a budget review; with Nivel, you see it before it blows the year.

## 3. The Golden Click Path

### A. Dashboard Recon

1. Land on the Dashboard with Harbor Point selected.
2. Call out the **Project Health card** showing **CPI < 1.0** in red.
3. Script line: “This red indicator proves we’re bleeding cash on the work that’s done—Foundation finished but cost us more than planned.”

### B. Drill Down: Tasks

1. Click the Harbor Point Card → open the Project view and switch to the **Tasks** tab.
2. Use the **Filter = In Progress** chip.
3. Highlight the **Structure** tasks (core formwork, steel erection, etc.). Each sits at ~50% progress with end dates in the past.
4. Script line: “These should all be complete, but they’re frozen at 50%. Nivel flags the stall before owners start asking where the tower is.”

### C. Ferrari Engine: Reports & Forecasting

1. In the left navigation, click **Reports** → **Forecasting**.
2. **Crucial live action:** Click **Create Checkpoint**. Say: “We just froze today’s financial state—no spreadsheets, no exports.”
3. After the checkpoint saves, point to the **Earned Value vs Planned Value** chart. Call out the visible gap (EV below PV).
4. Show the **SPI gauge** reading `< 1.0`. Script line: “SPI under 1 means the tower is late relative to the dollars spent. Executives can see the slip instantly.”

## 4. Field Readiness (Responsive Check)

1. Resize the browser to roughly **768px width** (tablet portrait).
2. Show the navigation collapsing and charts stacking vertically.
3. Script line: “Nivel runs on the superintendent’s iPad; the same warnings travel with them in the field.”

---

**Close:** “That’s Harbor Point Tower—from backup to red flags to frozen checkpoints—in under five minutes. Nivel doesn’t hide the crisis; it stages it so teams can act before the budget is gone.”***


























