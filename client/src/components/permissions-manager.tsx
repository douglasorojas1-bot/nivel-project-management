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
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  color: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  lastActive: string;
  status: 'active' | 'inactive';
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
    name: "Manage Tasks",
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
    id: "role1",
    name: "Executive",
    description: "Full access to all features and settings",
    permissions: defaultPermissions,
    color: "bg-purple-100 text-purple-800"
  },
  {
    id: "role2",
    name: "Manager",
    description: "Can manage projects and tasks",
    permissions: defaultPermissions.filter(p => !["perm6", "perm7"].includes(p.id)),
    color: "bg-blue-100 text-blue-800"
  },
  {
    id: "role3",
    name: "Contributor",
    description: "Can edit tasks and view reports",
    permissions: defaultPermissions.filter(p => ["perm1", "perm4", "perm5"].includes(p.id)),
    color: "bg-green-100 text-green-800"
  },
  {
    id: "role4",
    name: "Viewer",
    description: "Read-only access to projects and reports",
    permissions: defaultPermissions.filter(p => ["perm1", "perm5"].includes(p.id)),
    color: "bg-gray-100 text-gray-800"
  }
];

const defaultUsers: User[] = [
  {
    id: "user1",
    name: "John Doe",
    email: "john.doe@company.com",
    role: defaultRoles[0],
    lastActive: "2 minutes ago",
    status: "active"
  },
  {
    id: "user2",
    name: "Jane Smith",
    email: "jane.smith@company.com",
    role: defaultRoles[1],
    lastActive: "1 hour ago",
    status: "active"
  },
  {
    id: "user3",
    name: "Mike Johnson",
    email: "mike.johnson@company.com",
    role: defaultRoles[2],
    lastActive: "3 days ago",
    status: "inactive"
  }
];

