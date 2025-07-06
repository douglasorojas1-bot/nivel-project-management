import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Sparkles, 
  Rocket, 
  Target,
  X,
  ArrowRight
} from "lucide-react";

interface WelcomePopupProps {
  isVisible: boolean;
  onStartTour: () => void;
  onSkip: () => void;
}

export function WelcomePopup({ isVisible, onStartTour, onSkip }: WelcomePopupProps) {
  const [animationPhase, setAnimationPhase] = useState(0);

  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        setAnimationPhase(1);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <Card className={`w-full max-w-md shadow-2xl border-2 border-blue-200 transform transition-all duration-500 ${
        animationPhase === 0 ? 'scale-95 opacity-0 translate-y-4' : 'scale-100 opacity-100 translate-y-0'
      }`}>
        <CardContent className="p-8 text-center">
          <div className="flex justify-end mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={onSkip}
              className="h-6 w-6 p-0 text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="mb-6">
            <div className="relative mx-auto w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mb-4">
              <Sparkles className="h-8 w-8 text-white animate-pulse" />
              <div className="absolute -top-2 -right-2">
                <div className="w-6 h-6 bg-yellow-400 rounded-full flex items-center justify-center animate-bounce">
                  <span className="text-xs">✨</span>
                </div>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Welcome to ProjectSync! 🎉
            </h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              Ready to master your project management dashboard? Let's take a quick, 
              interactive tour to show you all the powerful features at your fingertips!
            </p>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
              <Target className="h-4 w-4 text-green-500" />
              <span>Interactive tooltips and explanations</span>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
              <Rocket className="h-4 w-4 text-blue-500" />
              <span>Discover powerful features and shortcuts</span>
            </div>
            <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
              <Sparkles className="h-4 w-4 text-purple-500" />
              <span>Learn best practices and tips</span>
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={onSkip}
              className="flex-1"
            >
              Skip for now
            </Button>
            <Button
              onClick={onStartTour}
              className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white border-0"
            >
              <span>Start Tour</span>
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>

          <div className="mt-4">
            <Badge variant="secondary" className="text-xs">
              Takes less than 2 minutes
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}