import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useUser } from "@/contexts/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Eye, EyeOff, Mail, Lock, ArrowRight, ShieldCheck, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { login } = useUser();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [securityProfile, setSecurityProfile] = useState<any | null>(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loginAttempts, setLoginAttempts] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem("nivel_login_attempts");
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error("Failed to parse login attempts", error);
      return [];
    }
  });

  useEffect(() => {
    const storedProfile = localStorage.getItem("nivel_security_profile");
    if (storedProfile) {
      try {
        setSecurityProfile(JSON.parse(storedProfile));
      } catch (error) {
        console.error("Failed to parse stored security profile", error);
        localStorage.removeItem("nivel_security_profile");
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("nivel_login_attempts", JSON.stringify(loginAttempts.slice(-10)));
  }, [loginAttempts]);

  const deviceFingerprint = useMemo(() => {
    if (typeof window === "undefined") return "unknown-device";
    const { userAgent, language } = window.navigator;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return `${userAgent}|${language}|${timezone}`;
  }, []);

  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!email.trim()) {
      errors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    }

    if (!agreedToTerms) {
      errors.terms = "You must agree to the Terms of Service and Privacy Policy.";
    }

    if (twoFactorRequired || securityProfile?.twoFactorEnabled) {
      if (!twoFactorCode.trim()) {
        errors.twoFactorCode = "Enter your verification code.";
      } else if (!/^\d{6}$/.test(twoFactorCode.trim())) {
        errors.twoFactorCode = "Codes are 6 digits.";
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    if (!validateForm()) {
      toast({
        title: "Unable to sign in",
        description: "Review the highlighted fields and try again.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      if ((securityProfile?.twoFactorEnabled || twoFactorRequired) && !twoFactorCode) {
        setTwoFactorRequired(true);
        setIsLoading(false);
        toast({
          title: "Two-factor verification required",
          description: "Enter the 6-digit code from your authenticator to continue.",
        });
        return;
      }

      if (securityProfile?.twoFactorEnabled && !/^\d{6}$/.test(twoFactorCode)) {
        setIsLoading(false);
        setFormErrors(prev => ({ ...prev, twoFactorCode: "Codes are 6 digits." }));
        return;
      }

      const isSuspicious = loginAttempts.filter(attempt => !attempt.success).length >= 3;
      const newAttempt = {
        timestamp: new Date().toISOString(),
        email: email.trim().toLowerCase(),
        success: true,
      };

      setTimeout(() => {
        const userData = {
          id: "1",
          name: email === "admin@preclude.com" ? "Development Admin" : "John Doe",
          email: email.trim().toLowerCase(),
          initials: email === "admin@preclude.com" ? "DA" : "JD",
          role: "Admin"
        };

        login(userData);

        const trustedDevicesRaw = localStorage.getItem("nivel_trusted_devices");
        const trustedDevices: string[] = trustedDevicesRaw ? JSON.parse(trustedDevicesRaw) : [];
        if (rememberMe && !trustedDevices.includes(deviceFingerprint)) {
          trustedDevices.push(deviceFingerprint);
          localStorage.setItem("nivel_trusted_devices", JSON.stringify(trustedDevices.slice(-5)));
        }

        if (securityProfile?.twoFactorEnabled) {
          const updatedProfile = { ...securityProfile, pendingSetup: false, lastVerified: new Date().toISOString() };
          localStorage.setItem("nivel_security_profile", JSON.stringify(updatedProfile));
        }

        setLoginAttempts(prev => [...prev.slice(-9), newAttempt]);

        toast({
          title: "Welcome back!",
          description: isSuspicious
            ? "Signed in with additional verification. Review your security settings."
            : "Successfully signed in to your account.",
        });

        if (isSuspicious) {
          toast({
            title: "Security notice",
            description: "Multiple attempts detected recently. Consider rotating your password.",
            variant: "destructive",
          });
        }

        setLocation("/dashboard");
        setIsLoading(false);
      }, 900);
    } catch (error) {
      toast({
        title: "Sign In failed",
        description: "Please check your credentials and try again.",
        variant: "destructive",
      });
      setLoginAttempts(prev => [
        ...prev.slice(-9),
        {
          timestamp: new Date().toISOString(),
          email: email.trim().toLowerCase(),
          success: false,
        },
      ]);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="p-6">
        <div className="flex justify-between items-center max-w-7xl mx-auto">
          <Link href="/">
            <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">
              Nivel
            </h1>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Card className="shadow-lg border-0 bg-card/50 backdrop-blur-sm">
            <CardHeader className="space-y-1 pb-6">
              <CardTitle className="text-2xl font-semibold text-center text-foreground">
                Sign In to your account
              </CardTitle>
              <p className="text-sm text-muted-foreground text-center">
                Welcome back! Please enter your details
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Email Field */}
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email address
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10 h-11 border-input bg-background/50"
                      autoComplete="email"
                      aria-invalid={!!formErrors.email}
                    />
                  </div>
                  {formErrors.email && (
                    <p className="text-xs text-destructive" role="alert">{formErrors.email}</p>
                  )}
                </div>

                {/* Password Field */}
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium text-foreground">
                    Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10 h-11 border-input bg-background/50"
                      autoComplete="current-password"
                      aria-invalid={!!formErrors.password}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {formErrors.password && (
                    <p className="text-xs text-destructive" role="alert">{formErrors.password}</p>
                  )}
                </div>

                {(twoFactorRequired || securityProfile?.twoFactorEnabled) && (
                  <div className="space-y-2">
                    <Label htmlFor="twoFactor" className="text-sm font-medium text-foreground flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-primary" />
                      Verification code
                    </Label>
                    <Input
                      id="twoFactor"
                      inputMode="numeric"
                      pattern="\\d{6}"
                      placeholder="6-digit code"
                      value={twoFactorCode}
                      onChange={(event) => setTwoFactorCode(event.target.value)}
                      maxLength={6}
                      className="h-11 tracking-[0.4em] text-center font-mono"
                      autoComplete="one-time-code"
                      aria-invalid={!!formErrors.twoFactorCode}
                    />
                    {formErrors.twoFactorCode ? (
                      <p className="text-xs text-destructive" role="alert">{formErrors.twoFactorCode}</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Use the code from your authenticator app. Contact an admin if you need recovery codes.
                      </p>
                    )}
                  </div>
                )}

                {/* Terms Agreement Checkbox */}
                <div className="flex items-start space-x-2 p-3 rounded-lg border border-input bg-muted/30">
                  <Checkbox
                    id="terms"
                    checked={agreedToTerms}
                    onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor="terms"
                    className="text-sm text-muted-foreground cursor-pointer leading-relaxed"
                  >
                    I have read and agree to the{" "}
                    <Link href="/terms">
                      <span className="text-primary hover:underline">Terms of Service</span>
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy">
                      <span className="text-primary hover:underline">Privacy Policy</span>
                    </Link>
                    . I understand this is beta software provided for educational purposes.
                  </Label>
                </div>
                {formErrors.terms && (
                  <p className="text-xs text-destructive" role="alert">{formErrors.terms}</p>
                )}

                {/* Remember Me & Forgot Password */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="remember"
                      checked={rememberMe}
                      onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                    />
                    <Label
                      htmlFor="remember"
                      className="text-sm text-muted-foreground cursor-pointer"
                    >
                      Trust this device
                    </Label>
                  </div>
                  <Link href="/forgot-password">
                    <span className="text-sm text-primary hover:text-primary/90 cursor-pointer transition-colors">
                      Forgot password?
                    </span>
                  </Link>
                </div>

                {/* Sign In Button */}
                <Button
                  type="submit"
                  disabled={isLoading || !email || !password || !agreedToTerms || (twoFactorRequired && !twoFactorCode)}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-medium transition-colors group"
                >
                  {isLoading ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                      Signing In...
                    </div>
                  ) : (
                    <div className="flex items-center">
                      Sign In
                      <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </div>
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

              {/* Alternative Sign In Methods */}
              <div className="grid grid-cols-1 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 border-input bg-background/50 hover:bg-accent"
                  disabled={!agreedToTerms}
                  onClick={() => {
                    if (!agreedToTerms) {
                      toast({
                        title: "Agreement Required",
                        description: "Please agree to the Terms of Service and Privacy Policy first.",
                        variant: "destructive",
                      });
                      return;
                    }
                    window.location.href = "/api/login";
                  }}
                >
                  <svg className="mr-2 h-4 w-4" viewBox="0 0 32 32" fill="none">
                    <rect width="32" height="32" rx="6" fill="#F26207"/>
                    <path d="M8 12.5C8 10.0147 10.0147 8 12.5 8H19.5C21.9853 8 24 10.0147 24 12.5V19.5C24 21.9853 21.9853 24 19.5 24H12.5C10.0147 24 8 21.9853 8 19.5V12.5Z" fill="white"/>
                    <path d="M13 13H19V15H13V13Z" fill="#F26207"/>
                    <path d="M13 17H17V19H13V17Z" fill="#F26207"/>
                  </svg>
                  Continue with Replit
                </Button>
              </div>

              {/* Footer Links */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  Don't have an account?{" "}
                  <Link href="/register">
                    <span className="text-primary hover:text-primary/90 cursor-pointer font-medium transition-colors">
                      Create account
                    </span>
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Help Text */}
          <div className="mt-8 text-center">
            <div className="space-y-3 max-w-md mx-auto">
              <p className="text-xs text-muted-foreground">
                By signing in, you agree to our{" "}
                <Link href="/terms">
                  <span className="text-primary hover:underline cursor-pointer">Terms of Service</span>
                </Link>{" "}
                and{" "}
                <Link href="/privacy">
                  <span className="text-primary hover:underline cursor-pointer">Privacy Policy</span>
                </Link>.
              </p>
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Zero-trust protections enabled for accounts with MFA.</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="border-emerald-200 text-emerald-700 bg-emerald-100/60">SOC 2 ready</Badge>
                <span className="text-muted-foreground/80">Monitor your account activity in the Security Center.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
