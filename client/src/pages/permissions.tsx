import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PermissionsManager } from "@/components/permissions-manager";
import { AuditTrail } from "@/components/audit-trail";
import { Button } from "@/components/ui/button";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { 
  Shield, 
  History,
  BarChart3,
  Download,
  AlertTriangle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/navigation";
import { UserProfileDropdown } from "@/components/user-profile-dropdown";
import { useUser } from "@/contexts/user-context";
import { Link } from "wouter";

export default function Permissions() {
  const permissionsFeatureEnabled = import.meta.env.DEV;
  const [activeTab, setActiveTab] = useState("permissions");
  const { user, isLoggedIn } = useUser();

  if (!permissionsFeatureEnabled) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="pt-24 px-6">
          <div className="max-w-3xl mx-auto rounded-xl border bg-card p-8 text-center">
            <h1 className="text-2xl font-semibold text-foreground">Permissions Admin Unavailable</h1>
            <p className="text-sm text-muted-foreground mt-2">
              This page is not enabled in production yet.
            </p>
            <Link href="/dashboard">
              <Button className="mt-5">Back to Dashboard</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }
  
  // Fetch real audit logs from API
  const { data: auditLogs = [], isLoading: auditLoading, error, refetch } = useQuery({
    queryKey: ['/api/audit-logs'],
    refetchInterval: 3000, // Refresh every 3 seconds to see new audit entries
    select: (data: any[]) => {
      console.log('🔍 Audit Logs received from API:', data);
      // Transform API data to match component interface
      return data.map((log: any) => ({
        id: log.id,
        date: log.date,
        timestamp: log.timestamp,
        userInitials: log.userInitials,
        userName: log.userName,
        userRole: log.userRole,
        action: log.action,
        change: log.change,
        targetType: log.targetType,
        targetId: log.targetId,
        targetName: log.targetName,
        isAnomaly: log.isAnomaly || false,
        anomalyReason: log.anomalyReason
      }));
    }
  });
  
  // Calculate permission analytics based on real data
  const roleDistribution = {
    Director: 1,
    Manager: 1,
    Contributor: 1,
    Viewer: 0
  };
  
  const recentActivity = {
    logins: 47,
    changes: auditLogs.length, // Use real audit log count
    anomalies: auditLogs.filter(log => log.isAnomaly).length // Count real anomalies
  };
  
  const handleExportAuditLog = () => {
    // In a real app, this would generate and download a CSV/PDF report
    const csvContent = auditLogs.map((log: any) => 
      `${log.date},${log.timestamp},${log.userName},${log.action},${log.change}`
    ).join('\n');
    
    const blob = new Blob([`Date,Time,User,Action,Change\n${csvContent}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">Nivel</h1>
              </Link>
              <Navigation />
            </div>
            <div className="flex items-center space-x-4">
              {isLoggedIn && user ? (
                <UserProfileDropdown user={user} />
              ) : (
                <Link href="/login">
                  <span className="text-primary hover:text-primary/90 cursor-pointer font-medium transition-colors">
                    Sign In
                  </span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="mx-12 sm:mx-16 lg:mx-18 my-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">
          Project Settings
        </h1>
        <p className="text-muted-foreground mt-2">
          Manage user access, roles, and monitor project activity
        </p>
      </div>

      {/* Security Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-bold text-foreground">
              Active Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">3</div>
            <p className="text-xs text-muted-foreground">2 active today</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-bold text-foreground">
              Total Roles
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">4</div>
            <div className="flex gap-1 mt-1">
              <Badge variant="secondary" className="text-xs">Dir: 1</Badge>
              <Badge variant="secondary" className="text-xs">Mgr: 1</Badge>
              <Badge variant="secondary" className="text-xs">Contrib: 1</Badge>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-bold text-foreground">
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{recentActivity.changes}</div>
            <p className="text-xs text-muted-foreground">changes today</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-bold text-foreground">
              Security Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              <span className="text-2xl font-bold">{recentActivity.anomalies}</span>
            </div>
            <p className="text-xs text-muted-foreground">anomalies detected</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="permissions">
            <Shield className="h-4 w-4 mr-2" />
            Roles & Permissions
          </TabsTrigger>
          <TabsTrigger value="audit">
            <History className="h-4 w-4 mr-2" />
            Audit Trail
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart3 className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="permissions" className="space-y-4">
          <PermissionsManager />
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>System Audit Trail</CardTitle>
                <Button size="sm" variant="outline" onClick={handleExportAuditLog} className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30">
                  <Download className="h-4 w-4 mr-2" />
                  Export Log
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4 p-3 bg-muted/30 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Button onClick={() => refetch()} variant="outline" size="sm" className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30">
                      Refresh Audit Data
                    </Button>
                    <Badge variant="outline" className="font-mono">
                      {auditLogs.length} entries loaded
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Auto-refresh every 3s
                  </div>
                </div>
                {error && (
                  <div className="text-red-500 text-sm mt-2 p-2 bg-red-50 rounded">
                    <AlertTriangle className="h-4 w-4 inline mr-1" />
                    Error: {error.message}
                  </div>
                )}
                {auditLogs.length > 0 && (
                  <div className="text-xs text-green-600 mt-2">
                    ✓ Audit system operational - Last entry: {new Date(auditLogs[0]?.timestamp).toLocaleTimeString()}
                  </div>
                )}
              </div>
              {auditLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <AuditTrail 
                  targetName="System"
                  targetType="system"
                  targetId="system"
                  logs={auditLogs}
                  showPermissions={true}
                  onSwitchToPermissions={() => setActiveTab("permissions")}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Access Patterns</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>Peak Hours</span>
                      <span className="font-medium">9 AM - 11 AM</span>
                    </div>
                                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: '75%' }} />
                </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>Weekend Activity</span>
                      <span className="font-medium">12%</span>
                    </div>
                                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-success" style={{ width: '12%' }} />
                </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>Mobile Access</span>
                      <span className="font-medium">34%</span>
                    </div>
                                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: '34%' }} />
                </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Permission Usage</CardTitle>
              </CardHeader>
              <CardContent>
                            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">View Projects</span>
                <Badge>247 uses</Badge>
              </div>
                                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">Edit Tasks</span>
                <Badge>156 uses</Badge>
              </div>
                                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">View Reports</span>
                <Badge>89 uses</Badge>
              </div>
                                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">System Settings</span>
                <Badge variant="secondary">12 uses</Badge>
              </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Security Events</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    <div>
                      <div className="font-medium">Multiple Failed Login Attempts</div>
                      <div className="text-sm text-muted-foreground">
                        3 failed attempts from IP 192.168.1.42
                      </div>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground">2 hours ago</span>
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Shield className="h-5 w-5 text-green-600" />
                    <div>
                      <div className="font-medium">Permission Grant</div>
                      <div className="text-sm text-muted-foreground">
                        Manager role granted to jane.smith@company.com
                      </div>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground">Yesterday</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
}
