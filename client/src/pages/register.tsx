import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ArrowRight, Lock, Zap, Loader2, UserPlus, Eye, EyeOff, AlertCircle } from "lucide-react";

import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export default function Register() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [name, setName] = useState("");
  const [googleError, setGoogleError] = useState<string | null>(null);

  useEffect(() => {
    const googleErrorMessages: Record<string, string> = {
      google_account_exists: "An account with that Google email already exists. Please sign in instead.",
      google_denied: "Google sign-up was cancelled.",
      google_state: "Google sign-up session expired. Please try again.",
      google_token: "Google sign-up failed. Please try again.",
      google_profile: "Could not retrieve your Google profile. Please try again.",
      google_unverified_email: "Your Google email is not verified. Please verify it and try again.",
      google_config: "Google sign-up is not configured. Please use email registration.",
      google_failed: "Google sign-up failed. Please try again.",
    };
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    if (error && googleErrorMessages[error]) {
      setGoogleError(googleErrorMessages[error]);
      window.history.replaceState({}, "", "/register");
    }
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState({
    password: false,
    confirmPassword: false,
  });

  const registerMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; password: string }) => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Registration failed");
      }
      return res.json();
    },
    onSuccess: () => {
      // Clear any previous onboarding state so the new account sees onboarding
      localStorage.removeItem("nivel_onboarding_complete");
      // Remove any per-user onboarding counters from previous accounts
      const keysToClean: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith("nivel_onboarding_views_")) keysToClean.push(k);
      }
      keysToClean.forEach((k) => localStorage.removeItem(k));

      queryClient.invalidateQueries({ queryKey: ["current-user"] });
      toast({
        title: "Account created",
        description: "Welcome to Nivel! You're now signed in.",
      });
      setLocation("/profile");
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptTerms) {
      toast({
        title: "Agreement required",
        description: "Please agree to the Terms of Service and Privacy Policy first.",
        variant: "destructive",
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure your passwords match.",
        variant: "destructive",
      });
      return;
    }
    registerMutation.mutate({ name, email, password });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-6">
        <div className="flex justify-between items-center max-w-7xl mx-auto">
          <Link href="/">
            <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">
              Nivel
            </h1>
          </Link>
          <div className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login">
              <span className="text-primary hover:text-primary/90 cursor-pointer font-medium">Sign in</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-3xl grid grid-cols-1 lg:grid-cols-5 gap-10">
          <div className="lg:col-span-3">
            <Card className="shadow-lg border-0 bg-card/60 backdrop-blur">
              <CardHeader className="space-y-2 pb-6">
                <Badge className="w-fit bg-emerald-100 text-emerald-700">Get started free</Badge>
                <CardTitle className="text-2xl font-semibold text-foreground">
                  Create your Nivel account
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Enter your details to get started
                </p>
              </CardHeader>
              <CardContent className="space-y-6">
                {googleError && (
                  <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{googleError}</span>
                  </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full name</Label>
                    <Input
                      id="name"
                      type="text"
                      placeholder="John Smith"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPasswords.password ? "text" : "password"}
                        placeholder="At least 8 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        className="h-11 pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-11 w-10 hover:bg-transparent"
                        onClick={() =>
                          setShowPasswords((prev) => ({ ...prev, password: !prev.password }))
                        }
                        aria-label={showPasswords.password ? "Hide password" : "Show password"}
                      >
                        {showPasswords.password ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm password</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showPasswords.confirmPassword ? "text" : "password"}
                        placeholder="Repeat your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        className="h-11 pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-11 w-10 hover:bg-transparent"
                        onClick={() =>
                          setShowPasswords((prev) => ({
                            ...prev,
                            confirmPassword: !prev.confirmPassword,
                          }))
                        }
                        aria-label={showPasswords.confirmPassword ? "Hide password" : "Show password"}
                      >
                        {showPasswords.confirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-start space-x-2 p-3 rounded-lg border border-input bg-muted/30">
                    <Checkbox
                      id="acceptTerms"
                      checked={acceptTerms}
                      onCheckedChange={(checked) => setAcceptTerms(checked as boolean)}
                      className="mt-0.5"
                    />
                    <Label
                      htmlFor="acceptTerms"
                      className="text-sm text-muted-foreground cursor-pointer leading-relaxed"
                    >
                      I agree to the{" "}
                      <Link href="/terms">
                        <span className="text-primary hover:underline">Terms of Service</span>
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy">
                        <span className="text-primary hover:underline">Privacy Policy</span>
                      </Link>.
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-base transition-colors group"
                    disabled={!acceptTerms || registerMutation.isPending}
                  >
                    {registerMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        <UserPlus className="mr-2 h-4 w-4" />
                        Create account
                        <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <Separator className="w-full" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="w-full h-11 flex items-center justify-center gap-3 rounded-md border border-[#dadce0] bg-white text-[#3c4043] font-medium text-sm shadow-sm hover:shadow-md hover:bg-[#f8f9fa] transition-all duration-200 cursor-pointer"
                  onClick={() => { window.location.href = "/api/auth/google?mode=register"; }}
                >
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.0 24.0 0 0 0 0 21.56l7.98-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                  Sign up with Google
                </button>

                <div className="text-center">
                  <p className="text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link href="/login">
                      <span className="text-primary hover:text-primary/90 cursor-pointer font-medium transition-colors">
                        Sign in
                      </span>
                    </Link>
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2">
            <Card className="h-full bg-muted/50 border-muted">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-semibold">Why Nivel?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6 text-sm text-muted-foreground">
                <div className="flex gap-3">
                  <Lock className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Secure by default</h3>
                    <p>Encrypted passwords and secure sessions protect your account.</p>
                  </div>
                </div>
                <Separator />
                <div className="flex gap-3">
                  <Zap className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Get started instantly</h3>
                    <p>No complex setup required. Create an account with your email and start managing projects right away.</p>
                  </div>
                </div>

              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