export function PermissionsManager() {
  const [users, setUsers] = useState<User[]>(defaultUsers);
  const [roles, setRoles] = useState<Role[]>(defaultRoles);
  const [selectedRole, setSelectedRole] = useState<Role | null>(roles[0]);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserData, setNewUserData] = useState({
    name: "",
    email: "",
    roleId: roles[2].id // Default to Contributor
  });
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserRoleId, setEditingUserRoleId] = useState<string>("");
  const { toast } = useToast();
  
  // Debug all state
  console.log("🔍 PermissionsManager Debug:");
  console.log("  Users count:", users.length);
  console.log("  Users:", users.map(u => ({ id: u.id, name: u.name })));
  console.log("  editingUserId:", editingUserId);
  console.log("  editingUserRoleId:", editingUserRoleId);
  console.log("  Dialog should be open:", !!editingUserId);

  const handleAddUser = () => {
    if (!newUserData.name || !newUserData.email) {
      toast({
        title: "Missing Information",
        description: "Please provide both name and email",
        variant: "destructive"
      });
      return;
    }

    const selectedRole = roles.find(r => r.id === newUserData.roleId);
    if (!selectedRole) return;

    const newUser: User = {
      id: `user${users.length + 1}`,
      name: newUserData.name,
      email: newUserData.email,
      role: selectedRole,
      lastActive: "Just now",
      status: "active"
    };

    setUsers([...users, newUser]);
    setIsAddingUser(false);
    setNewUserData({ name: "", email: "", roleId: roles[2].id });
    
    toast({
      title: "User Added",
      description: `${newUser.name} has been added as ${selectedRole.name}`
    });
  };

  const handleToggleUserStatus = (userId: string) => {
    setUsers(users.map(user => {
      if (user.id === userId) {
        const newStatus = user.status === 'active' ? 'inactive' : 'active';
        toast({
          title: `User ${newStatus === 'active' ? 'Activated' : 'Deactivated'}`,
          description: `${user.name} is now ${newStatus}`
        });
        return { ...user, status: newStatus };
      }
      return user;
    }));
  };

  const handleDeleteUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    setUsers(users.filter(u => u.id !== userId));
    toast({
      title: "User Removed",
      description: `${user.name} has been removed from the system`
    });
  };

  const handleManageRole = (userId: string) => {
    console.log("🚀 handleManageRole called with userId:", userId);
    console.log("🚀 Available users:", users.map(u => u.id));
    const user = users.find(u => u.id === userId);
    if (!user) {
      console.error("❌ User not found:", userId);
      toast({
        title: "Error",
        description: "User not found",
        variant: "destructive"
      });
      return;
    }
    
    console.log("✅ Found user:", user.name, "with role:", user.role.name);
    console.log("✅ Setting editingUserId to:", userId);
    setEditingUserId(userId);
    setEditingUserRoleId(user.role.id);
    
    toast({
      title: "Opening Role Manager",
      description: `Managing role for ${user.name}`
    });
  };

  const handleUpdateUserRole = () => {
    if (!editingUserId) return;
    
    const newRole = roles.find(r => r.id === editingUserRoleId);
    const oldUser = users.find(u => u.id === editingUserId);
    if (!newRole || !oldUser) return;
    
    // Log to audit trail
    const auditEntry = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      user: "John Doe",
      action: "Role Changed",
      details: `Changed ${oldUser.name}'s role from ${oldUser.role.name} to ${newRole.name}`,
      category: "permissions" as const
    };
    
    // Get existing audit logs
    const existingLogs = JSON.parse(localStorage.getItem('auditLogs') || '[]');
    localStorage.setItem('auditLogs', JSON.stringify([auditEntry, ...existingLogs]));
    
    setUsers(users.map(user => {
      if (user.id === editingUserId) {
        toast({
          title: "Role Updated",
          description: `${user.name}'s role changed to ${newRole.name}`
        });
        return { ...user, role: newRole };
      }
      return user;
    }));
    
    setEditingUserId(null);
    setEditingUserRoleId("");
  };

  const handlePermissionToggle = (roleId: string, permissionId: string) => {
    setRoles(roles.map(role => {
      if (role.id === roleId) {
        const hasPermission = role.permissions.some(p => p.id === permissionId);
        const permission = defaultPermissions.find(p => p.id === permissionId);
        
        if (!permission) return role;

        const newPermissions = hasPermission
          ? role.permissions.filter(p => p.id !== permissionId)
          : [...role.permissions, permission];

        toast({
          title: "Permission Updated",
          description: `${permission.name} ${hasPermission ? 'removed from' : 'added to'} ${role.name} role`
        });

        return { ...role, permissions: newPermissions };
      }
      return role;
    }));
  };

  return (
    <div className="space-y-6" data-testid="permissions-manager">
      {/* Test Button for Debugging */}
      <Card>
        <CardHeader>
          <CardTitle>Debug Test</CardTitle>
        </CardHeader>
        <CardContent>
          <Button
            onClick={() => {
              console.log("🧪 TEST BUTTON: Opening role manager for user1");
              handleManageRole("user1");
            }}
            className="mr-4"
          >
            Test: Manage John Doe's Role
          </Button>
          <span className="text-sm text-muted-foreground">
            Dialog should open: {!!editingUserId ? "YES" : "NO"}
          </span>
        </CardContent>
      </Card>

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
                <Button size="sm">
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
                      value={newUserData.roleId} 
                      onValueChange={(value) => setNewUserData({ ...newUserData, roleId: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map(role => (
                          <SelectItem key={role.id} value={role.id}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2 pt-4">
                    <Button variant="outline" onClick={() => setIsAddingUser(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddUser}>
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
                    Change the role for {users.find(u => u.id === editingUserId)?.name}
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
                          <SelectItem key={role.id} value={role.id}>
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
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleUpdateUserRole}>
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
                    <div className="text-xs text-muted-foreground mt-1">Last active: {user.lastActive}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={user.role.color}>{user.role.name}</Badge>
                  {/* Test Button - Simple Implementation */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      console.log("🟦 SIMPLE BUTTON CLICKED for user:", user.id, user.name);
                      handleManageRole(user.id);
                    }}
                  >
                    <Settings className="h-4 w-4 mr-1" />
                    Manage Role
                  </Button>
                  <Switch
                    checked={user.status === 'active'}
                    onCheckedChange={() => handleToggleUserStatus(user.id)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteUser(user.id)}
                    className="text-red-600 hover:text-red-700"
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
                      <Badge className={role.color}>{role.name}</Badge>
                      <div className="text-sm text-muted-foreground mt-1">{role.description}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {role.permissions.length} permissions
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
                  const hasPermission = selectedRole?.permissions.some(p => p.id === permission.id) ?? false;
                  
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
                        onCheckedChange={() => handlePermissionToggle(selectedRole!.id, permission.id)}
                        disabled={selectedRole?.name === 'Executive'} // Prevent removing permissions from Executive role
                      />
                    </div>
                  );
                })}
              </div>
              {selectedRole?.name === 'Executive' && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground bg-yellow-50 p-3 rounded-lg">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  Executive role has full system access and cannot be modified
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}