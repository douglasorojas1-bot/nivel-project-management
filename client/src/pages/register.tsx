import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { ShieldCheck, ArrowRight, Users, Lock, Zap } from "lucide-react";
import { SiGoogle, SiGithub, SiApple } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";

export default function Register() {
  const { toast } = useToast();
  const [acceptTerms, setAcceptTerms] = useState(false);

  const handleSignUp = () => {
    if (!acceptTerms) {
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
                  Sign up with your preferred method to get started
                </p>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 border-input bg-background/50 hover:bg-accent text-base font-medium"
                    disabled={!acceptTerms}
                    onClick={handleSignUp}
                  >
                    <SiGoogle className="mr-3 h-5 w-5" />
                    Sign up with Google
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 border-input bg-background/50 hover:bg-accent text-base font-medium"
                    disabled={!acceptTerms}
                    onClick={handleSignUp}
                  >
                    <SiGithub className="mr-3 h-5 w-5" />
                    Sign up with GitHub
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 border-input bg-background/50 hover:bg-accent text-base font-medium"
                    disabled={!acceptTerms}
                    onClick={handleSignUp}
                  >
                    <SiApple className="mr-3 h-5 w-5" />
                    Sign up with Apple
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
                  disabled={!acceptTerms}
                  onClick={handleSignUp}
                >
                  Sign up with Email
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>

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
                    <h3 className="text-foreground font-medium">Enterprise-grade security</h3>
                    <p>Your data is protected with OAuth 2.0 authentication and encrypted at rest.</p>
                  </div>
                </div>
                <Separator />
                <div className="flex gap-3">
                  <Users className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Team collaboration</h3>
                    <p>Invite your team members and manage permissions with role-based access control.</p>
                  </div>
                </div>
                <Separator />
                <div className="flex gap-3">
                  <Zap className="h-5 w-5 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="text-foreground font-medium">Get started instantly</h3>
                    <p>No complex setup required. Sign in with your existing account and start managing projects right away.</p>
                  </div>
                </div>

                <div className="pt-2">
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span>SOC 2 ready infrastructure</span>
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
