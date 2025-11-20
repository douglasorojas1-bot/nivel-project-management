import { useEffect, useRef } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';

interface OnboardingTourProps {
  // No props needed anymore as it handles its own logic
}

export function OnboardingTour() {
  const hasRunRef = useRef(false);

  useEffect(() => {
    // Only run tour if:
    // 1. User is on the dashboard
    // 2. Onboarding hasn't been completed
    // 3. Tour hasn't run in this session
    const hasCompletedOnboarding = localStorage.getItem('onboarding_complete');
    
    // Check if we are on the dashboard (or root project page)
    const isDashboard = window.location.pathname === '/dashboard' || window.location.pathname.startsWith('/project/');
    
    // Debug logging
    console.log('🎯 Onboarding Tour Check:', {
      path: window.location.pathname,
      isDashboard,
      hasCompletedOnboarding,
      hasRunRef: hasRunRef.current,
      shouldRun: isDashboard && !hasCompletedOnboarding && !hasRunRef.current
    });
    
    if (isDashboard && !hasCompletedOnboarding && !hasRunRef.current) {
      hasRunRef.current = true;
      console.log('🚀 Starting onboarding tour...');
      
      // Small delay to ensure DOM is fully rendered
      setTimeout(() => {
        // Check if all elements exist
        const elements = {
          dashboard: document.querySelector('#dashboard-container'),
          projectSelector: document.querySelector('#tour-project-selector'),
          newProject: document.querySelector('#tour-new-project'),
          navDashboard: document.querySelector('#tour-nav-dashboard'),
          navSchedule: document.querySelector('#tour-nav-schedule'),
          navReports: document.querySelector('#tour-nav-reports'),
          navProjects: document.querySelector('#tour-nav-projects'),
          aiAnalysis: document.querySelector('#tour-ai-analysis')
        };
        
        console.log('📍 Tour elements check:', elements);
        
        const missingElements = Object.entries(elements)
          .filter(([_, el]) => !el)
          .map(([name]) => name);
        
        if (missingElements.length > 0) {
          console.warn('⚠️ Missing tour elements:', missingElements);
        }        
        console.log('✅ Initializing driver.js...');
        
        // Define all possible steps
        const allSteps = [
            {
              element: '#dashboard-container',
              popover: {
                title: 'Your Command Center 👋',
                description: 'Welcome to Nivel. This is your central hub for monitoring project health, tracking budgets, and managing timelines.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#tour-nav-dashboard',
              popover: {
                title: 'Home Base 🏠',
                description: 'Click here anytime to return to this dashboard. It updates in real-time with your latest project data.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#tour-project-selector',
              popover: {
                title: 'Switch Context 🔄',
                description: 'Managing multiple jobs? Use this dropdown to instantly switch between different active projects.',
                side: 'bottom',
                align: 'start'
              }
            },
            {
              element: '#tour-nav-projects',
              popover: {
                title: 'Go to Portfolio 🗂️',
                description: 'View your entire portfolio at a glance. See which projects are profitable and which need attention.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#dashboard-container', // Fallback if specific element isn't ideal, re-focusing on main area
              popover: {
                title: 'Manage Everything ⚡',
                description: 'From here, you can drill down into specific project details or get a high-level executive summary.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#tour-new-project', // Note: This button ID is reused for "Add Task" in header, confusing naming but functional
              popover: {
                title: 'Take Action 🚀',
                description: 'Ready to work? Click here to add new tasks, milestones, or update progress.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#tour-nav-schedule',
              popover: {
                title: 'Time Management 📅',
                description: 'Build detailed Gantt charts, set dependencies, and identify your critical path here.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#tour-nav-reports',
              popover: {
                title: 'Data Intelligence 📈',
                description: 'Generate professional reports, export data for stakeholders, and visualize trends.',
                side: 'bottom',
                align: 'center'
              }
            },
            {
              element: '#tour-user-profile',
              popover: {
                title: 'Your Settings ⚙️',
                description: 'Manage your account, security preferences, and notifications from your profile menu.',
                side: 'bottom',
                align: 'end'
              }
            },
            {
              element: '#tour-new-project', // Ending on the primary action
              popover: {
                title: 'Get Started! ✨',
                description: 'You are all set. Create your first task now and start tracking your project success.',
                side: 'bottom',
                align: 'center'
              }
            }
        ];
        
        // Filter steps to only include ones where elements exist
        const availableSteps = allSteps.filter(step => {
          const element = document.querySelector(step.element);
          if (!element) {
            console.log(`⚠️ Skipping step "${step.popover.title}" - element not found: ${step.element}`);
            return false;
          }
          return true;
        });
        
        console.log(`✅ Found ${availableSteps.length} of ${allSteps.length} tour steps`);
        
        if (availableSteps.length === 0) {
          console.warn('❌ No tour elements found, skipping tour');
          return;
        }
        
        const driverObj = driver({
          showProgress: true,
          showButtons: ['next', 'close'],
          progressText: '{{current}} of {{total}}',
          nextBtnText: 'Next',
          doneBtnText: 'Done',
          closeBtnText: 'Skip',
          animate: true,
          overlayClickNext: false,
          allowClose: true,
          onDestroyed: () => {
            localStorage.setItem('onboarding_complete', 'true');
          },
          onHighlightStarted: (element, step) => {
            // Auto-navigation logic
            if (step.element === '#tour-nav-projects') {
              // Highlight only - don't navigate away or tour breaks
              // To strictly "Jump to page" we would need to mount tour globally and handle history
            }
          },
          popoverClass: 'onboarding-popover',
          steps: availableSteps
        });

        console.log('🎬 Starting tour animation...');
        driverObj.drive();
      }, 500);
    }
  }, []); // Run once on mount

  return null;
}

