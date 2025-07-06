import { useState, useEffect } from "react";

const ONBOARDING_STORAGE_KEY = "projectsync-onboarding-completed";

export function useOnboarding() {
  const [isWelcomeVisible, setIsWelcomeVisible] = useState(false);
  const [isOnboardingVisible, setIsOnboardingVisible] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);

  useEffect(() => {
    const completed = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (completed === "true") {
      setHasCompletedOnboarding(true);
    } else {
      // Show welcome popup for new users after a short delay
      const timer = setTimeout(() => {
        setIsWelcomeVisible(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const startOnboardingFromWelcome = () => {
    setIsWelcomeVisible(false);
    setIsOnboardingVisible(true);
  };

  const startOnboarding = () => {
    setIsOnboardingVisible(true);
  };

  const completeOnboarding = () => {
    setIsOnboardingVisible(false);
    setHasCompletedOnboarding(true);
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
  };

  const skipOnboarding = () => {
    setIsOnboardingVisible(false);
    setIsWelcomeVisible(false);
    setHasCompletedOnboarding(true);
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
  };

  const resetOnboarding = () => {
    setHasCompletedOnboarding(false);
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    setIsWelcomeVisible(true);
  };

  return {
    isWelcomeVisible,
    isOnboardingVisible,
    hasCompletedOnboarding,
    startOnboardingFromWelcome,
    startOnboarding,
    completeOnboarding,
    skipOnboarding,
    resetOnboarding,
  };
}