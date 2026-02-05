import { Link } from "wouter";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Disclaimer() {
  const lastUpdated = "February 5, 2026";

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/">
          <Button variant="ghost" className="mb-8">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </Link>

        <h1 className="text-4xl font-bold mb-2">Disclaimer</h1>
        <p className="text-muted-foreground mb-8">Last updated: {lastUpdated}</p>

        <Alert className="mb-8 border-yellow-500/50 bg-yellow-500/10">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-700 dark:text-yellow-400">
            <strong>Beta Software Notice:</strong> Nivel is currently in beta/MVP stage. 
            Please read this disclaimer carefully before using the Service.
          </AlertDescription>
        </Alert>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Beta/MVP Status</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel is provided as a beta/MVP (Minimum Viable Product) for educational and demonstration purposes. 
              This means:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>The software is still under development and testing</li>
              <li>Bugs, errors, and unexpected behavior may occur</li>
              <li>Features may be incomplete or change without notice</li>
              <li>Data loss is possible and backups are your responsibility</li>
              <li>System availability is not guaranteed</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. No Warranty</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT ANY WARRANTIES OF ANY KIND, 
              EXPRESS OR IMPLIED.</strong>
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              We specifically disclaim any warranties including, but not limited to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Implied warranties of merchantability</li>
              <li>Fitness for a particular purpose</li>
              <li>Non-infringement</li>
              <li>Accuracy, reliability, or completeness of content</li>
              <li>Uninterrupted or error-free operation</li>
              <li>Security of data or systems</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. Not Professional Advice</h2>
            <p className="text-muted-foreground leading-relaxed">
              The information, calculations, and analysis provided by Nivel are for informational and 
              educational purposes only. They do not constitute:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Professional construction management advice</li>
              <li>Engineering or architectural recommendations</li>
              <li>Financial or accounting advice</li>
              <li>Legal advice</li>
              <li>A substitute for professional judgment or expertise</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Always consult with qualified professionals before making important decisions 
              based on information from this platform.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. AI-Generated Content</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel includes artificial intelligence features that generate analysis, recommendations, 
              and insights. Regarding AI-generated content:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>AI outputs may contain errors, inaccuracies, or hallucinations</li>
              <li>AI recommendations should be verified by qualified professionals</li>
              <li>We do not guarantee the accuracy or reliability of AI-generated content</li>
              <li>Users are responsible for validating AI outputs before acting on them</li>
              <li>AI features are provided as a convenience tool, not as a definitive source</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW:</strong>
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>
                We shall not be liable for any direct, indirect, incidental, special, consequential, 
                or punitive damages arising from your use of the Service
              </li>
              <li>
                We shall not be liable for any loss of data, profits, revenue, business opportunities, 
                goodwill, or anticipated savings
              </li>
              <li>
                We shall not be liable for any damages arising from errors, bugs, or system failures
              </li>
              <li>
                We shall not be liable for any reliance on information or analysis provided by the Service
              </li>
              <li>
                Our total aggregate liability shall not exceed the greater of $100 USD or the amount 
                you paid for the Service in the 12 months preceding the claim
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. User Responsibility</h2>
            <p className="text-muted-foreground leading-relaxed">
              By using Nivel, you acknowledge and agree that:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>You are using the Service at your own risk</li>
              <li>You are responsible for maintaining backups of your important data</li>
              <li>You will verify all calculations and analysis independently</li>
              <li>You will not rely solely on this platform for critical business decisions</li>
              <li>You accept the inherent risks of using beta software</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Third-Party Content and Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service may contain links to or integrate with third-party services. 
              We are not responsible for:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>The availability, accuracy, or content of third-party services</li>
              <li>Any damages arising from your use of third-party services</li>
              <li>The privacy practices or terms of third-party services</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">8. Indemnification</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree to indemnify, defend, and hold harmless Nivel, its operators, affiliates, 
              and their respective officers, directors, employees, and agents from any claims, 
              liabilities, damages, losses, costs, or expenses (including reasonable attorneys' fees) 
              arising from:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Your use of the Service</li>
              <li>Your violation of these terms or any applicable law</li>
              <li>Your violation of any third-party rights</li>
              <li>Any content you submit or actions you take through the Service</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">9. Acknowledgment</h2>
            <p className="text-muted-foreground leading-relaxed">
              By using Nivel, you acknowledge that you have read, understood, and agree to be bound 
              by this Disclaimer, our Terms of Service, and our Privacy Policy. If you do not agree, 
              please do not use the Service.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <div className="flex gap-4 text-sm text-muted-foreground">
            <Link href="/terms">
              <span className="hover:text-foreground cursor-pointer">Terms of Service</span>
            </Link>
            <Link href="/privacy">
              <span className="hover:text-foreground cursor-pointer">Privacy Policy</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
