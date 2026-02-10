import { useEffect, useRef } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';

export function OnboardingTour() {
  const hasRunRef = useRef(false);
  const isDev = import.meta.env.DEV;

  useEffect(() => {
    const hasCompletedOnboarding = localStorage.getItem('nivel_onboarding_complete');
    
    // Only run on dashboard or project pages
    const isDashboard = window.location.pathname === '/dashboard' || window.location.pathname.startsWith('/project/');
    
    if (isDev) {
      console.log('🎯 Onboarding Tour Check:', {
        path: window.location.pathname,
        isDashboard,
        hasCompletedOnboarding,
        hasRunRef: hasRunRef.current,
        shouldRun: isDashboard && !hasCompletedOnboarding && !hasRunRef.current
      });
    }
    
    if (isDashboard && !hasCompletedOnboarding && !hasRunRef.current) {
      hasRunRef.current = true;
      
      // Delay to ensure DOM is ready
      setTimeout(() => {
        const elements = {
          dashboard: document.querySelector('#dashboard-container'),
          projectSelector: document.querySelector('#tour-project-selector'),
          newProject: document.querySelector('#tour-new-project'),
          navDashboard: document.querySelector('#tour-nav-dashboard'),
          navSchedule: document.querySelector('#tour-nav-schedule'),
          navReports: document.querySelector('#tour-nav-reports'),
          navProjects: document.querySelector('#tour-nav-projects'),
          userProfile: document.querySelector('#tour-user-profile')
        };
        
        if (isDev) {
          console.log('📍 Tour elements check:', elements);
        }
        
        // Professional tour steps with clean, corporate copy
        const allSteps = [
          {
            element: '#dashboard-container',
            popover: {
              title: 'Welcome to Nivel',
              description: 'Your centralized command center for project intelligence. Monitor health metrics, track budgets, and manage timelines—all in one place.',
              side: 'bottom' as const,
              align: 'center' as const
            }
          },
          {
            element: '#tour-nav-dashboard',
            popover: {
              title: 'Dashboard',
              description: 'Return here at any time to view real-time project performance metrics and executive summaries.',
              side: 'bottom' as const,
              align: 'center' as const
            }
          },
          {
            element: '#tour-project-selector',
            popover: {
              title: 'Project Selector',
              description: 'Switch between projects instantly. Your selected project context persists across all views.',
              side: 'bottom' as const,
              align: 'start' as const
            }
          },
          {
            element: '#tour-nav-projects',
            popover: {
              title: 'Portfolio View',
              description: 'Access your complete project portfolio. Compare performance across all active projects at a glance.',
              side: 'bottom' as const,
              align: 'center' as const
            }
          },
          {
            element: '#tour-nav-schedule',
            popover: {
              title: 'Schedule & Activities',
              description: 'Manage project schedules, activity dependencies, and track progress with Gantt charts and critical path analysis.',
              side: 'bottom' as const,
              align: 'center' as const
            }
          },
          {
            element: '#tour-nav-reports',
            popover: {
              title: 'Reports & Analytics',
              description: 'Generate professional reports, view earned value metrics, and export data for stakeholder presentations.',
              side: 'bottom' as const,
              align: 'center' as const
            }
          },
          {
            element: '#tour-new-project',
            popover: {
              title: 'Quick Actions',
              description: 'Add new activities, update progress, or create milestones directly from here.',
              side: 'bottom' as const,
              align: 'center' as const
            }
          },
          {
            element: '#tour-user-profile',
            popover: {
              title: 'Profile & Account',
              description: 'Manage your profile, security settings, and account actions.',
              side: 'bottom' as const,
              align: 'end' as const
            }
          }
        ];
        
        // Filter to only available elements
        const availableSteps = allSteps.filter(step => {
          const element = document.querySelector(step.element);
          if (!element) {
            if (isDev) {
              console.log(`⚠️ Skipping step "${step.popover.title}" - element not found: ${step.element}`);
            }
            return false;
          }
          return true;
        });
        
        if (isDev) {
          console.log(`✅ Found ${availableSteps.length} of ${allSteps.length} tour steps`);
        }
        
        if (availableSteps.length === 0) {
          console.warn('❌ No tour elements found, skipping tour');
          return;
        }
        
        const driverObj = driver({
          showProgress: true,
          showButtons: ['next', 'previous', 'close'],
          progressText: 'Step {{current}} of {{total}}',
          nextBtnText: 'Continue',
          prevBtnText: 'Back',
          doneBtnText: 'Get Started',
          animate: true,
          smoothScroll: true,
          allowClose: true,
          stagePadding: 8,
          stageRadius: 8,
          onDestroyed: () => {
            localStorage.setItem('nivel_onboarding_complete', 'true');
          },
          popoverClass: 'nivel-tour-popover',
          steps: availableSteps
        });

        if (isDev) {
          console.log('🎬 Starting tour...');
        }
        driverObj.drive();
      }, 800);
    }
  }, [isDev]);

  return null;
}
