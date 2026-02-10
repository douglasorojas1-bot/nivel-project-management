import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/navigation";
import { Shield, Key, Smartphone, Clock, Eye, EyeOff, AlertTriangle, CheckCircle2, LifeBuoy, Mail, ListChecks } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Security() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Password change form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [recoverySettings, setRecoverySettings] = useState(() => {
    try {
      const stored = localStorage.getItem("nivel_security_recovery");
      return stored
        ? JSON.parse(stored)
        : {
            recoveryEmail: "",
            backupCodesIssued: false,
            lastGenerated: null,
          };
    } catch (error) {
      console.error("Failed to parse recovery settings", error);
      return {
        recoveryEmail: "",
        backupCodesIssued: false,
        lastGenerated: null,
      };
    }
  });

  // Fetch user preferences for security settings
  const { data: preferences, isLoading } = useQuery({
    queryKey: ["/api/preferences"],
  });

  // Fetch user sessions
  const { data: sessions, isLoading: isLoadingSessions } = useQuery({
    queryKey: ["/api/sessions"],
  });
  const sessionsList = useMemo(
    () => (Array.isArray(sessions) ? (sessions as any[]) : []),
    [sessions],
  );
  const currentSession = useMemo(
    () =>
      sessionsList.find((session) => session.isCurrent && session.isActive) ??
      sessionsList.find((session) => session.isActive) ??
      null,
    [sessionsList],
  );

  // Local state for security settings
  const [securitySettings, setSecuritySettings] = useState({
    twoFactorEnabled: false,
    emailNotifications: true,
    loginAlerts: true,
    sessionTimeout: true
  });

  // Update settings when preferences are loaded
  useEffect(() => {
    if (preferences && typeof preferences === 'object') {
      setSecuritySettings({
        twoFactorEnabled: (preferences as any).twoFactorEnabled || false,
        emailNotifications: (preferences as any).emailNotifications !== false,
        loginAlerts: (preferences as any).loginAlerts !== false,
        sessionTimeout: (preferences as any).sessionTimeout !== false
      });
    }
  }, [preferences]);

  useEffect(() => {
    localStorage.setItem("nivel_security_recovery", JSON.stringify(recoverySettings));
  }, [recoverySettings]);

  // Change password mutation
  const changePasswordMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/change-password", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Password Changed",
        description: "Your password has been successfully updated.",
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
    },
    onError: (error: any) => {
      toast({
        title: "Password Change Failed",
        description: error.message || "Failed to change password. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Update security preferences mutation
  const updateSecurityMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("PATCH", "/api/preferences", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/preferences"] });
      toast({
        title: "Security Settings Updated",
        description: "Your security preferences have been saved.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: "Failed to update security settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Terminate session mutation
  const terminateSessionMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      const response = await apiRequest("POST", `/api/sessions/${sessionId}/terminate`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions"] });
      toast({
        title: "Session Terminated",
        description: "The session has been terminated successfully.",
      });
    },
  });

  // Terminate all other sessions mutation
  const terminateAllOthersMutation = useMutation({
    mutationFn: async () => {
      if (!currentSession?.id) {
        throw new Error("Current session could not be determined");
      }
      const response = await apiRequest("POST", "/api/sessions/terminate-others", {
        currentSessionId: currentSession.id,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions"] });
      toast({
        title: "Sessions Terminated",
        description: "All other sessions have been terminated.",
      });
    },
    onError: () => {
      toast({
        title: "Unable to end other sessions",
        description: "Refresh your session list and try again.",
        variant: "destructive",
      });
    },
  });

  const handlePasswordChange = () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      toast({
        title: "Missing Information",
        description: "Please fill in all password fields.",
        variant: "destructive",
      });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "New password and confirmation do not match.",
        variant: "destructive",
      });
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 8 characters long.",
        variant: "destructive",
      });
      return;
    }

    if (passwordStrength.score < 0.6) {
      toast({
        title: "Password too weak",
        description: "Use at least 12 characters with numbers, symbols, and mixed case.",
        variant: "destructive",
      });
      return;
    }

    changePasswordMutation.mutate({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword
    });
  };

  const handleSecurityToggle = (setting: string, value: boolean) => {
    if (setting === "twoFactorEnabled" && value) {
      toast({
        title: "Feature Coming Soon",
        description: "Two-factor authentication setup will be available in a future update.",
      });
      return;
    }

    const newSettings = { ...securitySettings, [setting]: value };
    setSecuritySettings(newSettings);
    updateSecurityMutation.mutate(newSettings);
  };

  const togglePasswordVisibility = (field: keyof typeof showPasswords) => {
    setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));
  };

  const passwordStrength = useMemo(() => {
    const value = passwordForm.newPassword;
    if (!value) {
      return { score: 0, label: "Weak", checks: [] as string[] };
    }

    const checks = [
      value.length >= 12,
      /[A-Z]/.test(value),
      /[a-z]/.test(value),
      /\d/.test(value),
      /[^A-Za-z0-9]/.test(value),
    ];

    const score = checks.filter(Boolean).length / checks.length;
    const label = score >= 0.8 ? "Strong" : score >= 0.6 ? "Good" : "Weak";
    return { score, label, checks };
  }, [passwordForm.newPassword]);

  const securityScore = useMemo(() => {
    let score = 50;
    if (securitySettings.twoFactorEnabled) score += 25;
    if (securitySettings.loginAlerts) score += 10;
    if (securitySettings.sessionTimeout) score += 5;
    if (recoverySettings.backupCodesIssued) score += 5;
    if (recoverySettings.recoveryEmail) score += 5;
    const level = score >= 90 ? "Excellent" : score >= 75 ? "Strong" : score >= 60 ? "Moderate" : "Needs attention";
    return { score, level };
  }, [securitySettings, recoverySettings]);

  const handleRecoverySave = () => {
    if (recoverySettings.recoveryEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoverySettings.recoveryEmail)) {
      toast({
        title: "Invalid email",
        description: "Enter a valid recovery email before saving.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Recovery details updated",
      description: "We'll use these contacts to help you regain access if needed.",
    });
  };

  const handleGenerateBackupCodes = () => {
    const updated = {
      ...recoverySettings,
      backupCodesIssued: true,
      lastGenerated: new Date().toISOString(),
    };
    setRecoverySettings(updated);
    toast({
      title: "Backup codes ready",
      description: "Store the generated codes in a password manager for emergency use.",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="pt-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-6"></div>
              <div className="space-y-4">
                <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
                <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Security</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Manage your account security and privacy settings
            </p>
          </div>

          <div className="space-y-6">
            {/* Password Management */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Key className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Change Password</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <div className="relative">
                    <Input
                      id="currentPassword"
                      type={showPasswords.current ? "text" : "password"}
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                      className="rounded-full pr-10"
                      placeholder="Enter your current password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => togglePasswordVisibility('current')}
                    >
                      {showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showPasswords.new ? "text" : "password"}
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                      className="rounded-full pr-10"
                      placeholder="Enter your new password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => togglePasswordVisibility('new')}
                    >
                      {showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Must be at least 8 characters long and include a mix of letters, numbers, and symbols
                  </p>
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Password strength</span>
                      <span className={passwordStrength.label === "Strong" ? "text-emerald-600" : passwordStrength.label === "Good" ? "text-amber-600" : "text-rose-600"}>
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`${passwordStrength.label === "Strong" ? "bg-emerald-500" : passwordStrength.label === "Good" ? "bg-amber-500" : "bg-rose-500"} h-full transition-all duration-500`}
                        style={{ width: `${Math.max(passwordStrength.score * 100, 5)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showPasswords.confirm ? "text" : "password"}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      className="rounded-full pr-10"
                      placeholder="Confirm your new password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => togglePasswordVisibility('confirm')}
                    >
                      {showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <Button 
                    onClick={handlePasswordChange}
                    disabled={changePasswordMutation.isPending}
                    className="min-w-32"
                  >
                    {changePasswordMutation.isPending ? "Changing..." : "Change Password"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Two-Factor Authentication */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Two-Factor Authentication</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">Enable 2FA</h4>
                      {securitySettings.twoFactorEnabled ? (
                        <Badge variant="default" className="bg-green-100 text-green-800">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Enabled
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-orange-600 border-orange-200">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Disabled
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Add an extra layer of security to your account with SMS or authenticator app
                    </p>
                  </div>
                  <Switch
                    checked={securitySettings.twoFactorEnabled}
                    onCheckedChange={(checked) => handleSecurityToggle('twoFactorEnabled', checked)}
                  />
                </div>

                {securitySettings.twoFactorEnabled && (
                  <div className="mt-4 p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">
                      Two-factor authentication is enabled. You'll need to enter a verification code from your authenticator app when signing in.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Account Recovery */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <LifeBuoy className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Account Recovery</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="recoveryEmail">Recovery Email</Label>
                  <div className="relative">
                    <Input
                      id="recoveryEmail"
                      type="email"
                      value={recoverySettings.recoveryEmail}
                      onChange={(event) => setRecoverySettings((prev: any) => ({ ...prev, recoveryEmail: event.target.value }))}
                      className="rounded-full pl-10"
                      placeholder="security-team@example.com"
                    />
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  </div>
                  <p className="text-xs text-muted-foreground">We'll send account unlock links to this address if MFA is unavailable.</p>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Offline backup codes</p>
                    <p className="text-xs text-muted-foreground">
                      {recoverySettings.backupCodesIssued
                        ? `Generated ${recoverySettings.lastGenerated ? new Date(recoverySettings.lastGenerated).toLocaleString() : "previously"}`
                        : "Create emergency passcodes to regain access if you lose your device."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleRecoverySave}>
                      Save recovery
                    </Button>
                    <Button size="sm" onClick={handleGenerateBackupCodes}>
                      {recoverySettings.backupCodesIssued ? "Regenerate" : "Generate"}
                    </Button>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground bg-muted/60 border border-muted rounded-lg p-3">
                  Store codes in a secure password manager. Support can only assist if your recovery email is verified.
                </div>
              </CardContent>
            </Card>

            {/* Security Preferences */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Security Preferences</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Email Notifications</Label>
                    <p className="text-xs text-muted-foreground">Receive security alerts via email</p>
                  </div>
                  <Switch
                    checked={securitySettings.emailNotifications}
                    onCheckedChange={(checked) => handleSecurityToggle('emailNotifications', checked)}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Login Alerts</Label>
                    <p className="text-xs text-muted-foreground">Get notified of new sign-ins to your account</p>
                  </div>
                  <Switch
                    checked={securitySettings.loginAlerts}
                    onCheckedChange={(checked) => handleSecurityToggle('loginAlerts', checked)}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Session Timeout</Label>
                    <p className="text-xs text-muted-foreground">Automatically log out after periods of inactivity</p>
                  </div>
                  <Switch
                    checked={securitySettings.sessionTimeout}
                    onCheckedChange={(checked) => handleSecurityToggle('sessionTimeout', checked)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Security Posture */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Security Posture</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm font-medium">
                    <span>Overall score</span>
                    <span>{securityScore.score}% • {securityScore.level}</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`${securityScore.score >= 90 ? "bg-emerald-500" : securityScore.score >= 75 ? "bg-blue-500" : securityScore.score >= 60 ? "bg-amber-500" : "bg-rose-500"} h-full transition-all duration-500`}
                      style={{ width: `${securityScore.score}%` }}
                    />
                  </div>
                </div>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className={`h-3 w-3 ${securitySettings.loginAlerts ? "text-emerald-500" : "text-amber-500"}`} />
                    Login alerts {securitySettings.loginAlerts ? "enabled" : "are disabled—turn on to spot suspicious devices"}
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className={`h-3 w-3 ${recoverySettings.recoveryEmail ? "text-emerald-500" : "text-rose-500"}`} />
                    {recoverySettings.recoveryEmail ? "Recovery contact on file" : "Add a recovery email to speed up MFA resets"}
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className={`h-3 w-3 ${recoverySettings.backupCodesIssued ? "text-emerald-500" : "text-amber-500"}`} />
                    {recoverySettings.backupCodesIssued ? "Offline backup codes generated" : "Generate offline backup codes for emergencies"}
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* Active Sessions */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Active Sessions</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoadingSessions ? (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded"></div>
                      </div>
                    ))}
                  </div>
                ) : sessionsList.length > 0 ? (
                  <div className="space-y-3">
                    {sessionsList.map((session, index) => (
                      <div key={session.id}>
                        <div className="flex items-center justify-between py-2">
                          <div className="flex items-center gap-3">
                            <div className={`h-2 w-2 rounded-full ${session.isActive ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                            <div>
                              <p className="text-sm font-medium">
                                {session.isCurrent ? "Current session" : session.isActive ? "Active session" : "Previous session"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {session.deviceInfo} • {session.location || "Unknown location"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              {session.isActive ? "Active now" : new Date(session.lastActivity).toLocaleString()}
                            </span>
                            {session.isActive && !session.isCurrent && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => terminateSessionMutation.mutate(session.id)}
                                disabled={terminateSessionMutation.isPending}
                                className="text-xs px-2"
                              >
                                Terminate
                              </Button>
                            )}
                          </div>
                        </div>
                        {index < sessionsList.length - 1 && <Separator />}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-sm text-muted-foreground">No active sessions found</p>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.reload()}
                  >
                    Refresh Sessions
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => terminateAllOthersMutation.mutate()}
                    disabled={terminateAllOthersMutation.isPending || !currentSession?.id}
                  >
                    {terminateAllOthersMutation.isPending ? "Ending..." : "End All Others"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}