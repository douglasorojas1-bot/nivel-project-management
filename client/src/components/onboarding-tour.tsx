import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  X, 
  ArrowRight, 
  ArrowLeft, 
  Lightbulb,
  Target,
  BarChart3,
  Calendar,
  DollarSign,
  MessageSquare,
  FileText,
  Settings,
  Sparkles
} from "lucide-react";

interface TourStep {
  id: string;
  title: string;
  description: string;
  target: string;
  position: 'top' | 'bottom' | 'left' | 'right';
  icon: React.ReactNode;
  highlightColor: string;
}

const tourSteps: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to ProjectSync! 🎉',
    description: 'Let\'s take a quick tour to help you master your project management dashboard.',
    target: '.project-header',
    position: 'bottom',
    icon: <Sparkles className="h-4 w-4" />,
    highlightColor: 'border-blue-500'
  },
  {
    id: 'health-cards',
    title: 'Project Health Cards',
    description: 'Get instant insights into your project status, progress, budget, and schedule. Click any card for detailed explanations!',
    target: '.health-cards',
    position: 'bottom',
    icon: <Target className="h-4 w-4" />,
    highlightColor: 'border-green-500'
  },
  {
    id: 'earned-value',
    title: 'Earned Value Dashboard',
    description: 'Track financial performance with real-time metrics. Click on any metric for detailed calculations and explanations.',
    target: '.earned-value-dashboard',
    position: 'top',
    icon: <BarChart3 className="h-4 w-4" />,
    highlightColor: 'border-purple-500'
  },
  {
    id: 'gantt-chart',
    title: 'Interactive Timeline',
    description: 'Visualize your project schedule and progress. Click edit buttons or progress bars to modify tasks instantly.',
    target: '.gantt-chart',
    position: 'top',
    icon: <Calendar className="h-4 w-4" />,
    highlightColor: 'border-orange-500'
  },
  {
    id: 'task-sidebar',
    title: 'Task Management Hub',
    description: 'Quick access to all tasks, risk alerts, and project actions. Edit tasks directly from the sidebar.',
    target: '.project-sidebar',
    position: 'left',
    icon: <Settings className="h-4 w-4" />,
    highlightColor: 'border-yellow-500'
  },
  {
    id: 'ai-chat',
    title: 'AI Project Assistant',
    description: 'Get intelligent insights and recommendations about your project. Ask questions about performance, risks, and next steps.',
    target: '.ai-chat',
    position: 'left',
    icon: <MessageSquare className="h-4 w-4" />,
    highlightColor: 'border-indigo-500'
  },
  {
    id: 'reports',
    title: 'Executive Reports',
    description: 'Generate comprehensive reports with cash flow forecasts and strategic analysis for stakeholders.',
    target: '.nav-reports',
    position: 'bottom',
    icon: <FileText className="h-4 w-4" />,
    highlightColor: 'border-pink-500'
  }
];

interface OnboardingTourProps {
  isVisible: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

export function OnboardingTour({ isVisible, onComplete, onSkip }: OnboardingTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const [highlightPosition, setHighlightPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });

  const currentTourStep = tourSteps[currentStep];

  useEffect(() => {
    if (!isVisible) return;

    const updatePosition = () => {
      const targetElement = document.querySelector(currentTourStep.target);
      if (!targetElement) return;

      const rect = targetElement.getBoundingClientRect();
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

      // Update highlight position
      setHighlightPosition({
        top: rect.top + scrollTop - 8,
        left: rect.left + scrollLeft - 8,
        width: rect.width + 16,
        height: rect.height + 16
      });

      // Calculate tooltip position
      let tooltipTop = rect.top + scrollTop;
      let tooltipLeft = rect.left + scrollLeft;

      switch (currentTourStep.position) {
        case 'top':
          tooltipTop = rect.top + scrollTop - 120;
          tooltipLeft = rect.left + scrollLeft + (rect.width / 2) - 150;
          break;
        case 'bottom':
          tooltipTop = rect.bottom + scrollTop + 20;
          tooltipLeft = rect.left + scrollLeft + (rect.width / 2) - 150;
          break;
        case 'left':
          tooltipTop = rect.top + scrollTop + (rect.height / 2) - 60;
          tooltipLeft = rect.left + scrollLeft - 320;
          break;
        case 'right':
          tooltipTop = rect.top + scrollTop + (rect.height / 2) - 60;
          tooltipLeft = rect.right + scrollLeft + 20;
          break;
      }

      // Ensure tooltip stays within viewport
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      
      if (tooltipLeft < 10) tooltipLeft = 10;
      if (tooltipLeft + 300 > viewportWidth) tooltipLeft = viewportWidth - 310;
      if (tooltipTop < 10) tooltipTop = 10;
      if (tooltipTop + 120 > viewportHeight + scrollTop) tooltipTop = viewportHeight + scrollTop - 130;

      setTooltipPosition({ top: tooltipTop, left: tooltipLeft });

      // Scroll target into view
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const timer = setTimeout(updatePosition, 100);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition);
    };
  }, [currentStep, currentTourStep, isVisible]);

  const nextStep = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  if (!isVisible) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black bg-opacity-50 z-40 pointer-events-none" />
      
      {/* Highlight Box */}
      <div
        className={`fixed z-41 pointer-events-none border-4 rounded-lg ${currentTourStep.highlightColor} bg-transparent animate-pulse`}
        style={{
          top: highlightPosition.top,
          left: highlightPosition.left,
          width: highlightPosition.width,
          height: highlightPosition.height,
        }}
      />

      {/* Tooltip */}
      <Card
        className="fixed z-50 w-80 shadow-2xl border-2 border-blue-200"
        style={{
          top: tooltipPosition.top,
          left: tooltipPosition.left,
        }}
      >
        <CardContent className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                {currentTourStep.icon}
              </div>
              <Badge variant="secondary" className="text-xs">
                {currentStep + 1} of {tourSteps.length}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onSkip}
              className="h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <h3 className="font-bold text-lg mb-2 text-gray-900">
            {currentTourStep.title}
          </h3>
          
          <p className="text-gray-600 text-sm mb-4 leading-relaxed">
            {currentTourStep.description}
          </p>

          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={prevStep}
              disabled={currentStep === 0}
              className="flex items-center gap-1"
            >
              <ArrowLeft className="h-3 w-3" />
              Previous
            </Button>

            <div className="flex gap-1">
              {tourSteps.map((_, index) => (
                <div
                  key={index}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    index === currentStep ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>

            <Button
              size="sm"
              onClick={nextStep}
              className="flex items-center gap-1 bg-blue-600 hover:bg-blue-700"
            >
              {currentStep === tourSteps.length - 1 ? 'Finish' : 'Next'}
              {currentStep === tourSteps.length - 1 ? (
                <Lightbulb className="h-3 w-3" />
              ) : (
                <ArrowRight className="h-3 w-3" />
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </>
  );
}