import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/navigation";
import { Bell, Mail, Smartphone, Settings, Calendar, DollarSign, Users, Shield, Save, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Notifications() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch user preferences for notification settings
  const { data: preferences, isLoading } = useQuery({
    queryKey: ["/api/preferences"],
  });

  // Fetch notification history
  const { data: notificationHistory, isLoading: isLoadingHistory } = useQuery({
    queryKey: ["/api/notifications"],
  });

  // Local state for notification settings
  const [emailSettings, setEmailSettings] = useState({
    emailProjectUpdates: true,
    emailTaskDeadlines: true,
    emailBudgetAlerts: false,
    emailSystemUpdates: true,
    emailWeeklyReports: true,
    emailMonthlyReports: false,
    emailTeamInvites: true,
    emailSecurityAlerts: true
  });

  const [pushSettings, setPushSettings] = useState({
    pushProjectUpdates: false,
    pushTaskDeadlines: true,
    pushBudgetAlerts: true,
    pushSystemUpdates: false,
    pushTeamInvites: true,
    pushSecurityAlerts: true
  });

  const [generalSettings, setGeneralSettings] = useState({
    notificationFrequency: "realtime",
    reportFrequency: "weekly"
  });

  const [criticalSettings, setCriticalSettings] = useState({
    escalateToSms: true,
    escalateToEmail: true,
    fallbackEmail: "",
    quietHours: "22:00-06:00",
    escalationThreshold: "15"
  });

  // Update settings when preferences are loaded
  useEffect(() => {
    if (preferences && typeof preferences === 'object') {
      const prefs = preferences as any;
      setEmailSettings({
        emailProjectUpdates: prefs.emailProjectUpdates !== false,
        emailTaskDeadlines: prefs.emailTaskDeadlines !== false,
        emailBudgetAlerts: prefs.emailBudgetAlerts === true,
        emailSystemUpdates: prefs.emailSystemUpdates !== false,
        emailWeeklyReports: prefs.emailWeeklyReports !== false,
        emailMonthlyReports: prefs.emailMonthlyReports === true,
        emailTeamInvites: prefs.emailTeamInvites !== false,
        emailSecurityAlerts: prefs.emailSecurityAlerts !== false
      });

      setPushSettings({
        pushProjectUpdates: prefs.pushProjectUpdates === true,
        pushTaskDeadlines: prefs.pushTaskDeadlines !== false,
        pushBudgetAlerts: prefs.pushBudgetAlerts !== false,
        pushSystemUpdates: prefs.pushSystemUpdates === true,
        pushTeamInvites: prefs.pushTeamInvites !== false,
        pushSecurityAlerts: prefs.pushSecurityAlerts !== false
      });

      setGeneralSettings({
        notificationFrequency: prefs.notificationFrequency || "realtime",
        reportFrequency: prefs.reportFrequency || "weekly"
      });

      setCriticalSettings({
        escalateToSms: prefs.escalateToSms !== false,
        escalateToEmail: prefs.escalateToEmail !== false,
        fallbackEmail: prefs.fallbackEmail || "",
        quietHours: prefs.quietHours || "22:00-06:00",
        escalationThreshold: prefs.escalationThreshold || "15"
      });
    }
  }, [preferences]);

  // Save notification preferences mutation
  const saveNotificationsMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("PATCH", "/api/preferences", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/preferences"] });
      toast({
        title: "Notification Settings Saved",
        description: "Your notification preferences have been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Save Failed",
        description: "Failed to save notification settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Mark notification as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: number) => {
      const response = await apiRequest("PATCH", `/api/notifications/${notificationId}/read`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
    },
  });

  // Mark all notifications as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/notifications/mark-all-read");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      toast({
        title: "All Read",
        description: "All notifications marked as read.",
      });
    },
  });

  const handleEmailToggle = (setting: string, value: boolean) => {
    setEmailSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handlePushToggle = (setting: string, value: boolean) => {
    setPushSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handleGeneralChange = (setting: string, value: string) => {
    setGeneralSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handleCriticalChange = (setting: string, value: string | boolean) => {
    setCriticalSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handleSaveSettings = () => {
    const allSettings = {
      ...emailSettings,
      ...pushSettings,
      ...generalSettings,
      ...criticalSettings
    };
    saveNotificationsMutation.mutate(allSettings);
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

            {/* Notification History Section */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Recent Notifications</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Your notification history and activity feed
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markAllAsReadMutation.mutate()}
                  disabled={markAllAsReadMutation.isPending || !(Array.isArray(notificationHistory) && notificationHistory.some((n: any) => !n.isRead))}
                >
                  {markAllAsReadMutation.isPending ? "Marking..." : "Mark All Read"}
                </Button>
              </CardHeader>
              <CardContent>
                {isLoadingHistory ? (
                  <div className="space-y-3">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-16 bg-gray-200 dark:bg-gray-700 rounded"></div>
                      </div>
                    ))}
                  </div>
                ) : notificationHistory && Array.isArray(notificationHistory) && notificationHistory.length > 0 ? (
                  <div className="space-y-3">
                    {(notificationHistory as any[]).map((notification) => (
                      <div
                        key={notification.id}
                        className={`p-4 rounded-lg border transition-colors ${
                          notification.isRead
                            ? "bg-background border-border"
                            : "bg-primary/5 border-primary/20"
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              {notification.type === "task" && <Calendar className="h-4 w-4 text-blue-500" />}
                              {notification.type === "budget" && <DollarSign className="h-4 w-4 text-green-500" />}
                              {notification.type === "system" && <Settings className="h-4 w-4 text-gray-500" />}
                              {notification.type === "team" && <Users className="h-4 w-4 text-purple-500" />}
                              {notification.type === "security" && <Shield className="h-4 w-4 text-red-500" />}
                              <Badge
                                variant={notification.type === "security" ? "destructive" : "secondary"}
                                className="text-xs"
                              >
                                {notification.type}
                              </Badge>
                              {!notification.isRead && (
                                <div className="h-2 w-2 bg-primary rounded-full"></div>
                              )}
                            </div>
                            <h4 className="font-medium text-foreground">{notification.title}</h4>
                            <p className="text-sm text-muted-foreground mt-1">{notification.message}</p>
                            <p className="text-xs text-muted-foreground mt-2">
                              {new Date(notification.createdAt).toLocaleString()}
                            </p>
                          </div>
                          {!notification.isRead && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => markAsReadMutation.mutate(notification.id)}
                              disabled={markAsReadMutation.isPending}
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="font-medium text-foreground mb-2">No notifications yet</h3>
                    <p className="text-sm text-muted-foreground">
                      You'll see your notification history here once you start receiving notifications.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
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
            <h1 className="text-3xl font-bold text-foreground">Notifications</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Manage how and when you receive notifications
            </p>
          </div>

          <div className="space-y-6">
            {/* Email Notifications */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Email Notifications</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Project Updates</Label>
                      <p className="text-xs text-muted-foreground">Progress reports and status changes</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailProjectUpdates}
                      onCheckedChange={(checked) => handleEmailToggle('emailProjectUpdates', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Task Deadlines</Label>
                      <p className="text-xs text-muted-foreground">Upcoming due dates and overdue tasks</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailTaskDeadlines}
                      onCheckedChange={(checked) => handleEmailToggle('emailTaskDeadlines', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Budget Alerts</Label>
                      <p className="text-xs text-muted-foreground">Cost overruns and budget warnings</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailBudgetAlerts}
                      onCheckedChange={(checked) => handleEmailToggle('emailBudgetAlerts', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">System Updates</Label>
                      <p className="text-xs text-muted-foreground">New features and maintenance notices</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailSystemUpdates}
                      onCheckedChange={(checked) => handleEmailToggle('emailSystemUpdates', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Weekly Reports</Label>
                      <p className="text-xs text-muted-foreground">Project summaries and analytics</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailWeeklyReports}
                      onCheckedChange={(checked) => handleEmailToggle('emailWeeklyReports', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Monthly Reports</Label>
                      <p className="text-xs text-muted-foreground">Comprehensive monthly analytics</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailMonthlyReports}
                      onCheckedChange={(checked) => handleEmailToggle('emailMonthlyReports', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Team Invitations</Label>
                      <p className="text-xs text-muted-foreground">New team member requests</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailTeamInvites}
                      onCheckedChange={(checked) => handleEmailToggle('emailTeamInvites', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Security Alerts</Label>
                      <p className="text-xs text-muted-foreground">Login attempts and security notices</p>
                    </div>
                    <Switch
                      checked={emailSettings.emailSecurityAlerts}
                      onCheckedChange={(checked) => handleEmailToggle('emailSecurityAlerts', checked)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Push Notifications */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Push Notifications</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="mb-4 p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <Bell className="h-4 w-4 inline mr-1" />
                    Push notifications require browser permission. Enable notifications in your browser settings if needed.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Project Updates</Label>
                      <p className="text-xs text-muted-foreground">Real-time project changes</p>
                    </div>
                    <Switch
                      checked={pushSettings.pushProjectUpdates}
                      onCheckedChange={(checked) => handlePushToggle('pushProjectUpdates', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Task Deadlines</Label>
                      <p className="text-xs text-muted-foreground">Urgent deadline reminders</p>
                    </div>
                    <Switch
                      checked={pushSettings.pushTaskDeadlines}
                      onCheckedChange={(checked) => handlePushToggle('pushTaskDeadlines', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Budget Alerts</Label>
                      <p className="text-xs text-muted-foreground">Critical budget notifications</p>
                    </div>
                    <Switch
                      checked={pushSettings.pushBudgetAlerts}
                      onCheckedChange={(checked) => handlePushToggle('pushBudgetAlerts', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">System Updates</Label>
                      <p className="text-xs text-muted-foreground">Important system announcements</p>
                    </div>
                    <Switch
                      checked={pushSettings.pushSystemUpdates}
                      onCheckedChange={(checked) => handlePushToggle('pushSystemUpdates', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Team Invitations</Label>
                      <p className="text-xs text-muted-foreground">New collaboration requests</p>
                    </div>
                    <Switch
                      checked={pushSettings.pushTeamInvites}
                      onCheckedChange={(checked) => handlePushToggle('pushTeamInvites', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Security Alerts</Label>
                      <p className="text-xs text-muted-foreground">Critical security notifications</p>
                    </div>
                    <Switch
                      checked={pushSettings.pushSecurityAlerts}
                      onCheckedChange={(checked) => handlePushToggle('pushSecurityAlerts', checked)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Notification Frequency */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Settings className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Notification Frequency</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="notificationFrequency">Notification Timing</Label>
                    <Select
                      value={generalSettings.notificationFrequency}
                      onValueChange={(value) => handleGeneralChange('notificationFrequency', value)}
                    >
                      <SelectTrigger id="notificationFrequency" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="realtime">Real-time</SelectItem>
                        <SelectItem value="hourly">Hourly Digest</SelectItem>
                        <SelectItem value="daily">Daily Summary</SelectItem>
                        <SelectItem value="weekly">Weekly Summary</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      How often you receive non-urgent notifications
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reportFrequency">Report Frequency</Label>
                    <Select
                      value={generalSettings.reportFrequency}
                      onValueChange={(value) => handleGeneralChange('reportFrequency', value)}
                    >
                      <SelectTrigger id="reportFrequency" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="never">Never</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Automated project reports and analytics
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Critical Escalations */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Critical Escalations</CardTitle>
                </div>
                <div className="h-px bg-blue-500 w-full"></div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Escalate via SMS</Label>
                    <p className="text-xs text-muted-foreground">Send a text message when alerts remain unread.</p>
                  </div>
                  <Switch
                    checked={criticalSettings.escalateToSms}
                    onCheckedChange={(checked) => handleCriticalChange('escalateToSms', checked)}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Escalate to backup email</Label>
                    <p className="text-xs text-muted-foreground">Notify an alternate contact if you are unavailable.</p>
                  </div>
                  <Switch
                    checked={criticalSettings.escalateToEmail}
                    onCheckedChange={(checked) => handleCriticalChange('escalateToEmail', checked)}
                  />
                </div>

                {criticalSettings.escalateToEmail && (
                  <div className="space-y-2">
                    <Label htmlFor="fallbackEmail">Backup recipient</Label>
                    <Input
                      id="fallbackEmail"
                      type="email"
                      placeholder="incident-response@example.com"
                      value={criticalSettings.fallbackEmail}
                      onChange={(event) => handleCriticalChange('fallbackEmail', event.target.value)}
                      className="rounded-full"
                    />
                    <p className="text-xs text-muted-foreground">We'll only escalate security and financial alerts to this address.</p>
                  </div>
                )}

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="quietHours">Quiet hours</Label>
                    <Select value={criticalSettings.quietHours} onValueChange={(value) => handleCriticalChange('quietHours', value)}>
                      <SelectTrigger id="quietHours" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="22:00-06:00">10pm - 6am</SelectItem>
                        <SelectItem value="21:00-07:00">9pm - 7am</SelectItem>
                        <SelectItem value="00:00-08:00">Midnight - 8am</SelectItem>
                        <SelectItem value="none">No quiet hours</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">Escalations will bypass quiet hours for security threats.</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="escalationThreshold">Escalate if unread for</Label>
                    <Select value={criticalSettings.escalationThreshold} onValueChange={(value) => handleCriticalChange('escalationThreshold', value)}>
                      <SelectTrigger id="escalationThreshold" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 minutes</SelectItem>
                        <SelectItem value="15">15 minutes</SelectItem>
                        <SelectItem value="30">30 minutes</SelectItem>
                        <SelectItem value="60">60 minutes</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">How long to wait before escalating high severity alerts.</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Save Button */}
            <div className="flex justify-end">
              <Button
                onClick={handleSaveSettings}
                className="min-w-32"
                disabled={saveNotificationsMutation.isPending}
              >
                <Save className="h-4 w-4 mr-2" />
                {saveNotificationsMutation.isPending ? "Saving..." : "Save Preferences"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}