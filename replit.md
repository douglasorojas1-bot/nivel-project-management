# Nivel - Enterprise Intelligence at Every Level

## Overview
Nivel (NEE-vel) is a comprehensive web application for real estate and construction project management. It provides earned value tracking, visual timelines, risk alerts, and interactive task management. Key capabilities include calculating earned value metrics (PV, EV, AC, SPI, CPI), tracking progress, and exporting executive dashboards. 

**Note**: AI-assisted features are currently disabled via feature flag (`FEATURE_FLAGS.AI_UI = false`) and do not require API keys to run the application.

## User Preferences
- **Error Handling**: Always provide detailed error messages with debugging information
- **Type Safety**: Ensure all data fields are properly typed and validated
- **UX Focus**: Implement confirmation dialogs for destructive actions and loading states for all async operations
- **Data Integrity**: Use authentic data only, never synthetic or placeholder values
- **Professional UI**: Use currency formatting, proper date display with years, and clear visual feedback
- **CRITICAL DESIGN RULE**: User will ALWAYS reject visual enhancements (gradients, color-coding, badges, etc.) as "tacky" regardless of initial requests. Maintain minimal, clean, functional design only. Never implement visual flourishes.
- **PROFESSIONAL COLOR PALETTE**: Use subdued corporate colors only - grays, navy, subtle neutrals. Avoid bright colors, emoji icons, or "kid report" styling. All reports must use executive-appropriate color schemes.
- Non-technical user interface preferred
- Focus on visual indicators and simple language
- Real-time feedback through notifications
- Comprehensive but intuitive project insights

## System Architecture

### Core Design Principles
- **Clean, Functional UI**: Prioritizes professional, subdued corporate colors (grays, navy, subtle neutrals) and avoids visual flourishes.
- **Data Integrity & Consistency**: Emphasizes authentic data, type safety, and real-time synchronization across all components.
- **Executive-First Design**: Information hierarchy and visual presentation are optimized for rapid executive assessment and decision-making.
- **Progressive Disclosure**: Complex details are hidden behind "Learn more" toggles or collapsible sections to prevent information overload.
- **Dynamic Behavior Engine**: Adaptive thresholds and intelligent status classification based on real-time project performance.
- **Two-Tier Button System**: Navy for primary actions, gray for secondary controls.

### Frontend (React + TypeScript)
- **Dashboard**: Centralized view with health cards, earned value analysis, and project summaries.
- **Projects**: Multi-project listing and portfolio management with executive health indicators.
- **Reports**: Detailed financial reporting, cash flow forecasts, and baseline snapshots.
- **Schedule**: Advanced timeline visualizations, Gantt charts, critical path analysis, and milestone tracking.
- **Task Management**: Interactive task cards, detail drawers, and spreadsheet-style inline editing.
- **AI Chat/Hub**: Centralized interface for AI-powered data analysis, scenario building, and insights (currently disabled).
- **Design System**: Comprehensive white card design with light-gray frames and unified accent palette for data visualization. Semantic CSS variables for theme adaptation (Asana/GitHub inspired dark mode). Professional typography (Inter, Roboto).

### Backend (Express + TypeScript)
- **Data Storage**: In-memory storage with sample construction project data (Brooklyn Heights, Manhattan Office).
- **API Routes**: RESTful endpoints for projects, tasks, progress updates, baselines, permissions, and audit logs.
- **AI Integration**: Unified AI architecture with a single client, consolidated prompts, and centralized services (currently disabled).

### Key Features
- Real-time earned value calculations (PV, EV, AC, SPI, CPI) with PMI/ANSI/EIA-748 compliance.
- AI-powered predictive modeling for what-if scenarios, variance analysis, and recovery plans (currently disabled).
- Multi-project roll-up (Portfolio View) with executive health indicators.
- Baseline snapshots for historical variance comparison.
- Role-based access control (Executive, Project Manager, Contributor, Viewer) and comprehensive audit trail.
- Integrated cash flow forecast and budget analysis with real-time updates.
- Dynamic critical path method (CPM) analysis and dependency visualization.
- Robust offline support and optimistic updates for enhanced performance and user experience.
- Automated data integrity shield with database constraints, API validation (Zod), and end-to-end testing.
- Comprehensive date and timezone handling (UTC-first approach) for global consistency.

