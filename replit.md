# ProjectRojas - Integrated Budget & Schedule Management

## Overview
ProjectRojas is a comprehensive web application for real estate and construction project management. It provides real-time earned value tracking, visual timelines, risk alerts, and interactive task management. Key capabilities include calculating earned value metrics (PV, EV, AC, SPI, CPI), tracking progress, and offering AI-powered insights and recommendations. The application aims to provide executive-level project oversight, enhance decision-making with data-driven insights, and potentially disrupt the project management software market with its AI integration.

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
- **AI Chat/Hub**: Centralized interface for AI-powered data analysis, scenario building, and insights.
- **Design System**: Comprehensive white card design with light-gray frames and unified accent palette for data visualization. Semantic CSS variables for theme adaptation (Asana/GitHub inspired dark mode). Professional typography (Inter, Roboto).

### Backend (Express + TypeScript)
- **Data Storage**: In-memory storage with sample construction project data (Brooklyn Heights, Manhattan Office).
- **API Routes**: RESTful endpoints for projects, tasks, progress updates, baselines, permissions, and audit logs.
- **AI Integration**: Unified AI architecture with a single client, consolidated prompts, and centralized services.

### Key Features
- Real-time earned value calculations (PV, EV, AC, SPI, CPI) with PMI/ANSI/EIA-748 compliance.
- AI-powered predictive modeling for what-if scenarios, variance analysis, and recovery plans.
- Multi-project roll-up (Portfolio View) with executive health indicators and AI analysis.
- Baseline snapshots for historical variance comparison.
- Role-based access control (Executive, Project Manager, Contributor, Viewer) and comprehensive audit trail.
- Integrated cash flow forecast and budget analysis with real-time updates.
- Dynamic critical path method (CPM) analysis and dependency visualization.
- Robust offline support and optimistic updates for enhanced performance and user experience.
- Automated data integrity shield with database constraints, API validation (Zod), and end-to-end testing.
- Comprehensive date and timezone handling (UTC-first approach) for global consistency.

## Recent Changes (July 31, 2025)
- **CRITICAL SYSTEM-WIDE FIX COMPLETED**: Implemented centralized task status system across ALL application components 
- **Components Updated**: Dashboard, Schedule page, Gantt chart, TaskListEfficient, network-diagram-custom, risk-alerts-drawer, task-detail-drawer
- **PMI Standard Compliance**: All overdue incomplete tasks now correctly show red "at-risk" status instead of blue "active" everywhere
- **Centralized Status Logic**: calculateTaskStatus() function now handles all status calculations with consistent date injection
- **User Validation Required**: Demolition task (75% progress, past end date) must show red status consistently across entire application

## External Dependencies
- **Anthropic Claude AI**: (Migrated to **xAI Grok**) for intelligent project analysis, insights, and scenario generation. Uses `XAI_API_KEY`.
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