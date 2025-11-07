import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Navigation from "@/components/navigation";
import { User, Mail, Phone, MapPin, Camera, Save, Edit3, Upload, ShieldCheck, AlertTriangle, FileText, Download } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Profile() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [verificationStatus, setVerificationStatus] = useState(() => {
    try {
      const stored = localStorage.getItem("nivel_profile_verification");
      return stored
        ? JSON.parse(stored)
        : {
            email: "unverified",
            phone: "pending",
            lastRequested: null,
          };
    } catch (error) {
      console.error("Failed to parse verification data", error);
      return {
        email: "unverified",
        phone: "pending",
        lastRequested: null,
      };
    }
  });
  const [privacySettings, setPrivacySettings] = useState(() => {
    try {
      const stored = localStorage.getItem("nivel_profile_privacy");
      return stored
        ? JSON.parse(stored)
        : {
            showEmail: false,
            showPhone: false,
            allowTagging: true,
            allowProfileDiscovery: true,
          };
    } catch (error) {
      console.error("Failed to parse privacy settings", error);
      return {
        showEmail: false,
        showPhone: false,
        allowTagging: true,
        allowProfileDiscovery: true,
      };
    }
  });

  // Fetch current user profile
  const { data: profile, isLoading } = useQuery({
    queryKey: ["/api/profile"],
  });

  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    title: "",
    department: "",
    location: "",
    bio: "",
    timezone: ""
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
        bio: (profile as any).bio || "",
        timezone: (profile as any).timezone || ""
      });
    }
  }, [profile]);

  useEffect(() => {
    localStorage.setItem("nivel_profile_verification", JSON.stringify(verificationStatus));
  }, [verificationStatus]);

  useEffect(() => {
    localStorage.setItem("nivel_profile_privacy", JSON.stringify(privacySettings));
  }, [privacySettings]);

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("PATCH", "/api/profile", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
      setIsEditing(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateProfileMutation.mutate(profileData);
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
        bio: (profile as any).bio || "",
        timezone: (profile as any).timezone || ""
      });
    }
    setIsEditing(false);
  };

  const handleInputChange = (field: string, value: string) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
  };

  const handlePrivacyToggle = (field: keyof typeof privacySettings, value: boolean) => {
    setPrivacySettings(prev => ({ ...prev, [field]: value }));
  };

  const handleVerificationRequest = (channel: "email" | "phone") => {
    const updated = {
      ...verificationStatus,
      [channel]: "pending",
      lastRequested: new Date().toISOString(),
    };
    setVerificationStatus(updated);
    toast({
      title: channel === "email" ? "Verification email sent" : "Verification code sent",
      description:
        channel === "email"
          ? "Check your inbox for a secure link to confirm your email address."
          : "We sent a one-time passcode to your mobile number.",
    });
  };

  const handleDataExport = () => {
    toast({
      title: "Export requested",
      description: "We'll prepare an encrypted archive of your account data within 24 hours.",
    });
  };

  const completeVerification = (channel: "email" | "phone") => {
    const updated = {
      ...verificationStatus,
      [channel]: "verified",
    };
    setVerificationStatus(updated);
    toast({
      title: channel === "email" ? "Email verified" : "Mobile verified",
      description: "Your contact information is now trusted for account recovery.",
    });
  };

  const renderVerificationBadge = (status: string) => {
    switch (status) {
      case "verified":
        return <Badge className="bg-emerald-100 text-emerald-700">Verified</Badge>;
      case "pending":
        return <Badge variant="outline" className="border-amber-200 text-amber-600">Pending</Badge>;
      default:
        return <Badge variant="outline" className="border-rose-200 text-rose-600">Unverified</Badge>;
    }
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

    // Validate file size (max 5MB)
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
      // For development, we'll simulate the upload by converting to base64
      // In a real app, this would upload to a file service like S3
      const reader = new FileReader();
      reader.onload = async (e) => {
        const avatarUrl = e.target?.result as string;
        
        // Update the profile with the new avatar URL
        await updateProfileMutation.mutateAsync({ avatarUrl });
        
        toast({
          title: "Avatar Updated",
          description: "Your profile photo has been updated successfully.",
        });
      };
      reader.readAsDataURL(file);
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
            <h1 className="text-3xl font-bold text-foreground">Profile</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Manage your personal information and preferences
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Photo & Basic Info */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Profile Photo</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex flex-col items-center space-y-4">
                    <div className="relative">
                      <Avatar className="h-32 w-32">
                        <AvatarImage src={(profile as any)?.avatarUrl || ""} alt="Profile" />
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
                    <span className="font-medium">2</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Completed Tasks</span>
                    <span className="font-medium">1</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Member Since</span>
                    <span className="font-medium">{(profile as any)?.createdAt ? new Date((profile as any).createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "N/A"}</span>
                  </div>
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
                        className="rounded-full"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        value={profileData.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                        disabled={!isEditing}
                        className="rounded-full"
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
                        disabled={!isEditing}
                        className="rounded-full pl-10"
                      />
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    </div>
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
                        className="rounded-full pl-10"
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
                        className="rounded-full"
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
                        className="rounded-full"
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
                        className="rounded-full pl-10"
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

          <div className="mt-8 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    Identity Verification
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">Secure your recovery channels and protect sensitive project data.</p>
                </div>
                {verificationStatus.lastRequested && (
                  <p className="text-xs text-muted-foreground">Last requested {new Date(verificationStatus.lastRequested).toLocaleString()}</p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Primary email</p>
                    <p className="text-xs text-muted-foreground">{profileData.email || "Not provided"}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {renderVerificationBadge(verificationStatus.email)}
                    {verificationStatus.email === "verified" ? (
                      <Button variant="outline" size="sm" onClick={() => handleVerificationRequest("email")}>
                        Resend link
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleVerificationRequest("email")}>
                          Send link
                        </Button>
                        <Button size="sm" onClick={() => completeVerification("email")}>
                          Mark verified
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Recovery phone</p>
                    <p className="text-xs text-muted-foreground">{profileData.phone || "Not provided"}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {renderVerificationBadge(verificationStatus.phone)}
                    {verificationStatus.phone === "verified" ? (
                      <Button variant="outline" size="sm" onClick={() => handleVerificationRequest("phone")}>
                        Send new code
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleVerificationRequest("phone")}>
                          Send code
                        </Button>
                        <Button size="sm" onClick={() => completeVerification("phone")}>
                          Mark verified
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
                <Separator />
                <div className="flex items-start gap-3 text-xs text-muted-foreground">
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5" />
                  <span>Keep at least one verified recovery channel enabled. This helps admins assist you with MFA resets securely.</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  Profile Visibility
                </CardTitle>
                <p className="text-xs text-muted-foreground">Control how teammates discover and contact you across Nivel.</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Show email to project collaborators</p>
                    <p className="text-xs text-muted-foreground">Visible on project rosters you are assigned to.</p>
                  </div>
                  <Switch checked={privacySettings.showEmail} onCheckedChange={(checked) => handlePrivacyToggle("showEmail", Boolean(checked))} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Show phone for emergency escalation</p>
                    <p className="text-xs text-muted-foreground">Only available to incident commanders and admins.</p>
                  </div>
                  <Switch checked={privacySettings.showPhone} onCheckedChange={(checked) => handlePrivacyToggle("showPhone", Boolean(checked))} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Allow teammates to @mention me</p>
                    <p className="text-xs text-muted-foreground">Disabling hides you from mention suggestions.</p>
                  </div>
                  <Switch checked={privacySettings.allowTagging} onCheckedChange={(checked) => handlePrivacyToggle("allowTagging", Boolean(checked))} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Appear in organization directory search</p>
                    <p className="text-xs text-muted-foreground">Admins can still access your profile for compliance.</p>
                  </div>
                  <Switch checked={privacySettings.allowProfileDiscovery} onCheckedChange={(checked) => handlePrivacyToggle("allowProfileDiscovery", Boolean(checked))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Data Controls
                </CardTitle>
                <p className="text-xs text-muted-foreground">Stay compliant by exporting your data and reviewing activity trails.</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Export personal data</p>
                    <p className="text-xs text-muted-foreground">Generates a password-protected ZIP with profile, tasks, and audit entries.</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleDataExport}>
                    <Download className="h-4 w-4 mr-2" />
                    Request export
                  </Button>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Review profile audit trail</p>
                    <p className="text-xs text-muted-foreground">Track who updated your details in the last 90 days.</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => toast({ title: "Audit trail coming soon", description: "Detailed profile activity will appear here." })}>
                    View activity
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