## Recent Changes

### November 19, 2025
- **Navigation Simplified for Internal Testing**: Hidden most navigation pages, keeping only essential pages
  - **Main Navigation - Hidden Pages**: Projects, Schedule (Plan & Tasks), and Reports are commented out in code
  - **Main Navigation - Visible Pages**: Home and Dashboard remain visible
  - **User Menu - Hidden Pages**: Notifications and Billing are commented out in code
  - **User Menu - Visible Pages**: Only Profile, Security, Account Settings, and Help & Support are accessible
  - Pages are not deleted, just hidden from navigation and can be easily re-enabled for production
- **Account/Billing Pages Simplified for Internal Testing**: Streamlined account, billing, and profile pages for internal use
  - **Billing Page**: Removed subscription plans, payment methods, and billing history sections; replaced with simple internal testing mode message
  - **Account Settings**: Kept only essential regional settings, appearance, and user experience options; removed compliance controls, planning rhythm, beta program, and session reminders
  - **Profile Page**: Simplified to basic profile information editing and avatar upload; removed identity verification, profile visibility controls, and data export features
  - Application configured for internal testing only - full billing/subscription features will be enabled for production
- **Stakeholder View Removal**: Removed stakeholder view toggle from both dashboard pages
  - Removed all stakeholder-related imports, components, and state management
  - Removed view mode toggle UI from dashboard headers
  - Updated Share Project button to share standard project links (not stakeholder-specific links)
  - Removed stakeholder-specific milestone timeline code
  - Both dashboard.tsx and dashboard-v2.tsx now display only the PM (Project Manager) view
  - Simplified navigation and reduced UI complexity

### November 6, 2025
- **Task Modification Tracking**: Added "last modified by" tracking to tasks
  - New fields: `lastModifiedBy` and `lastModifiedAt` in task schema
  - All task update APIs (general, progress, cost) now capture user information
  - Task detail drawer displays "Last updated by [User] on [Date/Time]" below status badges
  - MVP implementation uses "Development Admin" as the user name
- **Navigation Cleanup**: Removed non-functional Permissions page from navigation

### November 5, 2025
- **AI Features Disabled**: All AI functionality disabled via feature flag (`FEATURE_FLAGS.AI_UI = false`)
- **No API Keys Required**: Application runs without xAI API key dependency
- **Clean Export Ready**: Codebase can be exported to GitHub without any active API key dependencies
- **UI Cleanup**: All AI-related buttons, chat interfaces, and analysis features hidden from user interface

### November 3, 2025
- **COMPLETE REBRANDING TO NIVEL**: Application rebranded from "PRECLUDE" to "NIVEL" (NEE-vel) throughout entire codebase
- **Strategic Positioning**: "Enterprise Intelligence at Every Level" - positive framing focused on elevating project performance through comprehensive visibility and insights
- **Brand Identity**: New levels/elevation icon representing ascending performance and intelligence at every level of the organization
- **Updated Components**: All pages, navigation, SEO metadata, export reports, AI services, demo pages, and loading screens
- **Backward Compatibility**: localStorage migration from preclude_user to nivel_user maintains user sessions (also supports migration from pendulum_user)
- **Value Proposition**: Target audience is PMO executives and real estate developers needing enterprise-grade project intelligence and performance visibility
- **Tagline**: "Nivel - Enterprise Intelligence at Every Level" emphasizes the platform's comprehensive, multi-level approach to project management

## External Dependencies
- **xAI Grok** (DISABLED): AI integration code exists but is disabled via `FEATURE_FLAGS.AI_UI = false`. No `XAI_API_KEY` required to run application.
- **React 18**: Frontend framework.
- **TypeScript**: For type safety across frontend and backend.
- **Wouter**: For client-side routing.
- **TanStack Query**: For server state management, caching, and optimistic updates.
- **Tailwind CSS**: For utility-first styling.
- **shadcn/ui**: Component library built with Tailwind CSS.
- **Express.js**: Backend framework.
- **date-fns / date-fns-tz**: For date manipulation and timezone handling.
- **Zod**: For schema validation (API requests, responses, data integrity).
- **Lucide React**: For SVG icons.
- **vis-network**: For dynamic network diagram visualization (CPM).
