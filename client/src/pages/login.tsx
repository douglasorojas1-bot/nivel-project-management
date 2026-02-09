import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { SiGoogle, SiGithub, SiApple } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";

export default function Login() {
  const { toast } = useToast();
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const handleSignIn = () => {
    if (!agreedToTerms) {
      toast({
        title: "Agreement required",
        description: "Please agree to the Terms of Service and Privacy Policy first.",
        variant: "destructive",
      });
      return;
    }
    window.location.href = "/api/login";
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
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Card className="shadow-lg border-0 bg-card/50 backdrop-blur-sm">
            <CardHeader className="space-y-1 pb-6">
              <CardTitle className="text-2xl font-semibold text-center text-foreground">
                Sign in to Nivel
              </CardTitle>
              <p className="text-sm text-muted-foreground text-center">
                Choose your preferred sign-in method to continue
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 border-input bg-background/50 hover:bg-accent text-base font-medium"
                  disabled={!agreedToTerms}
                  onClick={handleSignIn}
                >
                  <SiGoogle className="mr-3 h-5 w-5" />
                  Continue with Google
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-12 border-input bg-background/50 hover:bg-accent text-base font-medium"
                  disabled={!agreedToTerms}
                  onClick={handleSignIn}
                >
                  <SiGithub className="mr-3 h-5 w-5" />
                  Continue with GitHub
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-12 border-input bg-background/50 hover:bg-accent text-base font-medium"
                  disabled={!agreedToTerms}
                  onClick={handleSignIn}
                >
                  <SiApple className="mr-3 h-5 w-5" />
                  Continue with Apple
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Or</span>
                </div>
              </div>

              <Button
                type="button"
                className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-base transition-colors group"
                disabled={!agreedToTerms}
                onClick={handleSignIn}
              >
                Sign in with Email
                <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Button>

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
                <span>Your data is protected with enterprise-grade security.</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="border-emerald-200 text-emerald-700 bg-emerald-100/60">SOC 2 ready</Badge>
                <span className="text-muted-foreground/80">Secure authentication powered by OAuth 2.0</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
