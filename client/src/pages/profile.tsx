import { useState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Navigation from "@/components/navigation";
import { Mail, Phone, MapPin, Camera, Save, Edit3, Upload, ShieldCheck, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

export default function Profile() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [isEditing, setIsEditing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch current user profile
  const { data: profile, isLoading } = useQuery({
    queryKey: ["/api/profile"],
  });
  const { data: projectsForStats = [], isLoading: isLoadingProjectsForStats } =
    useQuery<any[]>({
      queryKey: ["/api/projects", "profile-quick-stats"],
      queryFn: async () => {
        const response = await fetch("/api/projects?limit=200&offset=0", {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error("Failed to load projects for profile stats");
        }
        const payload = await response.json();
        return Array.isArray(payload) ? payload : [];
      },
      staleTime: 30_000,
    });

  const projectDashboardQueries = useQueries({
    queries: projectsForStats.map((project) => ({
      queryKey: [`/api/projects/${project.id}/dashboard`, "profile-quick-stats"],
      queryFn: async () => {
        const response = await fetch(`/api/projects/${project.id}/dashboard`, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error(`Failed to load dashboard for project ${project.id}`);
        }
        return response.json();
      },
      staleTime: 30_000,
      enabled: Number.isFinite(project?.id),
    })),
  });

  const activeProjectsCount = useMemo(() => {
    const now = Date.now();
    return projectsForStats.filter((project) => {
      const explicitStatus = String(project?.status ?? "").toLowerCase();
      if (explicitStatus === "completed" || explicitStatus === "archived") return false;
      if (explicitStatus === "active") return true;
      const start = project?.startDate ? new Date(project.startDate).getTime() : Number.NaN;
      const end = project?.endDate ? new Date(project.endDate).getTime() : Number.NaN;
      if (!Number.isFinite(start) || !Number.isFinite(end)) return true;
      return now >= start && now <= end;
    }).length;
  }, [projectsForStats]);

  const completedActivitiesCount = useMemo(() => {
    return projectDashboardQueries.reduce((sum, queryResult) => {
      const tasks = Array.isArray((queryResult.data as any)?.tasks)
        ? ((queryResult.data as any).tasks as any[])
        : [];
      return (
        sum +
        tasks.filter((task) => {
          const status = String(task?.status ?? "").toLowerCase();
          return status === "complete" || status === "completed";
        }).length
      );
    }, 0);
  }, [projectDashboardQueries]);

  const isQuickStatsLoading =
    isLoadingProjectsForStats || projectDashboardQueries.some((query) => query.isLoading);

  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    title: "",
    department: "",
    location: "",
    bio: ""
  });

  // Update form state when profile is loaded
  useEffect(() => {
    if (profile && typeof profile === 'object') {
      setProfileData({
        firstName: (profile as any).firstName || "",
        lastName: (profile as any).lastName || "",
        email: (profile as any).email || "",
        phone: (profile as any).phone || "",
        title: (profile as any).title || "",
        department: (profile as any).department || "",
        location: (profile as any).location || "",
        bio: (profile as any).bio || ""
      });
    }
  }, [profile]);

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("PATCH", "/api/profile", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      // Also refresh the AuthGate query so the nav avatar/name updates immediately
      queryClient.invalidateQueries({ queryKey: ["current-user"] });
      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
      setIsEditing(false);
    },
    onError: (error: any) => {
      const status = error?.status;
      const description =
        status === 401
          ? "Your session has expired. Please sign in again."
          : "Failed to update profile. Please try again.";
      toast({
        title: "Error",
        description,
        variant: "destructive",
      });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", "/api/auth/account");
      return response.json();
    },
    onSuccess: () => {
      queryClient.setQueryData(["current-user"], null);
      queryClient.clear();
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
      });
      setLocation("/");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete account. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getProfileUpdatePayload = () => ({
    firstName: profileData.firstName,
    lastName: profileData.lastName,
    phone: profileData.phone,
    title: profileData.title,
    department: profileData.department,
    location: profileData.location,
    bio: profileData.bio,
  });

  const handleSave = () => {
    updateProfileMutation.mutate(getProfileUpdatePayload());
  };

  const handleCancel = () => {
    // Reset to original data
    if (profile && typeof profile === 'object') {
      setProfileData({
        firstName: (profile as any).firstName || "",
        lastName: (profile as any).lastName || "",
        email: (profile as any).email || "",
        phone: (profile as any).phone || "",
        title: (profile as any).title || "",
        department: (profile as any).department || "",
        location: (profile as any).location || "",
        bio: (profile as any).bio || ""
      });
    }
    setIsEditing(false);
  };

  const handleInputChange = (field: string, value: string) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
  };

  const handleDeleteAccount = () => {
    if (deleteConfirmText === "DELETE") {
      deleteAccountMutation.mutate();
      setDeleteDialogOpen(false);
      setDeleteConfirmText("");
    }
  };

  // Item #12: Resize images client-side before sending to avoid huge base64 JSON payloads.
  // Previously the full-resolution data-URL was sent as-is (could be 5+ MB in the JSON body).
  const MAX_AVATAR_DIMENSION = 256;
  const MAX_AVATAR_BYTES = 150 * 1024; // 150 KB encoded limit

  const resizeImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        // Scale down to fit within MAX_AVATAR_DIMENSION while keeping aspect ratio
        if (width > MAX_AVATAR_DIMENSION || height > MAX_AVATAR_DIMENSION) {
          const ratio = Math.min(MAX_AVATAR_DIMENSION / width, MAX_AVATAR_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Encode as JPEG at 0.85 quality for small file size
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(img.src);
        resolve(dataUrl);
      };
      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        reject(new Error('Failed to load image'));
      };
      img.src = URL.createObjectURL(file);
    });
  };

  // Avatar upload handler
  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid File",
        description: "Please select an image file.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (max 5MB raw input)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please select an image smaller than 5MB.",
        variant: "destructive",
      });
      return;
    }

    setUploadingAvatar(true);

    try {
      const resized = await resizeImage(file);

      // Guard: if the resized data-URL is still too large, reject
      if (resized.length > MAX_AVATAR_BYTES) {
        toast({
          title: "Image Too Complex",
          description: "The image could not be compressed enough. Try a simpler photo.",
          variant: "destructive",
        });
        return;
      }

      // Send as `avatar` (matches server field name)
      await updateProfileMutation.mutateAsync({ avatar: resized });

      toast({
        title: "Avatar Updated",
        description: "Your profile photo has been updated successfully.",
      });
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: "Failed to upload avatar. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="pt-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-6"></div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded"></div>
                <div className="lg:col-span-2 h-64 bg-gray-200 dark:bg-gray-700 rounded"></div>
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
            <h1 className="text-3xl font-bold text-foreground">Profile & Account</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Manage your personal information and account access
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Photo & Basic Info */}
            <div className="lg:col-span-1 h-full flex flex-col">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Profile Photo</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex flex-col items-center space-y-4">
                    <div className="relative">
                      <Avatar className="h-32 w-32">
                        <AvatarImage src={(profile as any)?.avatar || (profile as any)?.avatarUrl || ""} alt="Profile" />
                        <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                          {profileData.firstName?.[0] || "U"}{profileData.lastName?.[0] || ""}
                        </AvatarFallback>
                      </Avatar>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full bg-background border shadow-sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingAvatar}
                      >
                        {uploadingAvatar ? (
                          <Upload className="h-4 w-4 animate-spin" />
                        ) : (
                          <Camera className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    <div className="text-center">
                      <h3 className="font-semibold text-foreground">
                        {profileData.firstName || "Unknown"} {profileData.lastName || "User"}
                      </h3>
                      <p className="text-sm text-muted-foreground">{profileData.title || "No title set"}</p>
                      {profileData.department && (
                        <Badge variant="secondary" className="mt-2">{profileData.department}</Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="text-lg">Quick Stats</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Active Projects</span>
                    <span className="font-medium">
                      {isQuickStatsLoading ? "..." : activeProjectsCount}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Completed Activities</span>
                    <span className="font-medium">
                      {isQuickStatsLoading ? "..." : completedActivitiesCount}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Member Since</span>
                    <span className="font-medium">{(profile as any)?.createdAt ? new Date((profile as any).createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "N/A"}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Security note */}
              <Card className="mt-6 lg:mt-auto">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    Security
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Manage password and active sessions from the Security page.
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Profile Details */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">Profile Information</CardTitle>
                  <div className="flex gap-2">
                    {isEditing ? (
                      <>
                        <Button variant="outline" size="sm" onClick={handleCancel}>
                          Cancel
                        </Button>
                        <Button 
                          size="sm" 
                          onClick={handleSave}
                          disabled={updateProfileMutation.isPending}
                        >
                          <Save className="h-4 w-4 mr-2" />
                          {updateProfileMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" onClick={() => setIsEditing(true)}>
                        <Edit3 className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input
                        id="firstName"
                        value={profileData.firstName}
                        onChange={(e) => handleInputChange('firstName', e.target.value)}
                        disabled={!isEditing}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        value={profileData.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                        disabled={!isEditing}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <div className="relative">
                      <Input
                        id="email"
                        type="email"
                        value={profileData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        disabled
                        className="pl-10"
                      />
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Email is managed by your sign-in account and cannot be edited here.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <div className="relative">
                      <Input
                        id="phone"
                        type="tel"
                        value={profileData.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        disabled={!isEditing}
                        className="pl-10"
                        placeholder="+1 (555) 123-4567"
                      />
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Job Title</Label>
                      <Input
                        id="title"
                        value={profileData.title}
                        onChange={(e) => handleInputChange('title', e.target.value)}
                        disabled={!isEditing}
                        placeholder="e.g., Project Manager"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="department">Department</Label>
                      <Input
                        id="department"
                        value={profileData.department}
                        onChange={(e) => handleInputChange('department', e.target.value)}
                        disabled={!isEditing}
                        placeholder="e.g., Construction Management"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <div className="relative">
                      <Input
                        id="location"
                        value={profileData.location}
                        onChange={(e) => handleInputChange('location', e.target.value)}
                        disabled={!isEditing}
                        className="pl-10"
                        placeholder="e.g., New York, NY"
                      />
                      <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bio">Bio</Label>
                    <Textarea
                      id="bio"
                      value={profileData.bio}
                      onChange={(e) => handleInputChange('bio', e.target.value)}
                      disabled={!isEditing}
                      placeholder="Tell us about yourself and your role..."
                      className="min-h-[100px] resize-none"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Account deletion */}
          <div className="mt-8">
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2 text-destructive">
                  <Trash2 className="h-5 w-5" />
                  Danger Zone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Permanently delete your account and all associated data. This action cannot be undone.
                </p>
                <AlertDialog
                  open={deleteDialogOpen}
                  onOpenChange={(open) => {
                    setDeleteDialogOpen(open);
                    if (!open) setDeleteConfirmText("");
                  }}
                >
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Account
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                      <AlertDialogDescription className="space-y-3">
                        <span className="block">
                          This permanently deletes your account and all associated data.
                        </span>
                        <span className="block font-medium text-foreground">
                          Type <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-destructive">DELETE</span> to confirm.
                        </span>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <Input
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder='Type "DELETE" to confirm'
                      className="mt-2"
                    />
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        disabled={deleteConfirmText !== "DELETE" || deleteAccountMutation.isPending}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {deleteAccountMutation.isPending ? "Deleting..." : "Delete My Account"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
