import Navigation from "@/components/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Info } from "lucide-react";

export default function Billing() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Billing & Subscription</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Internal testing environment
            </p>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Info className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Internal Testing Mode</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                This application is currently in internal testing mode. Billing and subscription features are disabled.
                These features will be enabled when the application is ready for production use.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
