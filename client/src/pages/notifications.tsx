import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import Navigation from "@/components/navigation";
import { 
  Bell, 
  Mail, 
  Smartphone, 
  AlertTriangle, 
  CheckCircle, 
  Calendar,
  BarChart3,
  Users,
  Clock,
  DollarSign,
  Save,
  Trash2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Notifications() {
  const { toast } = useToast();
  
  const [emailSettings, setEmailSettings] = useState({
    projectUpdates: true,
    taskDeadlines: true,
    budgetAlerts: false,
    systemUpdates: true,
    weeklyReports: true,
    monthlyReports: false,
    teamInvites: true,
    securityAlerts: true
  });

  const [pushSettings, setPushSettings] = useState({
    projectUpdates: false,
    taskDeadlines: true,
    budgetAlerts: true,
    systemUpdates: false,
    teamInvites: true,
    securityAlerts: true
  });

  const [frequency, setFrequency] = useState({
    digest: "daily",
    reports: "weekly"
  });

  const recentNotifications = [
    {
      id: 1,
      type: "task",
      title: "Task deadline approaching",
      message: "Foundation Excavation due in 2 days",
      time: "5 min ago",
      read: false,
      icon: AlertTriangle,
      color: "text-amber-500"
    },
    {
      id: 2,
      type: "budget",
      title: "Budget threshold reached",
      message: "Brooklyn Heights project at 75% budget",
      time: "1 hour ago", 
      read: true,
      icon: DollarSign,
      color: "text-blue-500"
    },
    {
      id: 3,
      type: "system",
      title: "Weekly report generated",
      message: "Your weekly project summary is ready",
      time: "2 hours ago",
      read: false,
      icon: BarChart3,
      color: "text-green-500"
    },
    {
      id: 4,
      type: "team",
      title: "Team member added",
      message: "Sarah Johnson joined Manhattan Office project",
      time: "1 day ago",
      read: true,
      icon: Users,
      color: "text-purple-500"
    }
  ];

  const handleEmailToggle = (setting: string, value: boolean) => {
    setEmailSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handlePushToggle = (setting: string, value: boolean) => {
    setPushSettings(prev => ({ ...prev, [setting]: value }));
  };

  const handleSave = () => {
    toast({
      title: "Preferences Saved",
      description: "Your notification preferences have been updated.",
    });
  };

  const clearAllNotifications = () => {
    toast({
      title: "Notifications Cleared",
      description: "All notifications have been cleared.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Notifications</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Manage your notification preferences and recent activity
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Notification Preferences */}
            <div className="lg:col-span-2 space-y-6">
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
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Project Updates</Label>
                      <p className="text-xs text-muted-foreground">Progress updates and milestones</p>
                    </div>
                    <Switch
                      checked={emailSettings.projectUpdates}
                      onCheckedChange={(checked) => handleEmailToggle('projectUpdates', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Task Deadlines</Label>
                      <p className="text-xs text-muted-foreground">Reminders for upcoming deadlines</p>
                    </div>
                    <Switch
                      checked={emailSettings.taskDeadlines}
                      onCheckedChange={(checked) => handleEmailToggle('taskDeadlines', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Budget Alerts</Label>
                      <p className="text-xs text-muted-foreground">Budget thresholds and overruns</p>
                    </div>
                    <Switch
                      checked={emailSettings.budgetAlerts}
                      onCheckedChange={(checked) => handleEmailToggle('budgetAlerts', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Weekly Reports</Label>
                      <p className="text-xs text-muted-foreground">Automated project summaries</p>
                    </div>
                    <Switch
                      checked={emailSettings.weeklyReports}
                      onCheckedChange={(checked) => handleEmailToggle('weeklyReports', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Team Invitations</Label>
                      <p className="text-xs text-muted-foreground">New team member invites</p>
                    </div>
                    <Switch
                      checked={emailSettings.teamInvites}
                      onCheckedChange={(checked) => handleEmailToggle('teamInvites', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Security Alerts</Label>
                      <p className="text-xs text-muted-foreground">Login and security notifications</p>
                    </div>
                    <Switch
                      checked={emailSettings.securityAlerts}
                      onCheckedChange={(checked) => handleEmailToggle('securityAlerts', checked)}
                    />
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
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Task Deadlines</Label>
                      <p className="text-xs text-muted-foreground">Urgent deadline reminders</p>
                    </div>
                    <Switch
                      checked={pushSettings.taskDeadlines}
                      onCheckedChange={(checked) => handlePushToggle('taskDeadlines', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Budget Alerts</Label>
                      <p className="text-xs text-muted-foreground">Critical budget notifications</p>
                    </div>
                    <Switch
                      checked={pushSettings.budgetAlerts}
                      onCheckedChange={(checked) => handlePushToggle('budgetAlerts', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Team Invitations</Label>
                      <p className="text-xs text-muted-foreground">Instant team notifications</p>
                    </div>
                    <Switch
                      checked={pushSettings.teamInvites}
                      onCheckedChange={(checked) => handlePushToggle('teamInvites', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Security Alerts</Label>
                      <p className="text-xs text-muted-foreground">Immediate security warnings</p>
                    </div>
                    <Switch
                      checked={pushSettings.securityAlerts}
                      onCheckedChange={(checked) => handlePushToggle('securityAlerts', checked)}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Frequency Settings */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Frequency Settings</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="digest">Email Digest</Label>
                      <Select value={frequency.digest} onValueChange={(value) => setFrequency(prev => ({ ...prev, digest: value }))}>
                        <SelectTrigger id="digest" className="rounded-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="realtime">Real-time</SelectItem>
                          <SelectItem value="hourly">Hourly</SelectItem>
                          <SelectItem value="daily">Daily</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="never">Never</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="reports">Report Frequency</Label>
                      <Select value={frequency.reports} onValueChange={(value) => setFrequency(prev => ({ ...prev, reports: value }))}>
                        <SelectTrigger id="reports" className="rounded-full">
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
                  </div>
                </CardContent>
              </Card>

              {/* Save Button */}
              <div className="flex justify-end">
                <Button onClick={handleSave}>
                  <Save className="h-4 w-4 mr-2" />
                  Save Preferences
                </Button>
              </div>
            </div>

            {/* Recent Notifications */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="h-5 w-5 text-primary" />
                      <CardTitle className="text-lg">Recent Activity</CardTitle>
                    </div>
                    <Button variant="outline" size="sm" onClick={clearAllNotifications}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentNotifications.map((notification) => (
                      <div key={notification.id} className={`p-3 rounded-lg border ${!notification.read ? 'bg-muted/30' : ''}`}>
                        <div className="flex items-start gap-3">
                          <notification.icon className={`h-4 w-4 mt-1 ${notification.color}`} />
                          <div className="flex-1 space-y-1">
                            <div className="flex items-start justify-between">
                              <p className="text-sm font-medium text-foreground">
                                {notification.title}
                              </p>
                              {!notification.read && (
                                <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1.5"></div>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {notification.message}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {notification.time}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}