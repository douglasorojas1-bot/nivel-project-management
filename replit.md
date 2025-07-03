# ProjectSync - Integrated Budget & Schedule Management

## Overview
A comprehensive web application for real estate and construction project management with earned value tracking, now enhanced with AI-powered data analysis.

## Project Architecture

### Frontend (React + TypeScript)
- **Dashboard**: Main project view with health cards, earned value analysis, Gantt charts
- **Projects**: Multi-project listing and management
- **Reports**: Detailed project reporting with financial metrics
- **AI Chat**: Real-time project data analysis using Claude AI

### Backend (Express + TypeScript)
- **Storage**: In-memory storage with sample construction project data
- **API Routes**: RESTful endpoints for projects, tasks, progress updates
- **AI Integration**: Anthropic Claude API for intelligent project analysis

### Key Features
- Real-time earned value calculations (PV, EV, AC, SPI, CPI)
- Visual timeline with progress tracking
- Risk alerts and performance indicators
- Interactive dialogs for task management and expense logging
- AI-powered insights and recommendations

## Recent Changes

### July 3, 2025 - Advanced Interactive Features & Analytics
- Created comprehensive clickable explanations for all dashboard metrics
- Added detailed calculation breakdowns showing task-by-task contributions
- Implemented interactive dialogs for earned value analysis (PV, EV, AC, SPI, CPI, SV, CV)
- Built clickable health cards with formula explanations and status interpretations
- Enhanced user understanding with visual progress bars and calculation formulas
- Added interpretation guides explaining what each metric means in plain language
- Fixed Schedule Variance card to show actual schedule variance instead of days remaining
- Added days remaining information to the overall progress card for comprehensive timeline tracking

### July 3, 2025 - Executive Dashboard Enhancements
- **Clickable Drill-downs**: Red tiles now link directly to problematic task lists with detailed analysis
- **Trend Arrows**: Added ▲▼ indicators next to SPI/CPI showing performance vs. previous week
- **Cash Flow Forecast**: Interactive line graph showing planned vs actual spending over time
- **What-If Scenarios**: Real-time sliders for timeline (+/-30 days) and budget adjustments
- **Task Problem Detection**: Automatic identification of schedule delays and budget overruns
- **Gantt Chart Integration**: Jump-to functionality from problem tasks to timeline view
- **Advanced Reports Tab**: Comprehensive tabbed interface with cash flow analysis and scenario planning

### July 3, 2025 - Metric Accuracy & Data Validation
- Enhanced earned value calculations with robust data validation and error handling
- Fixed TypeScript type safety issues for nullable task properties
- Updated sample project data to use realistic 2025 dates for accurate time-based calculations
- Improved calculation precision with proper rounding for financial metrics
- Ensured metric accuracy persists through project edits and data changes
- Added comprehensive data filtering to handle edge cases and invalid data

### July 1, 2025 - Interactive Data Visualization & Animation
- Implemented animated progress indicators for financial metrics with 1.5s smooth animations
- Added interactive hover tooltips explaining PV, EV, AC, SPI, and CPI metrics
- Created circular progress rings for performance indexes with real-time updates
- Enhanced visual design with gradient backgrounds and hover effects
- Added comprehensive explanations for earned value calculations in tooltips
- Improved user experience with cursor hints and accessible tooltip triggers

### July 1, 2025 - Project Management Enhancements
- Fixed task creation validation errors for proper form submission
- Added complete project creation and editing functionality
- Created Add Project dialog with all required fields (name, dates, budget, location)
- Implemented Edit Project dialog with pre-populated form fields
- Added project update API endpoints with proper data transformation
- Fixed cross-page data synchronization (project name changes reflect on dashboard)
- Integrated edit buttons on project cards for easy access

### June 30, 2025 - AI Chat Integration Complete
- Added Anthropic AI integration for project data analysis
- Created AI chat component with conversation interface
- Implemented server-side earned value calculations for AI context
- Added suggested questions for common project inquiries
- Integrated chat into dashboard as dedicated panel
- Successfully configured ANTHROPIC_API_KEY and verified functionality
- AI now provides real-time insights on project performance, risks, and recommendations

### Previous Implementation
- Built core dashboard with Brooklyn Heights Renovation sample data
- Implemented earned value dashboard with performance metrics
- Created functional dialogs for task management and expense tracking
- Added navigation between Dashboard, Projects, and Reports pages

## User Preferences
- Non-technical user interface preferred
- Focus on visual indicators and simple language
- Real-time feedback through notifications
- Comprehensive but intuitive project insights

## API Dependencies
- **Anthropic API**: Requires ANTHROPIC_API_KEY for AI chat functionality
- **Sample Data**: Uses realistic construction project scenarios

## Technical Stack
- React 18 with TypeScript
- Wouter for routing
- TanStack Query for state management
- Tailwind CSS + shadcn/ui components
- Express.js backend with in-memory storage
- Anthropic Claude AI for data analysis