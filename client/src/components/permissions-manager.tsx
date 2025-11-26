import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
// NEW: Dynamic Data Management
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Shield,
  Users,
  Eye,
  Edit,
  Trash2,
  Plus,
  Check,
  X,
  Lock,
  Unlock,
  UserPlus,
  Settings,
  AlertCircle
} from "lucide-react";

interface Permission {
  id: string;
  name: string;
  description: string;
  resource: string;
  actions: string[];
}

interface Role {
  id: number;
  name: string;
  description: string;
  permissions: string; // JSON string
  createdAt: Date;
}

interface User {
  id: number;
  name: string;
  email: string;
  roleId: number | null;
  status: "active" | "inactive" | "suspended";
  lastActive: Date | null;
  createdAt: Date;
}

const defaultPermissions: Permission[] = [
  {
    id: "perm1",
    name: "View Projects",
    description: "Can view project details and dashboards",
    resource: "projects",
    actions: ["read"]
  },
  {
    id: "perm2",
    name: "Edit Projects",
    description: "Can modify project settings and details",
    resource: "projects",
    actions: ["read", "write", "update"]
  },
  {
    id: "perm3",
    name: "Delete Projects",
    description: "Can delete projects and all associated data",
    resource: "projects",
    actions: ["read", "write", "update", "delete"]
  },
  {
    id: "perm4",
    name: "Manage Activities",
    description: "Can create, edit, and delete tasks",
    resource: "tasks",
    actions: ["read", "write", "update", "delete"]
  },
  {
    id: "perm5",
    name: "View Reports",
    description: "Can access financial and schedule reports",
    resource: "reports",
    actions: ["read"]
  },
  {
    id: "perm6",
    name: "Manage Users",
    description: "Can add, edit, and remove users",
    resource: "users",
    actions: ["read", "write", "update", "delete"]
  },
  {
    id: "perm7",
    name: "System Settings",
    description: "Can modify system-wide settings",
    resource: "system",
    actions: ["read", "write", "update"]
  }
];

const defaultRoles: Role[] = [
  {
    id: 1,
    name: "Admin",
    description: "Full access to all features and settings",
    permissions: JSON.stringify(defaultPermissions),
    createdAt: new Date()
  },
  {
    id: 2,
    name: "Manager",
    description: "Can manage projects and tasks",
          permissions: JSON.stringify(defaultPermissions.filter(p => !["perm6", "perm7"].includes(p.id))),
    createdAt: new Date()
  },
  {
    id: 3,
    name: "Contributor",
    description: "Can edit tasks and view reports",
          permissions: JSON.stringify(defaultPermissions.filter(p => ["perm1", "perm4", "perm5"].includes(p.id))),
    createdAt: new Date()
  },
  {
    id: 4,
    name: "Viewer",
    description: "Read-only access to projects and reports",
          permissions: JSON.stringify(defaultPermissions.filter(p => ["perm1", "perm5"].includes(p.id))),
    createdAt: new Date()
  }
];

const defaultUsers: User[] = [
  {
    id: 1,
    name: "John Doe",
    email: "john.doe@company.com",
    roleId: 1,
    status: "active",
    lastActive: new Date("2023-10-27T10:00:00Z"),
    createdAt: new Date("2023-10-27T09:00:00Z")
  },
  {
    id: 2,
    name: "Jane Smith",
    email: "jane.smith@company.com",
    roleId: 2,
    status: "active",
    lastActive: new Date("2023-10-27T11:00:00Z"),
    createdAt: new Date("2023-10-27T10:00:00Z")
  },
  {
    id: 3,
    name: "Mike Johnson",
    email: "mike.johnson@company.com",
    roleId: 3,
    status: "inactive",
    lastActive: new Date("2023-10-25T10:00:00Z"),
    createdAt: new Date("2023-10-25T09:00:00Z")
  }
];

