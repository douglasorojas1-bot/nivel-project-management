import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import Navigation from "@/components/navigation";
import { Settings, Globe, Save, Palette, Calendar, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Account() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch user preferences
  const { data: preferences, isLoading } = useQuery({
    queryKey: ["/api/preferences"],
  });

  // Local state for form values
  const [settings, setSettings] = useState({
    language: "en",
    timezone: "America/New_York",
    dateFormat: "MM/dd/yyyy",
    currency: "USD",
    compactMode: false,
    showTutorials: true,
    autoSave: true,
    emailDigest: "weekly",
    defaultView: "dashboard",
    weekStart: "monday",
    retentionPeriod: "180",
    privacyLockdown: false,
    betaProgram: false,
    sessionReminders: true,
    accessibilityMode: false
  });

  // Update form state when preferences are loaded
  useEffect(() => {
    if (preferences && typeof preferences === 'object') {
      setSettings(prev => ({
        ...prev,
        language: (preferences as any).language || "en",
        timezone: (preferences as any).timezone || "America/New_York",
        dateFormat: (preferences as any).dateFormat || "MM/dd/yyyy",
        currency: (preferences as any).currency || "USD",
        compactMode: (preferences as any).compactMode || false,
        showTutorials: (preferences as any).showTutorials !== false,
        autoSave: (preferences as any).autoSave !== false,
        emailDigest: (preferences as any).emailDigest || "weekly",
        defaultView: (preferences as any).defaultView || "dashboard",
        weekStart: (preferences as any).weekStart || "monday",
        retentionPeriod: (preferences as any).retentionPeriod || "180",
        privacyLockdown: (preferences as any).privacyLockdown === true,
        betaProgram: (preferences as any).betaProgram === true,
        sessionReminders: (preferences as any).sessionReminders !== false,
        accessibilityMode: (preferences as any).accessibilityMode === true
      }));
    }
  }, [preferences]);

  // Save preferences mutation
  const savePreferencesMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("PATCH", "/api/preferences", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/preferences"] });
      toast({
        title: "Settings Saved",
        description: "Your account settings have been successfully updated.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    savePreferencesMutation.mutate(settings);
  };

  const handleToggle = (setting: string, value: boolean) => {
    setSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handleChange = (setting: string, value: string) => {
    setSettings(prev => ({ ...prev, [setting]: value }));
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
            <h1 className="text-3xl font-bold text-foreground">Account Settings</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Customize your experience and preferences
            </p>
          </div>

          <div className="space-y-6">
            {/* Regional Settings */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Regional Settings</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="language">Language</Label>
                    <Select value={settings.language} onValueChange={(value) => handleChange('language', value)}>
                      <SelectTrigger id="language" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English (US)</SelectItem>
                        <SelectItem value="en-gb">English (UK)</SelectItem>
                        <SelectItem value="es">Español</SelectItem>
                        <SelectItem value="fr">Français</SelectItem>
                        <SelectItem value="de">Deutsch</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="timezone">Time Zone</Label>
                    <Select value={settings.timezone} onValueChange={(value) => handleChange('timezone', value)}>
                      <SelectTrigger id="timezone" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="America/New_York">Eastern Time (ET)</SelectItem>
                        <SelectItem value="America/Chicago">Central Time (CT)</SelectItem>
                        <SelectItem value="America/Denver">Mountain Time (MT)</SelectItem>
                        <SelectItem value="America/Los_Angeles">Pacific Time (PT)</SelectItem>
                        <SelectItem value="UTC">UTC</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="dateFormat">Date Format</Label>
                    <Select value={settings.dateFormat} onValueChange={(value) => handleChange('dateFormat', value)}>
                      <SelectTrigger id="dateFormat" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MM/dd/yyyy">MM/DD/YYYY</SelectItem>
                        <SelectItem value="dd/MM/yyyy">DD/MM/YYYY</SelectItem>
                        <SelectItem value="yyyy-MM-dd">YYYY-MM-DD</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="currency">Currency</Label>
                    <Select value={settings.currency} onValueChange={(value) => handleChange('currency', value)}>
                      <SelectTrigger id="currency" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD - US Dollar</SelectItem>
                        <SelectItem value="EUR">EUR - Euro</SelectItem>
                        <SelectItem value="GBP">GBP - British Pound</SelectItem>
                        <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Appearance */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Palette className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Appearance</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="compactMode" className="text-sm font-medium">Compact Mode</Label>
                    <p className="text-xs text-muted-foreground">Use smaller spacing and denser layouts</p>
                  </div>
                  <Switch
                    id="compactMode"
                    checked={settings.compactMode}
                    onCheckedChange={(checked) => handleToggle('compactMode', checked)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* User Experience */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Settings className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">User Experience</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="defaultView">Default Landing Page</Label>
                  <Select value={settings.defaultView} onValueChange={(value) => handleChange('defaultView', value)}>
                    <SelectTrigger id="defaultView" className="rounded-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dashboard">Dashboard</SelectItem>
                      <SelectItem value="projects">Projects</SelectItem>
                      <SelectItem value="schedule">Schedule</SelectItem>
                      <SelectItem value="reports">Reports</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="showTutorials" className="text-sm font-medium">Show Tutorials</Label>
                      <p className="text-xs text-muted-foreground">Display helpful tutorials and onboarding tips</p>
                    </div>
                    <Switch
                      id="showTutorials"
                      checked={settings.showTutorials}
                      onCheckedChange={(checked) => handleToggle('showTutorials', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="autoSave" className="text-sm font-medium">Auto-Save</Label>
                      <p className="text-xs text-muted-foreground">Automatically save changes as you work</p>
                    </div>
                    <Switch
                      id="autoSave"
                      checked={settings.autoSave}
                      onCheckedChange={(checked) => handleToggle('autoSave', checked)}
                    />
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="emailDigest">Email Digest Frequency</Label>
                  <Select value={settings.emailDigest} onValueChange={(value) => handleChange('emailDigest', value)}>
                    <SelectTrigger id="emailDigest" className="rounded-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="never">Never</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Work Week & Reminders */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Planning Rhythm</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="weekStart">Week Starts On</Label>
                  <Select value={settings.weekStart} onValueChange={(value) => handleChange('weekStart', value)}>
                    <SelectTrigger id="weekStart" className="rounded-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monday">Monday</SelectItem>
                      <SelectItem value="sunday">Sunday</SelectItem>
                      <SelectItem value="saturday">Saturday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Session reminders</Label>
                    <p className="text-xs text-muted-foreground">Ping me if I leave workspaces idle for over 2 hours.</p>
                  </div>
                  <Switch
                    checked={settings.sessionReminders}
                    onCheckedChange={(checked) => handleToggle('sessionReminders', checked)}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Accessibility contrast</Label>
                    <p className="text-xs text-muted-foreground">Strengthen colors and add focus outlines across the app.</p>
                  </div>
                  <Switch
                    checked={settings.accessibilityMode}
                    onCheckedChange={(checked) => handleToggle('accessibilityMode', checked)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Compliance & Privacy */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Compliance Controls</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="retentionPeriod">Document Retention</Label>
                  <Select value={settings.retentionPeriod} onValueChange={(value) => handleChange('retentionPeriod', value)}>
                    <SelectTrigger id="retentionPeriod" className="rounded-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="90">90 days</SelectItem>
                      <SelectItem value="180">180 days</SelectItem>
                      <SelectItem value="365">365 days</SelectItem>
                      <SelectItem value="retain">Retain indefinitely</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Affects archived reports and automated purge schedules.</p>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Privacy lockdown mode</Label>
                    <p className="text-xs text-muted-foreground">Restrict integrations and hide profile details by default.</p>
                  </div>
                  <Switch
                    checked={settings.privacyLockdown}
                    onCheckedChange={(checked) => handleToggle('privacyLockdown', checked)}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Join beta security previews</Label>
                    <p className="text-xs text-muted-foreground">Get early access to hardened authentication flows.</p>
                  </div>
                  <Switch
                    checked={settings.betaProgram}
                    onCheckedChange={(checked) => handleToggle('betaProgram', checked)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Save Button */}
            <div className="flex justify-end">
              <Button
                onClick={handleSave} 
                className="min-w-32"
                disabled={savePreferencesMutation.isPending}
              >
                <Save className="h-4 w-4 mr-2" />
                {savePreferencesMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}