Construction Management Platform with Insights
============================================

## Overview

Construction management platform featuring automated CPM scheduling, Earned Value Management (EVM) analysis, and rules-based insights.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Shadcn UI
- **Backend:** Express, Drizzle ORM
- **State:** Zustand

## Setup

```bash
npm install
# set a high-entropy secret (at least 32 chars) before running in production
export SESSION_SECRET="replace-with-a-long-random-secret"
npm run dev
```

For production deployments, store `SESSION_SECRET` in your platform's secret manager instead of committing it to source control.


