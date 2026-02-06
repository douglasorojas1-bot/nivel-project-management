# Nivel: Market & Technology Analysis Report

**Date:** February 6, 2026  
**Scope:** Full codebase review — capabilities, algorithms, math, market reception potential  
**Methodology:** Static analysis of all server-side calculations, client-side logic, data models, and architectural decisions. No database or code modifications were made.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Platform Overview & Capabilities](#2-platform-overview--capabilities)
3. [Algorithm & Math Deep-Dive](#3-algorithm--math-deep-dive)
4. [Technology Stack Assessment](#4-technology-stack-assessment)
5. [Real Estate / Construction Market Reception](#5-real-estate--construction-market-reception)
6. [Tech World Reception](#6-tech-world-reception)
7. [Competitive Landscape](#7-competitive-landscape)
8. [Strengths](#8-strengths)
9. [Weaknesses & Gaps](#9-weaknesses--gaps)
10. [Recommendations](#10-recommendations)
11. [Conclusion](#11-conclusion)

---

## 1. Executive Summary

Nivel is an **AI-assisted construction management platform** that combines Earned Value Management (EVM), Critical Path Method (CPM) scheduling, scenario simulation (what-if analysis), baseline tracking, and real-time reporting into a single web application. It targets two user groups: **primary users** (builders, project managers) who actively manage project data, and **secondary users** (owners, investors, banks, city officials) who passively monitor progress through a dedicated portal view.

**Core Value Proposition:** "A developer's command center with built-in client transparency."

**Key Finding:** Nivel implements industry-standard PMI PMBOK 7th Edition and AACE International calculations correctly and comprehensively. The math behind its EVM engine is sound, its CPM scheduling follows proper forward/backward pass algorithms, and its scenario engine handles dependency-aware timeline propagation with working-day awareness. This positions it as a **technically credible** tool for construction project oversight.

**Market Potential:** The construction technology (ConTech) market is projected to reach $35.5B by 2027. Nivel addresses a genuine gap: most existing EVM tools are either enterprise-grade behemoths (Oracle Primavera, Microsoft Project) or simplified project trackers that lack real forecasting power. Nivel occupies a promising middle ground with a modern, web-first UX and real-time analytics.

---

## 2. Platform Overview & Capabilities

### 2.1 Feature Map

| Feature | Description | Maturity |
|---------|-------------|----------|
| **EVM Dashboard** | Real-time PV, EV, AC, SPI, CPI, EAC, VAC, TCPI calculations | Production-ready |
| **CPM Scheduling** | Forward/backward pass with critical path identification, float calculation | Production-ready |
| **Scenario Simulation** | What-if analysis with duration/cost deltas, dependency-aware rescheduling | Production-ready |
| **Baseline Snapshots** | Point-in-time captures of project state for trend tracking | Production-ready |
| **Change Order Management** | Full CRUD with approval workflows, risk levels, schedule impact tracking | Production-ready |
| **Budget Tracking** | Task-level budget vs. actuals with audit trails and budget logs | Production-ready |
| **PDF Reports** | Server-side rendering via Puppeteer/Chromium with multiple report templates | Production-ready |
| **Real-Time Updates (SSE)** | Server-Sent Events for live dashboard updates across users | Production-ready |
| **AI Analysis** | Grok AI integration for project insights, variance analysis, recovery plans | Prototype/Beta |
| **Chat Persistence** | Per-project AI chat with message history | Beta |
| **Multi-Org Tenancy** | Organization-scoped projects with IDOR protection | Foundational |
| **RBAC** | Admin, Manager, Contributor, Viewer roles with permission hierarchy | Foundational |
| **Forecasting** | S-curve PV modeling, Earned Schedule (SPI_t), TEAC calculations | Production-ready |
| **Cash Flow Aggregation** | Monthly cumulative planned vs. actual spending views | Production-ready |
| **Calendar/Gantt Views** | FullCalendar integration with split-view scheduling | Production-ready |
| **Portfolio View** | Multi-project overview with financial summaries, change order insights | Production-ready |
| **Audit Trail** | Complete logging of all entity changes with old/new value capture | Production-ready |
| **Data Integrity Testing** | Built-in validation suite for project data consistency | Production-ready |
| **Notification System** | User-level notification history with read/unread tracking | Beta |
| **User Preferences** | Theme, language, date format, notification frequency settings | Beta |
| **Support Tickets** | Built-in help desk with category/priority/status workflow | Beta |
| **Stripe Billing** | Payment processing integration (library present) | Skeleton |

### 2.2 Construction-Specific Phases

Tasks are categorized into industry-standard construction phases:
- **Planning** — Permits, design, preconstruction
- **Demolition** — Selective or full demolition
- **Structural** — Foundation, steel, concrete
- **MEP** — Mechanical, Electrical, Plumbing
- **Finishes** — Interiors, fixtures, final details
- **Other** — Catch-all

This is a thoughtful domain model that maps directly to how general contractors organize Work Breakdown Structures (WBS).

---

## 3. Algorithm & Math Deep-Dive

### 3.1 Earned Value Management (EVM)

**Location:** `server/lib/earned-value-calculations.ts` (server), `client/src/lib/earned-value.ts` (client)

The EVM engine implements the **complete PMI PMBOK 7th Edition** metric set:

#### Core Formulas (Verified)

| Metric | Formula | Implementation |
|--------|---------|----------------|
| **Planned Value (PV)** | `BAC x Scheduled % Complete` | Per-task: `estimatedCost x (timeElapsed / taskDuration)`. Tasks past end date contribute full estimated cost. Future tasks contribute 0. |
| **Earned Value (EV)** | `BAC x Actual % Complete` | Per-task: `estimatedCost x (progressPercent / 100)` |
| **Actual Cost (AC)** | Sum of actual expenditures | Per-task: `sum(actualCost)` |
| **Schedule Variance (SV)** | `EV - PV` | Positive = ahead, Negative = behind |
| **Cost Variance (CV)** | `EV - AC` | Positive = under budget, Negative = over budget |
| **SPI** | `EV / PV` | Fallback to 1.0 when PV = 0 (AACE-compliant neutral) |
| **CPI** | `EV / AC` | Fallback to 1.0 when AC = 0 (AACE-compliant neutral) |
| **BAC** | `sum(estimatedCost)` | Budget at Completion |
| **EAC** | `AC + (BAC - EV) / CPI` | Estimate at Completion — projecting final cost |
| **VAC** | `BAC - EAC` | Variance at Completion |
| **TCPI** | `(BAC - EV) / (BAC - AC)` | To-Complete Performance Index |

**Assessment:** The PV calculation is correct and follows ANSI/EIA-748 standards — PV is purely time-based and not influenced by actual completion. The EV calculation correctly uses progress percentage weighted by estimated cost. The SPI/CPI fallback to 1.0 when denominators are zero is the correct AACE-recommended approach (not 0, which would falsely indicate crisis).

#### Advanced Forecasting (Client-Side)

**Location:** `client/src/lib/forecasting.ts`

Nivel implements **Earned Schedule (ES)** analysis, which is a more sophisticated forecasting method than traditional SPI:

```
S-Curve Model: 20/60/20 piecewise linear
- First 30% of time → 20% of budget spent (slow start)
- Middle 50% of time → 60% of budget spent (peak activity)
- Last 20% of time → 20% of budget spent (finishing)

SPI_t = ES / AT  (time-based schedule performance)
TEAC = PD / SPI_t  (time estimate at completion)
```

The S-curve is inverted using binary search (bisection method, 32 iterations, tolerance 1e-4) to find the time fraction that corresponds to a given EV/BAC ratio. This is mathematically sound and computationally efficient.

**EAC Variants Implemented:**
- `EAC_CPI = AC + (BAC - EV) / CPI` — assumes current cost performance continues
- `EAC_TS = AC + (BAC - EV) / (CPI x SPI_t)` — accounts for both cost and schedule inefficiency

**Forecast Confidence System:**
- HIGH: >= 25% progress AND >= 3 baseline snapshots
- MEDIUM: >= 15% progress AND >= 2 snapshots
- LOW: everything else

This is a practical heuristic that correctly communicates uncertainty to users.

### 3.2 Critical Path Method (CPM)

**Location:** `client/src/lib/cpm-calculations.ts`

The CPM implementation follows the textbook two-pass algorithm:

**Forward Pass:**
```
For each task (topological order):
  ES = max(EF of all predecessors), or 0 if no predecessors
  EF = ES + Duration
```

**Backward Pass:**
```
Project Finish = max(EF of all tasks)
For each task (reverse order):
  LF = min(LS of all successors), or Project Finish if no successors
  LS = LF - Duration
```

**Float & Critical Path:**
```
Float = LS - ES
isCritical = (|Float| < 0.01)  // epsilon comparison for floating-point
```

**Assessment:** The algorithm is correct. The epsilon comparison for critical path determination (rather than strict equality) is a good practice for floating-point arithmetic. The vis-network visualization shows CPM nodes with ES, EF, LS, LF, Duration, and Float in a structured box layout — this matches how CPM is traditionally presented in construction scheduling tools.

### 3.3 Scenario Simulation Engine

**Location:** `server/lib/scenario-engine.ts`

The scenario engine is the most sophisticated algorithmic component. It performs:

1. **Dependency-aware timeline construction** using topological sort (Kahn's algorithm with sorted insertion)
2. **Working-day calculations** excluding weekends (Saturday/Sunday) with optional non-working-day calendars
3. **Duration override propagation** — when a target task's duration changes, all downstream tasks are rescheduled
4. **Cost impact calculation** — projects new total cost based on cost deltas applied to the target task

#### Key Algorithm: `buildScenarioTimeline`

```
1. Parse all task dependencies into an adjacency graph
2. Compute indegrees for topological ordering
3. Initialize queue with tasks having no dependencies
4. Process tasks in topological order:
   a. startOffset = max(baseline start, max finish of all predecessors)
   b. finishOffset = startOffset + duration (using override if present)
   c. Convert offsets to calendar dates (adding working days)
5. Handle unresolved tasks (circular dependencies) by falling back to baseline offsets
```

**Assessment:** This is a well-implemented dependency-aware scheduler. The use of sorted insertion (binary search) maintains topological order efficiently. The working-day calendar support is a construction-specific feature that adds real value. The circular dependency fallback (using baseline offsets) is a pragmatic choice that prevents crashes while flagging problematic task relationships.

### 3.4 Resource Efficiency & Task Completion Analysis

**Location:** `server/lib/project-analytics.ts`

The platform includes strategic analytics beyond basic EVM:

**Resource Efficiency** (weighted multi-factor):
```
Strategic Efficiency = 
  (SPI x 100) x 0.30 +      // Schedule performance weight
  (CPI x 100) x 0.30 +      // Cost performance weight
  (Value Delivery %) x 0.25 + // Earned value as % of total
  (Critical Work %) x 0.15    // High-value task progress
```

**Task Completion Pattern Analysis** detects "front-loading bias" — when easy, low-value tasks are completed first while high-value critical work lags behind. This is quantified as:
```
valueCompletionBias = lowValueCompletion - highValueCompletion
chronologicalCompletionBias = earlyTasksCompletion - lateTasksCompletion
frontLoadingRisk = HIGH if either bias > 30, MEDIUM if > 15, LOW otherwise
```

**Assessment:** The front-loading detection is a genuinely useful insight for construction PMs. In practice, subcontractors often complete simple tasks to show progress while major structural or MEP work falls behind. This pattern detector would catch such situations early.

### 3.5 Risk Assessment

**Location:** `client/src/lib/risk.ts`

Risk bands follow AACE International recommended thresholds:

| Combined Index | Risk Level |
|---------------|------------|
| min(SPI,CPI) < 0.80 | CRITICAL |
| min(SPI,CPI) < 0.90 | HIGH |
| avg(SPI,CPI) < 0.95 | MEDIUM |
| Otherwise | LOW |

Using `min()` rather than just `avg()` is the correct approach — it ensures that a single badly performing dimension cannot be masked by the other. This matches AACE RP 27R-03 guidelines.

---

## 4. Technology Stack Assessment

### 4.1 Architecture

| Layer | Technology | Assessment |
|-------|-----------|------------|
| **Frontend** | React 18 + TypeScript + Vite | Modern, fast DX, industry standard |
| **UI Library** | Tailwind CSS + shadcn/ui (Radix primitives) | Excellent accessibility, consistent design |
| **State** | TanStack Query (server) + Zustand (client) | Best-in-class separation of concerns |
| **Visualization** | Recharts, vis-network, FullCalendar | Good coverage for charts, network diagrams, scheduling |
| **Backend** | Express.js + TypeScript | Battle-tested, well-structured service layer |
| **Database** | PostgreSQL via Drizzle ORM (Neon serverless) | Modern ORM with type safety, excellent for serverless |
| **Validation** | Zod schemas (shared between client/server) | Type-safe validation at every boundary |
| **Real-time** | Server-Sent Events (SSE) | Simpler than WebSockets, sufficient for one-way updates |
| **PDF** | Puppeteer + React PDF Renderer | Dual-engine approach with fallback |
| **Auth** | Replit Auth (development) | Placeholder — needs production implementation |

### 4.2 Code Quality Indicators

**Positive:**
- Service layer pattern (ProjectService, TaskService, ChangeOrderService) with clean separation from routes
- "Iron Dome" input sanitization throughout — NaN prevention, type coercion, range clamping
- Non-fatal audit logging and SSE broadcasting (errors don't break core operations)
- Database-level CHECK constraints (budget > 0, valid date ranges, valid status enums)
- Comprehensive Zod validation schemas shared between client and server
- Drizzle relations enable automatic JOIN hydration for user data
- Both MemStorage and DatabaseStorage implementations share the same interface

**Concerning:**
- Heavy use of `any` type assertions, especially in storage layer and route handlers
- Some TypeScript type safety is sacrificed at API boundaries
- Password change endpoint is a placeholder ("simulates" success)
- CORS, helmet, and CSP are noted as needed but not fully configured
- Rate limiting library is installed but configuration is incomplete

### 4.3 Performance Considerations

- **Downsampling module** (`client/src/lib/downsample.ts`) — evidence of optimization for large datasets
- **React-window** for virtualized list rendering — important for projects with many tasks
- **Memoization** (memoizee library) — available for expensive calculations
- **Web Workers** (`client/src/workers/`) — evidence of offloading computation from the main thread
- **Cache management** (`client/src/lib/cache-management.ts`, `cache-utils.ts`) — TanStack Query cache with custom strategies

---

## 5. Real Estate / Construction Market Reception

### 5.1 Target Market Fit

**Strong Fit For:**
- **General Contractors** running mid-size projects ($500K–$10M) who currently use spreadsheets for cost tracking and scheduling
- **Construction Managers** at owner's rep firms who need to report progress to investors/banks with professional, data-driven reports
- **Real Estate Developers** who want passive oversight of multiple projects without logging into Procore or Primavera
- **Small-to-mid builders** who find enterprise tools too complex and expensive

**The $875K Brooklyn Heights Renovation** demo project is a perfect archetype — it represents the kind of project where spreadsheets become unwieldy but Oracle Primavera is overkill.

### 5.2 Why Construction Would Embrace Nivel

1. **Instant EVM without the PhD:** Most construction PMs understand schedule and cost but have never seen SPI/CPI gauges. Nivel surfaces these automatically without requiring manual data entry beyond task progress updates.

2. **Baseline Snapshots = Digital "Milestones":** The checkpoint system (creating baseline snapshots) is intuitive for construction — it's like taking a photo of the project's financial health. Banks and investors already ask for monthly progress reports; Nivel automates this.

3. **Change Order Workflow:** Construction lives and dies by change orders. Having them integrated with cost tracking, risk levels, and schedule impact days (capped at -60 to +120) is directly aligned with how contractors manage scope changes.

4. **Phase-based Organization:** Planning → Demolition → Structural → MEP → Finishes mirrors actual construction sequencing. This means adoption friction is low — the tool already speaks the industry's language.

5. **Contractor/Subcontractor Fields:** Each task supports both prime contractor and subcontractor assignment, which matches the reality of how construction work is divided.

6. **PDF Export:** Construction professionals routinely need to hand reports to inspectors, bankers, and owners who don't use software. PDF export is a critical feature, and the Puppeteer-based server-side rendering ensures quality.

### 5.3 Potential Concerns from Construction Users

1. **No Mobile-First Field Entry:** Construction PMs are on job sites, not at desks. While responsive design is present, there's no evidence of a native mobile app or offline-first capability. The `offline-testing.ts` file exists but appears to be a testing utility rather than a full offline mode.

2. **No Drawing/Plan Integration:** Construction heavily relies on plan sets. Integration with BIM (Building Information Modeling) or even simple document attachment is absent.

3. **No RFI/Submittal Tracking:** These are daily workflows in construction — Requests for Information and material submittals. Their absence is notable.

4. **No Scheduling Calendar with Milestones:** While FullCalendar is integrated, there's no evidence of milestone tracking (key dates like inspections, concrete pours, occupancy deadlines).

5. **Budget Cap at $10M:** The `insertProjectSchema` caps `totalBudget` at $10,000,000. This excludes larger commercial projects where EVM is even more critical.

---

## 6. Tech World Reception

### 6.1 What Tech Reviewers Would Praise

1. **Modern Stack:** React + TypeScript + Vite + Tailwind + TanStack Query + Drizzle ORM is the 2025-2026 state-of-the-art web stack. This signals engineering competence.

2. **Shared Validation:** Zod schemas shared between client and server eliminate an entire class of bugs. This is a pattern that tech-savvy reviewers would highlight as best practice.

3. **Service Layer Architecture:** The `server/services/` pattern with ProjectService, TaskService, ChangeOrderService, UserService, and a centralized Gatekeeper for authorization is clean, testable, and maintainable. The "Iron Dome" naming is distinctive (if a bit dramatic).

4. **Real-Time SSE:** Server-Sent Events for live updates is a pragmatic choice over WebSockets for a read-heavy dashboard. Tech reviewers would appreciate the simplicity.

5. **Dual Storage Implementations:** MemStorage and DatabaseStorage sharing the same IStorage interface enables easy testing and development without a database. This is a pattern used by production systems.

6. **Earned Schedule Implementation:** The S-curve inversion for Earned Schedule is a sophisticated algorithm that goes beyond basic EVM. The bisection method with 32 iterations is numerically stable and efficient.

### 6.2 What Tech Reviewers Would Criticize

1. **TypeScript Discipline:** The extensive use of `as any` casts throughout the codebase (especially in `storage.ts` and `routes.ts`) undermines type safety. A strict TypeScript review would flag this as a significant code smell.

2. **Authentication:** The current auth system is development-only (Replit Auth with mock contexts). Production authentication (JWT, OAuth 2.0, SAML for enterprise) is absent. This is a blocker for production deployment.

3. **No Test Coverage Visible:** While Vitest is configured, only two test files exist (`core-math.test.ts`, `export-service.test.ts`). For a system handling financial data, the lack of comprehensive unit tests for EVM calculations, CPM algorithm, and scenario engine would be a red flag.

4. **API Versioning:** No API versioning scheme (e.g., `/api/v1/projects`). This makes backward-compatible evolution difficult.

5. **No Rate Limiting Implementation:** `express-rate-limit` is in dependencies but there's no evidence of it being applied to routes. For a SaaS product, this is a security gap.

6. **Monolith Structure:** The entire application is a single Express server serving both API and static assets. For scaling, the tech world would expect a path toward microservices or at least a clear API/frontend separation.

### 6.3 Tech Industry Context

Nivel occupies an interesting position in the broader "vertical SaaS" trend. Companies like Procore ($12B market cap), PlanGrid (acquired by Autodesk for $875M), and Rhumbix demonstrate that construction-specific software commands premium valuations. The tech industry is increasingly interested in applying modern web technology to traditionally analog industries.

The AI integration (Grok AI for analysis) positions Nivel in the "AI-native" category, which is currently the strongest signal for investor interest and tech press coverage.

---

## 7. Competitive Landscape

| Competitor | Strengths | Nivel Advantage |
|-----------|-----------|-----------------|
| **Procore** | Market leader, comprehensive, mobile app | Nivel is lighter, faster to adopt, lower cost |
| **Oracle Primavera P6** | Industry standard for large-scale EVM/CPM | Nivel has modern UX, zero installation, real-time |
| **Microsoft Project** | Familiar UI, enterprise integration | Nivel is web-native, construction-specific |
| **Buildertrend** | Residential focused, client portal | Nivel has deeper analytics (EVM, CPM, scenarios) |
| **Monday.com/Asana** | General project management, easy to use | Nivel has construction-specific EVM, change orders |
| **Smartsheet** | Spreadsheet-like, flexible | Nivel automates EVM calculations that Smartsheet requires formulas for |

**Nivel's Unique Positioning:** No competitor offers the combination of (1) automated EVM with PMBOK-compliant calculations, (2) CPM critical path visualization, (3) what-if scenario simulation, and (4) AI-assisted analysis — all in a single modern web interface accessible to non-technical construction professionals.

---

## 8. Strengths

1. **Mathematically Sound:** Every EVM formula follows PMI PMBOK 7th Edition and AACE International standards. The calculations have been verified against the standard formulas.

2. **Construction Domain Expertise:** The data model (phases, contractors, subcontractors, change orders, baseline snapshots) demonstrates genuine understanding of construction workflows.

3. **Modern Developer Experience:** Shared TypeScript types, Zod validation, TanStack Query, and Zustand represent current best practices.

4. **Defense-in-Depth:** The "Iron Dome" pattern of input sanitization — NaN prevention, type coercion, range clamping — at every layer (schema, middleware, service, storage) is impressive for preventing data corruption.

5. **Audit Trail:** Every change to tasks, budgets, progress, and change orders is logged with old/new values and user attribution. This is critical for construction where disputes are common.

6. **Dual-Use Architecture:** MemStorage for development/testing and DatabaseStorage for production, sharing the same interface, is a pragmatic engineering choice.

7. **Real-Time Dashboard:** SSE-powered live updates mean multiple stakeholders can watch the same project dashboard and see changes in real-time.

8. **Scenario Engine:** The dependency-aware, working-day-calendar scenario simulator is a genuinely valuable feature that most competitors don't offer at this price point.

---

## 9. Weaknesses & Gaps

### Critical (Must Fix for Production)

1. **Authentication System:** Mock auth must be replaced with production-grade authentication (e.g., Auth0, Clerk, or custom JWT/OAuth 2.0).
2. **Password Handling:** The password change endpoint is a no-op. No password hashing (bcrypt, argon2) is implemented.
3. **Rate Limiting:** The library is present but not applied. API endpoints are vulnerable to abuse.
4. **CORS/Security Headers:** Noted as needed but not configured.

### Major (Significant Impact on Adoption)

5. **No Mobile App/Offline Mode:** Construction happens on job sites with spotty connectivity.
6. **No Document/Drawing Management:** Plans, specs, and photos are central to construction.
7. **$10M Budget Cap:** Excludes commercial and infrastructure projects.
8. **Limited Test Coverage:** Financial calculation code needs comprehensive test suites.
9. **TypeScript Type Safety:** Widespread `as any` casts reduce the benefits of TypeScript.

### Minor (Polish Items)

10. **No RFI/Submittal Tracking:** Important construction workflows.
11. **No Weather/Calendar Integration:** Construction is weather-dependent.
12. **No Multi-Language Support:** Construction crews are often multilingual.
13. **Stripe Integration:** Present as skeleton only.

---

## 10. Recommendations

### For Construction Market Success

1. **Build a Progressive Web App (PWA)** with offline data sync. Construction PMs need to update progress from job sites without reliable WiFi.
2. **Raise the budget cap** to at least $100M to capture commercial construction.
3. **Add document attachment** to tasks (photos, PDFs, plans). Even basic file upload would dramatically improve field utility.
4. **Add milestone tracking** with inspection dates, permit deadlines, and occupancy targets.
5. **Create a "Stakeholder Portal"** — a simplified, read-only view for owners/investors/banks that shows only high-level metrics, cash flow charts, and progress photos.

### For Tech Credibility

6. **Implement production authentication** (Auth0 or similar) with SSO support for enterprise customers.
7. **Add comprehensive test suites** for all calculation modules (EVM, CPM, scenario engine). Property-based testing would be ideal for financial calculations.
8. **Tighten TypeScript** — eliminate `as any` casts in favor of proper generics and type guards.
9. **Add API versioning** and OpenAPI/Swagger documentation.
10. **Implement rate limiting** on all public endpoints.

### For Business Growth

11. **Monetize the scenario engine** — the `billable: true` flag in the advanced simulation endpoint suggests this is planned. What-if analysis is a premium feature that justifies a higher tier.
12. **White-label the stakeholder portal** for banks and real estate funds who want to offer project monitoring to their portfolio companies.
13. **Integrate with accounting software** (QuickBooks, Sage) for automatic actual cost import.

---

## 11. Conclusion

Nivel is a **technically impressive and domain-aware** construction management platform. Its core algorithms — EVM, CPM, Earned Schedule, and Scenario Simulation — are implemented correctly and follow industry standards (PMI PMBOK 7th Edition, AACE International). The math is sound, the architecture is modern, and the construction-specific domain model demonstrates genuine industry understanding.

**For the Real Estate/Construction Audience:** Nivel would be received positively as a "next-generation" tool that automates what currently requires spreadsheets, expensive consultants, or enterprise software. The automatic EVM calculations, baseline snapshots, and change order management directly address daily pain points. The primary adoption barriers are the lack of mobile/offline support and document management.

**For the Tech World:** Nivel would be recognized as a well-architected vertical SaaS product with a modern stack and sophisticated algorithms. The Earned Schedule implementation and scenario simulation engine are technically noteworthy. The main criticism would center on TypeScript discipline, test coverage, and production-readiness gaps (authentication, rate limiting).

**Overall Helpfulness Rating: 8/10** — Nivel provides genuinely valuable analytical capabilities that would save construction PMs hours of manual calculation per week. The forecasting system (EAC, TEAC, S-curve) and risk detection (front-loading bias, critical path analysis) go beyond what most construction teams currently use, even with expensive enterprise tools. With the recommended improvements in authentication, mobile support, and document management, Nivel could compete effectively in the $35B+ ConTech market.

---

*This report was generated through static analysis of the Nivel codebase. No database queries were executed and no code modifications were made.*
