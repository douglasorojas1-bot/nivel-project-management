import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Eye, EyeOff, Mail, Lock, User, Building2, ShieldCheck, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const defaultSecurityProfile = {
  twoFactorEnabled: false,
  securityAlerts: true,
};

const passwordChecks = [
  {
    id: "length",
    label: "At least 12 characters",
    check: (value: string) => value.length >= 12,
  },
  {
    id: "uppercase",
    label: "Contains uppercase letter",
    check: (value: string) => /[A-Z]/.test(value),
  },
  {
    id: "lowercase",
    label: "Contains lowercase letter",
    check: (value: string) => /[a-z]/.test(value),
  },
  {
    id: "number",
    label: "Contains number",
    check: (value: string) => /[0-9]/.test(value),
  },
  {
    id: "symbol",
    label: "Contains symbol",
    check: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
];

export default function Register() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState({ password: false, confirm: false });
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    organization: "",
    password: "",
    confirmPassword: "",
    enableTwoFactor: true,
    acceptTerms: false,
    joinSecurityUpdates: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    const stored = localStorage.getItem("nivel_pending_signup");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setFormData(prev => ({
          ...prev,
          firstName: parsed.firstName || "",
          lastName: parsed.lastName || "",
          email: parsed.email || "",
          organization: parsed.organization || "",
          enableTwoFactor: parsed.enableTwoFactor ?? prev.enableTwoFactor,
          joinSecurityUpdates: parsed.joinSecurityUpdates ?? prev.joinSecurityUpdates,
        }));
      } catch (error) {
        console.error("Failed to parse stored registration data", error);
        localStorage.removeItem("nivel_pending_signup");
      }
    }
  }, []);

  const passwordStatus = useMemo(() => {
    const checks = passwordChecks.map(rule => ({
      id: rule.id,
      label: rule.label,
      passed: rule.check(formData.password),
    }));

    const passedCount = checks.filter(item => item.passed).length;
    const score = Math.round((passedCount / passwordChecks.length) * 100);
    let strength: "weak" | "medium" | "strong" = "weak";

    if (score >= 80) strength = "strong";
    else if (score >= 50) strength = "medium";

    return { score, strength, checks };
  }, [formData.password]);

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setFormErrors(prev => ({ ...prev, [field]: "" }));
  };

  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!formData.firstName.trim()) {
      errors.firstName = "First name is required.";
    }

    if (!formData.lastName.trim()) {
      errors.lastName = "Last name is required.";
    }

    if (!formData.email) {
      errors.email = "Work email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = "Enter a valid email address.";
    }

    if (!formData.password) {
      errors.password = "Create a password to continue.";
    } else {
      const failedRule = passwordChecks.find(rule => !rule.check(formData.password));
      if (failedRule) {
        errors.password = "Password does not meet security requirements.";
      }
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (!formData.acceptTerms) {
      errors.acceptTerms = "You must accept the terms to create an account.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!validateForm()) {
      toast({
        title: "Check required fields",
        description: "Please address the highlighted items before continuing.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const pendingProfile = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        organization: formData.organization.trim(),
        enableTwoFactor: formData.enableTwoFactor,
        joinSecurityUpdates: formData.joinSecurityUpdates,
      };

      localStorage.setItem("nivel_pending_signup", JSON.stringify(pendingProfile));

      if (formData.enableTwoFactor) {
        const securityProfile = {
          ...defaultSecurityProfile,
          twoFactorEnabled: true,
          pendingSetup: true,
          backupCodesIssued: false,
        };
        localStorage.setItem("nivel_security_profile", JSON.stringify(securityProfile));
      }

      toast({
        title: "Account created",
        description: formData.enableTwoFactor
          ? "Check your inbox to verify your email and finish two-factor setup."
          : "Check your inbox to verify your email and sign in.",
      });

      setTimeout(() => {
        setIsSubmitting(false);
        setLocation("/login");
      }, 1200);
    } catch (error) {
      console.error("Registration failed", error);
      setIsSubmitting(false);
      toast({
        title: "Registration failed",
        description: "We were unable to create your account. Please try again.",
        variant: "destructive",
      });
    }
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
                <Badge className="w-fit bg-emerald-100 text-emerald-700">Secure onboarding</Badge>
                <CardTitle className="text-2xl font-semibold text-foreground">
                  Create your Nivel account
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  We'll help you set up a secure workspace for your organization.
                </p>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First name</Label>
                      <Input
                        id="firstName"
                        autoComplete="given-name"
                        value={formData.firstName}
                        onChange={(event) => handleInputChange("firstName", event.target.value)}
                        placeholder="Ada"
                        aria-invalid={!!formErrors.firstName}
                      />
                      {formErrors.firstName && (
                        <p className="text-xs text-destructive" role="alert">{formErrors.firstName}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last name</Label>
                      <Input
                        id="lastName"
                        autoComplete="family-name"
                        value={formData.lastName}
                        onChange={(event) => handleInputChange("lastName", event.target.value)}
                        placeholder="Lovelace"
                        aria-invalid={!!formErrors.lastName}
                      />
                      {formErrors.lastName && (
                        <p className="text-xs text-destructive" role="alert">{formErrors.lastName}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Work email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        value={formData.email}
                        onChange={(event) => handleInputChange("email", event.target.value)}
                        placeholder="you@company.com"
                        className="pl-10"
                        aria-invalid={!!formErrors.email}
                      />
                    </div>
                    {formErrors.email && (
                      <p className="text-xs text-destructive" role="alert">{formErrors.email}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="organization">Organization (optional)</Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="organization"
                        value={formData.organization}
                        onChange={(event) => handleInputChange("organization", event.target.value)}
                        placeholder="Nivel Construction"
                        className="pl-10"
                        autoComplete="organization"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="password"
                          type={showPassword.password ? "text" : "password"}
                          value={formData.password}
                          onChange={(event) => handleInputChange("password", event.target.value)}
                          placeholder="Create a password"
                          className="pl-10 pr-10"
                          autoComplete="new-password"
                          aria-invalid={!!formErrors.password}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowPassword(prev => ({ ...prev, password: !prev.password }))}
                          aria-label={showPassword.password ? "Hide password" : "Show password"}
                        >
                          {showPassword.password ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      {formErrors.password && (
                        <p className="text-xs text-destructive" role="alert">{formErrors.password}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="confirmPassword"
                          type={showPassword.confirm ? "text" : "password"}
                          value={formData.confirmPassword}
                          onChange={(event) => handleInputChange("confirmPassword", event.target.value)}
                          placeholder="Confirm your password"
                          className="pl-10 pr-10"
                          autoComplete="new-password"
                          aria-invalid={!!formErrors.confirmPassword}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowPassword(prev => ({ ...prev, confirm: !prev.confirm }))}
                          aria-label={showPassword.confirm ? "Hide confirmation" : "Show confirmation"}
                        >
                          {showPassword.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      {formErrors.confirmPassword && (
                        <p className="text-xs text-destructive" role="alert">{formErrors.confirmPassword}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium text-muted-foreground">Password strength</Label>
                      <Badge
                        variant="outline"
                        className={
                          passwordStatus.strength === "strong"
                            ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                            : passwordStatus.strength === "medium"
                            ? "bg-amber-100 text-amber-700 border-amber-200"
                            : "bg-rose-100 text-rose-700 border-rose-200"
                        }
                      >
                        {passwordStatus.strength.toUpperCase()}
                      </Badge>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          passwordStatus.strength === "strong"
                            ? "bg-emerald-500"
                            : passwordStatus.strength === "medium"
                            ? "bg-amber-500"
                            : "bg-rose-500"
                        }`}
                        style={{ width: `${passwordStatus.score}%` }}
                      ></div>
                    </div>
                    <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-muted-foreground">
                      {passwordStatus.checks.map(check => (
                        <li key={check.id} className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${check.passed ? "bg-emerald-500" : "bg-muted-foreground/40"}`}></span>
                          {check.label}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="enableTwoFactor"
                        checked={formData.enableTwoFactor}
                        onCheckedChange={(checked) => handleInputChange("enableTwoFactor", Boolean(checked))}
                      />
                      <div>
                        <Label htmlFor="enableTwoFactor" className="font-medium flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-primary" />
                          Enable multi-factor authentication
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          We'll guide you through authenticator app setup after verifying your email.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="securityUpdates"
                        checked={formData.joinSecurityUpdates}
                        onCheckedChange={(checked) => handleInputChange("joinSecurityUpdates", Boolean(checked))}
                      />
                      <div>
                        <Label htmlFor="securityUpdates" className="font-medium">
                          Receive security bulletins and best practices
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          We only send high-signal alerts about platform security and compliance changes.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="acceptTerms"
                        checked={formData.acceptTerms}
                        onCheckedChange={(checked) => handleInputChange("acceptTerms", Boolean(checked))}
                      />
                      <div>
                        <Label htmlFor="acceptTerms" className="font-medium">
                          I agree to the Terms of Service and Privacy Policy
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Nivel collects and processes data according to our <Link href="/privacy"><span className="text-primary underline cursor-pointer">Privacy Policy</span></Link>.
                        </p>
                        {formErrors.acceptTerms && (
                          <p className="text-xs text-destructive mt-1" role="alert">{formErrors.acceptTerms}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 text-base font-semibold"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>
                        Creating account...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-2">
                        Continue securely
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2">
            <Card className="h-full bg-muted/50 border-muted">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-semibold">What happens next?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6 text-sm text-muted-foreground">
                <div className="flex gap-3">
                  <User className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Verify your identity</h3>
                    <p>Confirm your work email so we can activate secure access to your workspace.</p>
                  </div>
                </div>
                <Separator />
                <div className="flex gap-3">
                  <ShieldCheck className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Harden account security</h3>
                    <p>Complete MFA setup, review recovery options, and invite team members with the right permissions.</p>
                  </div>
                </div>
                <Separator />
                <div className="flex gap-3">
                  <Mail className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Receive onboarding guidance</h3>
                    <p>Get curated resources for project templates, permission best practices, and governance policies.</p>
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
