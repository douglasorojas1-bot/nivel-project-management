import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  User,
  LogOut,
  Shield,
  FolderKanban,
  HelpCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@/contexts/user-context";
import { queryClient } from "@/lib/queryClient";

interface UserProfileDropdownProps {
  user?: {
    name: string;
    email: string;
    avatar?: string;
    initials?: string;
  };
  onLogout?: () => void;
}

export function UserProfileDropdown({ 
  user = {
    name: "User",
    email: "",
    initials: "U"
  },
  onLogout 
}: UserProfileDropdownProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { logout: contextLogout } = useUser();

  const handleLogout = async () => {
    // Fix #3: Perform a proper logout sequence:
    // 1. Clear client-side state (UserContext + localStorage — see Fix #4)
    contextLogout();

    // 2. Clear the React Query cache so stale data isn't visible
    queryClient.clear();

    // 3. Call any additional external handler
    if (onLogout) {
      onLogout();
    }

    toast({
      title: "Signed Out",
      description: "You have been successfully signed out.",
    });

    // 4. Destroy server-side session when local auth is active.
    // Ignore failures because client state is already cleared.
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // no-op
    }

    // 5. Navigate back to sign-in.
    setLocation("/login");
  };

  const menuItems = [
    {
      icon: FolderKanban,
      label: "Manage My Projects",
      href: "/projects?action=new",
      description: "Open projects and create a new one"
    },
    {
      icon: User,
      label: "Profile & Account",
      href: "/profile",
      description: "Manage your profile and account"
    },
    {
      icon: Shield,
      label: "Security",
      href: "/security",
      description: "Password & security settings"
    },
    // Hidden for internal testing - will be re-enabled for production
    // {
    //   icon: Bell,
    //   label: "Notifications",
    //   href: "/notifications", 
    //   description: "Manage your notifications"
    // },
    // {
    //   icon: CreditCard,
    //   label: "Billing",
    //   href: "/billing",
    //   description: "Manage subscription & billing"
    // },
    {
      icon: HelpCircle,
      label: "Help & Support",
      href: "/help",
      description: "Get help and contact support"
    }
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="relative h-9 w-9 rounded-full hover:bg-accent transition-colors"
        >
          <Avatar className="h-8 w-8">
            {user.avatar && (
              <AvatarImage src={user.avatar} alt={user.name} />
            )}
            <AvatarFallback className="bg-primary text-primary-foreground font-medium text-sm">
              {user.initials || user.name.split(' ').map(n => n[0]).join('').toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent 
        className="w-64 p-2" 
        align="end" 
        forceMount
      >
        {/* User Info Header */}
        <DropdownMenuLabel className="p-3 pb-2">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              {user.avatar && (
                <AvatarImage src={user.avatar} alt={user.name} />
              )}
              <AvatarFallback className="bg-primary text-primary-foreground font-medium">
                {user.initials || user.name.split(' ').map(n => n[0]).join('').toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium text-foreground leading-none">
                {user.name}
              </p>
              <p className="text-xs text-muted-foreground leading-none">
                {user.email}
              </p>
            </div>
          </div>
        </DropdownMenuLabel>
        
        <DropdownMenuSeparator />
        
        {/* Menu Items */}
        <div className="py-1">
          {menuItems.map((item) => (
            <DropdownMenuItem key={item.href} asChild className="cursor-pointer">
              <Link href={item.href}>
                <div className="flex items-center gap-3 py-2">
                  <item.icon className="h-4 w-4 text-muted-foreground" />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-foreground">
                      {item.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.description}
                    </span>
                  </div>
                </div>
              </Link>
            </DropdownMenuItem>
          ))}
        </div>
        
        <DropdownMenuSeparator />
        
        {/* Logout */}
        <DropdownMenuItem 
          onClick={handleLogout}
          className="cursor-pointer text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 py-2"
        >
          <div className="flex items-center gap-3">
            <LogOut className="h-4 w-4" />
            <span className="text-sm font-medium">Sign Out</span>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
