import { Link } from "wouter";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Disclaimer() {
  const lastUpdated = "February 14, 2026";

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
            <strong>Beta Software Notice:</strong> Nivel is free, in active development, and provided as-is. It&apos;s a project management platform built for construction professionals, but it&apos;s still beta software. Please verify critical calculations independently and maintain your own backups.
          </AlertDescription>
        </Alert>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Beta Software Status</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel is provided as a free beta tool under active development. This means:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>The software is still being developed and tested</li>
              <li>Bugs, errors, and unexpected behavior may occur</li>
              <li>Features may be incomplete or change without notice</li>
              <li>Data loss is possible - backups are your responsibility</li>
              <li>System availability and uptime are not guaranteed</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. No Warranty</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT ANY WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED.</strong>
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              We specifically disclaim any warranties including, but not limited to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Implied warranties of merchantability</li>
              <li>Fitness for a particular purpose</li>
              <li>Non-infringement</li>
              <li>Accuracy, reliability, or completeness of calculations, analytics, or content</li>
              <li>Uninterrupted or error-free operation</li>
              <li>Security or preservation of data</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. Not Professional Advice</h2>
            <p className="text-muted-foreground leading-relaxed">
              The information, calculations, and analysis provided by Nivel - including CPM scheduling, earned value management analytics, critical path identification, and S-curve reporting - are tools to assist your project management workflow. They do not constitute:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Professional construction management advice</li>
              <li>Engineering or architectural recommendations</li>
              <li>Financial or accounting advice</li>
              <li>Legal advice</li>
              <li>A substitute for professional judgment, experience, or validated enterprise tools</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Always verify outputs independently and consult with qualified professionals before making decisions that affect project timelines, budgets, or safety.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. Calculation Accuracy</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel uses established algorithms (including Kahn&apos;s algorithm for topological sorting and standard CPM forward/backward pass calculations) to generate project analytics. However:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Outputs depend on the accuracy of data you enter - incorrect inputs will produce incorrect results</li>
              <li>Rounding, floating-point arithmetic, and edge cases may produce minor discrepancies</li>
              <li>EVM metrics, S-curves, and critical path calculations should be cross-checked before being used in client-facing reports, contract negotiations, or financial decisions</li>
              <li>As beta software, calculation logic may contain undiscovered bugs</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              You are responsible for validating all outputs before relying on them.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Future AI-Assisted Features</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel may in the future include optional AI-assisted analysis features. If and when such features are enabled:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>AI-generated outputs may contain errors, inaccuracies, or unsupported conclusions</li>
              <li>All AI-assisted recommendations should be reviewed and verified by qualified professionals</li>
              <li>We do not guarantee the accuracy or reliability of AI-generated content</li>
              <li>AI features will be clearly labeled as such within the platform</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              These features are not currently active. This section will be updated when they are.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW:</strong>
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>
                We shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages arising from your use of the Service
              </li>
              <li>
                We shall not be liable for any loss of data, profits, revenue, business opportunities, goodwill, or anticipated savings
              </li>
              <li>
                We shall not be liable for any damages arising from errors, bugs, calculation inaccuracies, or system failures
              </li>
              <li>
                We shall not be liable for any reliance on information, analysis, or outputs provided by the Service
              </li>
              <li>
                Our total aggregate liability shall not exceed the amount you paid for the Service, if any
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. User Responsibility</h2>
            <p className="text-muted-foreground leading-relaxed">
              By using Nivel, you acknowledge and agree that:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>You are using the Service at your own risk</li>
              <li>You are responsible for maintaining backups of your project data</li>
              <li>You will verify all calculations, schedules, and analytics independently before making business decisions</li>
              <li>You will not rely solely on this platform for critical project controls on active construction projects without independent verification</li>
              <li>You accept the inherent risks of using free beta software</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">8. Third-Party Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service may contain links to or integrate with third-party services. We are not responsible for the availability, accuracy, or content of third-party services, any damages arising from your use of them, or their privacy practices or terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">9. Indemnification</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree to indemnify, defend, and hold harmless Nivel and its operator from any claims, liabilities, damages, losses, costs, or expenses (including reasonable attorneys&apos; fees) arising from your use of the Service, your violation of these terms or any applicable law, your violation of any third-party rights, or any content you submit or actions you take through the Service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">10. Acknowledgment</h2>
            <p className="text-muted-foreground leading-relaxed">
              By using Nivel, you acknowledge that you have read, understood, and agree to be bound by this Disclaimer, our Terms of Service, and our Privacy Policy. If you do not agree, please do not use the Service.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <p className="text-sm text-muted-foreground">&copy; 2026 Nivel. All rights reserved.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Nivel is under active development and may occasionally make mistakes.
          </p>
          <div className="mt-4 flex gap-4 text-sm text-muted-foreground">
            <Link href="/about">
              <span className="hover:text-foreground cursor-pointer">About</span>
            </Link>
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
