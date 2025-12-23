# AI-Assisted Construction Management Platform

## Overview

This is an AI-assisted construction management platform designed for project oversight, featuring automated CPM (Critical Path Method) scheduling and Earned Value Management (EVM) analysis. The platform serves two primary user groups:

1. **Primary Users (Builders, PMs)**: Project managers who actively manage and update project data
2. **Secondary Users (Owners, Investors, Banks, City Officials)**: Stakeholders who monitor and validate project progress

The core value proposition is providing a "developer's command center with built-in client transparency" - allowing PMs to manage projects while stakeholders get curated, passive oversight through a dedicated portal view.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build Tools**
- React with TypeScript for UI components
- Vite for development server and production builds
- Tailwind CSS with shadcn/ui component library (New York style)

**State Management**
- Zustand for client-side state (UI state, filters, selected items)
- TanStack Query for server state management and caching
- The architecture aims to use TanStack Query as the source of truth for server data, with Zustand handling UI-only state

**Key Frontend Patterns**
- Path aliases configured: `@/*` maps to `./client/src/*`, `@shared/*` maps to `./shared/*`
- Component structure follows a feature-based organization with pages, components, and hooks directories
- FullCalendar integration for calendar views
- Recharts for data visualization (performance trends, cash flow forecasts)
- React PDF Renderer for report generation

### Backend Architecture

**Server Framework**
- Express.js running on port 5000
- TypeScript with tsx for development
- esbuild for production bundling

**API Design**
- RESTful API endpoints under `/api/` prefix
- Project-centric routes (e.g., `/api/projects/:id/dashboard`, `/api/projects/:id/tasks`)
- AI integration endpoints for analysis and chat features

**Database Layer**
- Drizzle ORM with PostgreSQL dialect
- Schema defined in `./shared/schema.ts`
- Migrations output to `./migrations` directory
- Neon serverless PostgreSQL client (`@neondatabase/serverless`)

### Data Flow Architecture

**EVM & CPM Calculations**
- Server provides EVM metrics via dashboard endpoints
- Client has fallback calculation functions for offline/redundancy
- CPM calculations determine critical path, float, early/late start-finish dates

**Baseline System**
- Projects support multiple baseline snapshots for comparison
- Baselines capture SPI, CPI, progress, and variance metrics
- Trend data derived from baseline history for forecasting

### Authentication & Authorization

**Current State (Development)**
- Mock authentication with hardcoded user context
- Permission middleware exists but needs production implementation
- Role-based access planned: Admin, Manager, Contributor, Viewer

**Security Gaps to Address**
- Password hashing not implemented
- Rate limiting not configured
- CORS and security headers (helmet/CSP) needed for production

## External Dependencies

### Database
- PostgreSQL via Neon serverless (`@neondatabase/serverless`)
- Connection configured via `DATABASE_URL` environment variable

### AI Services
- Grok AI integration for project analysis and insights
- AI chat functionality with project context
- Recovery plan generation and variance analysis

### Payment Processing
- Stripe integration (`@stripe/stripe-js`, `@stripe/react-stripe-js`)

### PDF Generation
- React PDF Renderer for report exports
- Chromium (`@sparticuz/chromium`) for server-side rendering

### UI Component Libraries
- Radix UI primitives (dialogs, dropdowns, tabs, etc.)
- FullCalendar for scheduling views
- Recharts for data visualization

### Form Handling
- React Hook Form with Zod resolvers (`@hookform/resolvers`)

### Testing
- Vitest with jsdom environment
- Test configuration in `vitest.config.ts`