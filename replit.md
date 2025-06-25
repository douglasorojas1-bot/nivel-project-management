# ProjectSync - Construction Project Management System

## Overview

ProjectSync is a full-stack construction project management application built for tracking project progress, managing budgets, and providing earned value analysis. The system enables construction managers to monitor project health, track tasks, log expenses, and generate comprehensive reports.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state
- **UI Framework**: shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Build Tool**: Vite for development and production builds

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ES modules
- **API Design**: RESTful API endpoints following standard conventions
- **Development**: Hot reload with Vite middleware integration
- **Production**: Compiled with esbuild for optimal performance

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Database Provider**: Neon Database (serverless PostgreSQL)
- **Development Storage**: In-memory storage class for rapid prototyping
- **Session Management**: Connect-pg-simple for PostgreSQL session storage

## Key Components

### Database Schema
- **Projects Table**: Core project information including budget, timeline, and location
- **Tasks Table**: Individual project tasks with progress tracking and cost management
- **Progress Updates Table**: Historical progress tracking with notes and cost updates
- **Relationships**: Foreign key constraints ensuring data integrity

### API Structure
- **Projects Endpoints**: CRUD operations for project management
- **Tasks Endpoints**: Task creation, updates, and progress tracking
- **Progress Updates**: Historical tracking and reporting capabilities
- **Validation**: Zod schemas for request/response validation

### Frontend Components
- **Dashboard**: Main project overview with health metrics and timeline
- **Earned Value Analysis**: Financial performance tracking and forecasting
- **Gantt Chart**: Visual project timeline with progress indicators
- **Health Cards**: Quick status overview with risk indicators
- **Dialog Systems**: Modal forms for task creation and progress updates

## Data Flow

1. **Client Requests**: Frontend makes API calls using TanStack Query
2. **Server Processing**: Express routes handle requests with validation
3. **Database Operations**: Drizzle ORM manages PostgreSQL interactions
4. **Response Handling**: JSON responses with error handling middleware
5. **State Updates**: React Query cache invalidation for real-time updates

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL connection management
- **drizzle-orm**: Type-safe database operations
- **@anthropic-ai/sdk**: AI integration capabilities (prepared for future features)
- **@radix-ui/***: Comprehensive UI component primitives
- **@tanstack/react-query**: Server state management
- **date-fns**: Date manipulation and formatting

### Development Tools
- **tsx**: TypeScript execution for development
- **esbuild**: Production build optimization
- **@replit/vite-plugin-***: Replit-specific development enhancements

## Deployment Strategy

### Development Environment
- **Platform**: Replit with Node.js 20 runtime
- **Database**: PostgreSQL 16 module
- **Port Configuration**: Internal port 5000, external port 80
- **Hot Reload**: Vite middleware for instant updates

### Production Build
- **Frontend**: Vite builds to `dist/public` directory
- **Backend**: esbuild compiles TypeScript to `dist/index.js`
- **Static Assets**: Express serves built frontend from public directory
- **Environment**: Production mode with optimized bundles

### Deployment Configuration
- **Target**: Autoscale deployment on Replit
- **Build Command**: `npm run build`
- **Start Command**: `npm run start`
- **Health Check**: Port 5000 monitoring

## Changelog

```
Changelog:
- June 25, 2025. Initial setup
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```