export function PermissionsManager() {
  // NEW: Dynamic Data Management - Replace hardcoded state with API calls
  const { data: users = [], isLoading: usersLoading, error: usersError } = useQuery<User[]>({
    queryKey: ['/api/users'],
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  const { data: roles = [], isLoading: rolesLoading, error: rolesError } = useQuery<Role[]>({
    queryKey: ['/api/roles'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Local UI state only
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserData, setNewUserData] = useState({
    name: "",
    email: "",
    roleId: roles[2]?.id || 3 // Default to Contributor
  });
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserRoleId, setEditingUserRoleId] = useState<string>("");

  // Set default selected role when roles are loaded
  useState(() => {
    if (roles.length > 0 && !selectedRole) {
      setSelectedRole(roles[0]);
    }
  });

  // NEW: Mutation for creating users
  const createUserMutation = useMutation({
    mutationFn: async (userData: { name: string; email: string; roleId: number }) => {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      if (!response.ok) throw new Error('Failed to create user');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "User Added",
        description: "User has been successfully added"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create user",
        variant: "destructive"
      });
    }
  });

  // NEW: Mutation for updating users
  const updateUserMutation = useMutation({
    mutationFn: async ({ userId, updates }: { userId: number; updates: Partial<User> }) => {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update user');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "User Updated",
        description: "User has been successfully updated"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update user",
        variant: "destructive"
      });
    }
  });

  // NEW: Mutation for deleting users
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete user');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "User Deleted",
        description: "User has been successfully deleted"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete user",
        variant: "destructive"
      });
    }
  });

  // NEW: Mutation for updating roles
  const updateRoleMutation = useMutation({
    mutationFn: async ({ roleId, updates }: { roleId: number; updates: Partial<Role> }) => {
      const response = await fetch(`/api/roles/${roleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update role');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      toast({
        title: "Role Updated",
        description: "Role permissions have been successfully updated"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update role",
        variant: "destructive"
      });
    }
  });

  // NEW: Mutation for creating audit logs
  const createAuditLogMutation = useMutation({
    mutationFn: async (auditData: { action: string; entityType: string; entityId: string; newValue?: any; oldValue?: any }) => {
      const response = await fetch('/api/audit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(auditData),
      });
      if (!response.ok) throw new Error('Failed to create audit log');
      return response.json();
    }
  });


  const handleAddUser = () => {
    if (!newUserData.name || !newUserData.email) {
      toast({
        title: "Missing Information",
        description: "Please provide both name and email",
        variant: "destructive"
      });
      return;
    }

    createUserMutation.mutate({
      name: newUserData.name,
      email: newUserData.email,
      roleId: newUserData.roleId
    });

    setIsAddingUser(false);
    setNewUserData({ name: "", email: "", roleId: roles[2]?.id || 3 });
  };

  const handleToggleUserStatus = (userId: string) => {
    const user = users.find(u => u.id.toString() === userId);
    if (!user) return;

    updateUserMutation.mutate({ userId: user.id, updates: { status: user.status === 'active' ? 'inactive' : 'active' } });
  };

  const handleDeleteUser = (userId: string) => {
    const user = users.find(u => u.id.toString() === userId);
    if (!user) return;

    deleteUserMutation.mutate(user.id);
  };

  const handleManageRole = (userId: string) => {
    console.log("🚀 handleManageRole called with userId:", userId);
    console.log("🚀 Available users:", users.map(u => u.id));
    const user = users.find(u => u.id.toString() === userId);
    if (!user) {
      console.error("❌ User not found:", userId);
      toast({
        title: "Error",
        description: "User not found",
        variant: "destructive"
      });
      return;
    }
    
    console.log("✅ Found user:", user.name, "with role:", user.roleId);
    console.log("✅ Setting editingUserId to:", userId);
    setEditingUserId(userId);
    setEditingUserRoleId(user.roleId?.toString() || "");
    
    toast({
      title: "Opening Role Manager",
      description: `Managing role for ${user.name}`
    });
  };

  const handleUpdateUserRole = () => {
    if (!editingUserId) return;
    
    const user = users.find(u => u.id.toString() === editingUserId);
    const newRole = roles.find(r => r.id.toString() === editingUserRoleId);
    const oldRole = roles.find(r => r.id === user?.roleId);
    if (!newRole || !user) return;
    
    // Log to audit trail using backend API
    createAuditLogMutation.mutate({
      action: 'ROLE_CHANGE',
      entityType: 'User',
      entityId: user.id.toString(),
      oldValue: { roleId: user.roleId, roleName: oldRole?.name },
      newValue: { roleId: newRole.id, roleName: newRole.name }
    });
    
    updateUserMutation.mutate({ userId: user.id, updates: { roleId: newRole.id } });
    
    setEditingUserId(null);
    setEditingUserRoleId("");
  };

  const handlePermissionToggle = (roleId: string, permissionId: string) => {
    const role = roles.find(r => r.id.toString() === roleId);
    if (!role) return;

    const permission = defaultPermissions.find(p => p.id === permissionId);
    if (!permission) return;

    const currentPermissions = JSON.parse(role.permissions);
    const hasPermission = currentPermissions.some((p: any) => p.id === permissionId);

    const newPermissions = hasPermission
      ? currentPermissions.filter((p: any) => p.id !== permissionId)
      : [...currentPermissions, permission];

    // Update role permissions via API
    updateRoleMutation.mutate({ 
      roleId: role.id, 
      updates: { permissions: JSON.stringify(newPermissions) } 
    });

    // Log to audit trail
    createAuditLogMutation.mutate({
      action: hasPermission ? 'PERMISSION_REMOVED' : 'PERMISSION_ADDED',
      entityType: 'Role',
      entityId: role.id.toString(),
      oldValue: { permissions: currentPermissions },
      newValue: { permissions: newPermissions, permissionName: permission.name }
    });
  };

  return (
    <div className="space-y-6" data-testid="permissions-manager">
      {/* User Management Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              User Management
            </CardTitle>
            <Dialog open={isAddingUser} onOpenChange={setIsAddingUser}>
              <DialogTrigger asChild>
                <Button size="sm" className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add User
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New User</DialogTitle>
                  <DialogDescription>
                    Enter the details for the new user
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div>
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      value={newUserData.name}
                      onChange={(e) => setNewUserData({ ...newUserData, name: e.target.value })}
                      placeholder="Enter full name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={newUserData.email}
                      onChange={(e) => setNewUserData({ ...newUserData, email: e.target.value })}
                      placeholder="Enter email address"
                    />
                  </div>
                  <div>
                    <Label htmlFor="role">Role</Label>
                    <Select 
                      value={newUserData.roleId.toString()} 
                      onValueChange={(value) => setNewUserData({ ...newUserData, roleId: parseInt(value, 10) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map(role => (
                          <SelectItem key={role.id} value={role.id.toString()}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2 pt-4">
                    <Button variant="outline" onClick={() => setIsAddingUser(false)} className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30">
                      Cancel
                    </Button>
                    <Button onClick={handleAddUser} className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border">
                      Add User
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            
            {/* Manage Role Dialog */}
            <Dialog open={!!editingUserId} onOpenChange={(open) => {
              console.log("Dialog open state changed:", open, "editingUserId:", editingUserId);
              if (!open) {
                setEditingUserId(null);
                setEditingUserRoleId("");
              }
            }}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Manage User Role</DialogTitle>
                  <DialogDescription>
                    Change the role for {users.find(u => u.id.toString() === editingUserId)?.name}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div>
                    <Label htmlFor="role-select">Select New Role</Label>
                    <Select 
                      value={editingUserRoleId} 
                      onValueChange={setEditingUserRoleId}
                    >
                      <SelectTrigger id="role-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map(role => (
                          <SelectItem key={role.id} value={role.id.toString()}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2 pt-4">
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setEditingUserId(null);
                        setEditingUserRoleId("");
                      }}
                      className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30"
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleUpdateUserRole} className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border">
                      Update Role
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {users.map(user => (
              <div key={user.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center font-semibold">
                    {user.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <div className="font-medium">{user.name}</div>
                    <div className="text-sm text-muted-foreground">{user.email}</div>
                    <div className="text-xs text-muted-foreground mt-1">Last active: {user.lastActive ? new Date(user.lastActive).toLocaleDateString() : 'N/A'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={roles.find(r => r.id.toString() === user.roleId?.toString())?.name.toLowerCase().replace(/\s/g, '-') + ' text-white'}>
                    {roles.find(r => r.id.toString() === user.roleId?.toString())?.name}
                  </Badge>
                  {/* Test Button - Simple Implementation */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      console.log("🟦 SIMPLE BUTTON CLICKED for user:", user.id, user.name);
                      handleManageRole(user.id.toString());
                    }}
                    className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30"
                  >
                    <Settings className="h-4 w-4 mr-1" />
                    Manage Role
                  </Button>
                  <Switch
                    checked={user.status === 'active'}
                    onCheckedChange={() => handleToggleUserStatus(user.id.toString())}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteUser(user.id.toString())}
                    className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Role & Permissions Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Role Permissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Role Selector */}
            <div className="space-y-4">
              <h3 className="font-medium text-sm text-muted-foreground">Select Role</h3>
              {roles.map(role => (
                <div
                  key={role.id}
                  onClick={() => setSelectedRole(role)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedRole?.id === role.id
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <Badge className={role.name.toLowerCase().replace(/\s/g, '-') + ' text-white'}>
                        {role.name}
                      </Badge>
                      <div className="text-sm text-muted-foreground mt-1">{role.description}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {JSON.parse(role.permissions).length} permissions
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Permissions Grid */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-medium text-sm text-muted-foreground">
                Permissions for {selectedRole?.name}
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {defaultPermissions.map(permission => {
                                     const hasPermission = JSON.parse(selectedRole?.permissions || '[]').some((p: any) => p.id === permission.id);
                  
                  return (
                    <div
                      key={permission.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        {hasPermission ? (
                          <Check className="h-5 w-5 text-green-600" />
                        ) : (
                          <X className="h-5 w-5 text-gray-400" />
                        )}
                        <div>
                          <div className="font-medium">{permission.name}</div>
                          <div className="text-sm text-muted-foreground">{permission.description}</div>
                          <div className="flex gap-2 mt-1">
                            {permission.actions.map(action => (
                              <Badge key={action} variant="secondary" className="text-xs">
                                {action}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                      <Switch
                        checked={hasPermission}
                        onCheckedChange={() => handlePermissionToggle(selectedRole!.id.toString(), permission.id)}
                        disabled={selectedRole?.name === 'Admin'} // Prevent removing permissions from Admin role
                      />
                    </div>
                  );
                })}
              </div>
              {selectedRole?.name === 'Admin' && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground bg-yellow-50 p-3 rounded-lg">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  Admin role has full system access and cannot be modified
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}