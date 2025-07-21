import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Sparkles, History, AlertTriangle, Shield, User, Clock, Activity } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface LogEntry {
  id: string;
  date: string;
  timestamp: string;
  userInitials: string;
  userName: string;
  userRole: string;
  action: string;
  change: string;
  targetType: 'task' | 'project' | 'user' | 'system';
  targetId: string;
  targetName: string;
  ipAddress?: string;
  userAgent?: string;
  isAnomaly?: boolean;
  anomalyReason?: string;
}

interface AuditTrailProps {
  targetName: string;
  targetType: 'task' | 'project' | 'user' | 'system';
  targetId: string;
  logs: LogEntry[];
  showPermissions?: boolean;
  compact?: boolean;
}

export function AuditTrail({ targetName, targetType, targetId, logs, showPermissions = false, compact = false }: AuditTrailProps) {
  const [summary, setSummary] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const { toast } = useToast();

  const summarize = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/ai/summarize-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          logs,
          targetType,
          targetName,
          includeAnomalyDetection: true 
        }),
      });
      
      if (!res.ok) {
        throw new Error('Failed to summarize changes');
      }
      
      const data = await res.json();
      setSummary(data.summary);
      
      // Check for anomalies
      if (data.anomaliesDetected) {
        toast({
          title: "Anomalies Detected",
          description: data.anomalyMessage || "Unusual activity patterns found in audit logs",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error summarizing changes:', error);
      toast({
        title: "Error",
        description: "Failed to generate AI summary",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getActionIcon = (action: string) => {
    switch (action.toLowerCase()) {
      case 'create':
        return <Activity className="h-4 w-4 text-green-600" />;
      case 'update':
        return <Activity className="h-4 w-4 text-blue-600" />;
      case 'delete':
        return <Activity className="h-4 w-4 text-red-600" />;
      case 'simulate':
        return <Activity className="h-4 w-4 text-purple-600" />;
      default:
        return <Activity className="h-4 w-4 text-gray-600" />;
    }
  };

  const getRoleBadgeVariant = (role: string): "default" | "secondary" | "outline" | "destructive" => {
    switch (role.toLowerCase()) {
      case 'admin':
        return 'destructive';
      case 'manager':
        return 'default';
      case 'analyst':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 1) {
      const minutes = Math.floor(diff / (1000 * 60));
      return `${minutes}m ago`;
    } else if (hours < 24) {
      return `${hours}h ago`;
    } else {
      const days = Math.floor(hours / 24);
      return `${days}d ago`;
    }
  };

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <History className="h-4 w-4" />
          <span>{logs.length} change{logs.length !== 1 ? 's' : ''} recorded</span>
        </div>
        {logs.slice(0, 3).map((log) => (
          <div key={log.id} className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>{log.userName} {log.action} {formatTimestamp(log.timestamp)}</span>
          </div>
        ))}
        {logs.length > 3 && (
          <Button variant="link" size="sm" className="text-xs p-0 h-auto">
            View all {logs.length} changes
          </Button>
        )}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Shield className="h-5 w-5 text-blue-950" />
          Permissions & Audit Trail
        </h2>
        {showPermissions && (
          <button
            type="button"
            className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-blue-200 rounded-md hover:bg-gray-50"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log("🔴 MANAGE ROLES BUTTON CLICKED!");
              alert("Manage Roles button clicked! This should work now.");
              
              // Try to get the current page element and find the tabs
              const tabsContainer = document.querySelector('[role="tablist"]');
              console.log("Found tabs container:", tabsContainer);
              
              if (tabsContainer) {
                const permissionsTab = tabsContainer.querySelector('[value="permissions"]');
                console.log("Found permissions tab:", permissionsTab);
                if (permissionsTab) {
                  (permissionsTab as HTMLElement).click();
                }
              }
            }}
          >
            <User className="mr-2 h-4 w-4" />
            Manage Roles
          </button>
        )}
      </div>
      
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-lg">{targetName}</p>
              <p className="text-sm text-gray-600">
                {targetType.charAt(0).toUpperCase() + targetType.slice(1)} Activity Log
              </p>
            </div>
            <Badge variant="outline" className="flex items-center gap-1">
              <History className="h-3 w-3" />
              {logs.length} events
            </Badge>
          </div>

          <div className="flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setShowDetails(!showDetails)}
              className="flex items-center gap-2"
            >
              <History className="h-4 w-4" />
              {showDetails ? 'Hide' : 'Show'} History Details
            </Button>
            <Button 
              variant="outline" 
              onClick={summarize} 
              disabled={isLoading}
              className="border-purple-200 hover:border-purple-300 flex items-center gap-2"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-purple-600" />
              )}
              Summarize Recent Changes
            </Button>
          </div>

          {summary && (
            <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg border border-purple-200">
              <div className="flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-purple-600 mt-0.5" />
                <div className="space-y-2 flex-1">
                  <p className="text-sm font-medium text-purple-900">AI Analysis Summary</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{summary}</p>
                </div>
              </div>
            </div>
          )}

          {showDetails && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">Change Log</p>
                <Button variant="ghost" size="sm" className="text-xs">
                  Export CSV
                </Button>
              </div>
              
              <div className="space-y-2">
                {logs.map((log) => (
                  <div 
                    key={log.id} 
                    className={`flex items-start gap-3 p-3 rounded-lg border ${
                      log.isAnomaly ? 'border-orange-200 bg-orange-50' : 'border-gray-100 bg-gray-50'
                    } hover:bg-gray-100 transition-colors`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="h-8 w-8 flex-shrink-0">
                        <AvatarFallback className="bg-blue-200 text-xs">
                          {log.userInitials}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium">{log.userName}</p>
                          <Badge variant={getRoleBadgeVariant(log.userRole)} className="text-xs">
                            {log.userRole}
                          </Badge>
                          {log.isAnomaly && (
                            <Badge variant="destructive" className="text-xs flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              Anomaly
                            </Badge>
                          )}
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-2 mt-1">
                          {getActionIcon(log.action)}
                          <p className="text-sm text-gray-700">{log.change}</p>
                        </div>
                        
                        {log.isAnomaly && log.anomalyReason && (
                          <p className="text-xs text-orange-700 mt-1 flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            {log.anomalyReason}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}