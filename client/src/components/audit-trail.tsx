import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, History, AlertTriangle, Shield, User, Clock, Activity, Search, Filter, ExternalLink } from 'lucide-react';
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
  onSwitchToPermissions?: () => void;
}

export function AuditTrail({ targetName, targetType, targetId, logs, showPermissions = false, compact = false, onSwitchToPermissions }: AuditTrailProps) {
  const [summary, setSummary] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showDetails, setShowDetails] = useState(true); // Show details by default
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState('all');
  const [filterUser, setFilterUser] = useState('all');
  const { toast } = useToast();

  // Filter logs based on search term and filters
  const filteredLogs = logs.filter(log => {
    const matchesSearch = searchTerm === '' || 
      log.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.change.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.targetName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = filterAction === 'all' || log.action === filterAction;
    const matchesUser = filterUser === 'all' || log.userName === filterUser;
    
    return matchesSearch && matchesAction && matchesUser;
  });

  // Get unique actions and users for filter dropdowns
  const uniqueActions = [...new Set(logs.map(log => log.action))];
  const uniqueUsers = [...new Set(logs.map(log => log.userName))];

  // Function to handle clicking on a referenced object
  const handleObjectClick = (log: LogEntry) => {
    const { targetType, targetId } = log;
    
    // Navigate to the referenced object based on type
    switch (targetType) {
      case 'project':
        window.location.href = `/projects/${targetId}`;
        break;
      case 'task':
        // Find the project for this task and navigate to schedule
        window.location.href = `/schedule/1#task-${targetId}`;
        break;
      case 'user':
        // Stay on permissions page but could scroll to user
        break;
      case 'system':
        // System logs don't have a specific navigation target
        break;
    }
  };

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
          <span>{filteredLogs.length} change{filteredLogs.length !== 1 ? 's' : ''} recorded</span>
        </div>
        {filteredLogs.slice(0, 3).map((log) => (
          <div key={log.id} className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>{log.userName} {log.action} {formatTimestamp(log.timestamp)}</span>
            {(log.targetType === 'project' || log.targetType === 'task') && (
              <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0 hover:bg-blue-50"
                onClick={() => handleObjectClick(log)}
              >
                <ExternalLink className="h-3 w-3 text-blue-600" />
              </Button>
            )}
          </div>
        ))}
        {filteredLogs.length > 3 && (
          <Button variant="link" size="sm" className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border text-xs">
            View all {filteredLogs.length} changes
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
          Audit Trail - {targetName}
        </h2>
        <div className="text-sm text-muted-foreground">
          {filteredLogs.length} of {logs.length} entries
        </div>
      </div>

      {/* Search and Filter Controls */}
      <div className="flex flex-col sm:flex-row gap-4 p-4 bg-muted/30 rounded-lg">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by user, action, or target..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Select value={filterAction} onValueChange={setFilterAction}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {uniqueActions.map(action => (
                <SelectItem key={action} value={action}>
                  {action.charAt(0).toUpperCase() + action.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterUser} onValueChange={setFilterUser}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="User" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Users</SelectItem>
              {uniqueUsers.map(user => (
                <SelectItem key={user} value={user}>
                  {user}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchTerm('');
              setFilterAction('all');
              setFilterUser('all');
            }}
            className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30"
          >
            <Filter className="h-4 w-4 mr-2" />
            Clear
          </Button>
        </div>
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
              {filteredLogs.length} of {logs.length} events
            </Badge>
          </div>

          <div className="flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setShowDetails(!showDetails)}
              className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border flex items-center gap-2"
            >
              <History className="h-4 w-4" />
              {showDetails ? 'Hide' : 'Show'} History Details
            </Button>
            <Button 
              variant="outline" 
              onClick={summarize} 
              disabled={isLoading}
              className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 flex items-center gap-2"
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
                <Button variant="ghost" size="sm" className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border text-xs">
                  Export CSV
                </Button>
              </div>
              
              <div className="space-y-2">
                {/* Debug info for user */}
                <div className="text-xs text-muted-foreground mb-2 p-2 bg-muted/30 rounded">
                  Debug: Received {logs.length} total logs, showing {filteredLogs.length} filtered logs
                </div>
                
                {filteredLogs.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>No audit logs match your search criteria</p>
                    <p className="text-xs mt-1">Total logs available: {logs.length}</p>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border mt-2"
                      onClick={() => {
                        setSearchTerm('');
                        setFilterAction('all');
                        setFilterUser('all');
                      }}
                    >
                      Clear filters
                    </Button>
                  </div>
                ) : (
                  filteredLogs.map((log) => (
                    <div 
                      key={log.id} 
                      className={`group flex items-start gap-3 p-3 rounded-lg border ${
                        log.isAnomaly ? 'border-orange-200 bg-orange-50' : 'border-gray-100 bg-gray-50'
                      } hover:bg-gray-100 transition-colors ${
                        (log.targetType === 'project' || log.targetType === 'task') ? 'cursor-pointer' : ''
                      }`}
                      onClick={() => (log.targetType === 'project' || log.targetType === 'task') && handleObjectClick(log)}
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
                        {(log.targetType === 'project' || log.targetType === 'task') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0 ml-2 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleObjectClick(log);
                            }}
                          >
                            <ExternalLink className="h-3 w-3 text-blue-600" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                  ))
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}