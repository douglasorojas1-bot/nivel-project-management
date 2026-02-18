import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Privacy() {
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

        <h1 className="text-4xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground mb-8">Last updated: {lastUpdated}</p>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">The Short Version</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel collects the minimum information needed to run the app. I don't sell your data, I don't use advertising trackers, and I don't share your project information with anyone. Your schedules, budgets, and project data belong to you.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Introduction</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel ("we," "our," or "us") respects your privacy and is committed to protecting your personal data. This Privacy Policy explains how we collect, use, and safeguard your information when you use our construction project management platform at nivelpm.app.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. Information We Collect</h2>
            <h3 className="text-xl font-medium mt-6 mb-3">2.1 Information You Provide</h3>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li><strong>Account Information:</strong> Name, email address, and password (or Google OAuth credentials) when creating an account</li>
              <li><strong>Project Data:</strong> Project names, descriptions, schedules, budgets, tasks, dependencies, and cost information you enter into the platform</li>
              <li><strong>Support Requests:</strong> Information you provide when contacting us for help</li>
            </ul>

            <h3 className="text-xl font-medium mt-6 mb-3">2.2 Automatically Collected Information</h3>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li><strong>Usage Data:</strong> How you interact with the Service, including features used and actions taken</li>
              <li><strong>Device Information:</strong> Browser type, operating system, and device identifiers</li>
              <li><strong>Log Data:</strong> IP addresses, access times, and pages visited</li>
              <li><strong>Session Information:</strong> Login times and session duration for security and authentication purposes</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. How We Use Your Information</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use your information to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Provide, operate, and maintain the Service</li>
              <li>Authenticate your identity and manage your account</li>
              <li>Process your project data and generate analytics (CPM calculations, EVM reports, critical path analysis)</li>
              <li>Improve the Service and fix bugs</li>
              <li>Communicate with you about the Service</li>
              <li>Ensure security, prevent fraud, and enforce our terms</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. What We Do NOT Do With Your Data</h2>
            <p className="text-muted-foreground leading-relaxed">
              To be explicit:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>We do not sell your personal information or project data to anyone</li>
              <li>We do not rent or trade your data to third parties for advertising or marketing</li>
              <li>We do not use advertising cookies or tracking pixels for marketing purposes</li>
              <li>We do not share your project data (schedules, budgets, cost codes) with other users or companies</li>
              <li>We do not use your proprietary project data to train AI models or for any purpose other than providing the Service to you</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Third-Party Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel currently uses the following third-party services:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>Cloud Hosting:</strong> Your data is stored on secure cloud infrastructure</li>
              <li><strong>Google OAuth:</strong> If you choose to sign in with Google, Google's authentication service processes your login credentials according to Google's Privacy Policy</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              If we add additional third-party integrations in the future (such as payment processing or analytics providers), we will update this section and the "Last updated" date accordingly.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. Data Storage and Security</h2>
            <p className="text-muted-foreground leading-relaxed">
              We implement appropriate security measures to protect your data:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Data is stored in secure cloud infrastructure with encryption in transit</li>
              <li>Access to production data is restricted</li>
              <li>We use parameterized queries to prevent SQL injection</li>
              <li>The application has been tested for XSS and common web vulnerabilities</li>
              <li>Regular security reviews are conducted</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Important:</strong> As a free beta service, Nivel cannot guarantee the same level of security or redundancy as enterprise software. Do not store highly sensitive information (such as financial account numbers, social security numbers, or confidential contract terms) in the platform. Please maintain your own backups of critical project data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Data Retention and Deletion</h2>
            <p className="text-muted-foreground leading-relaxed">
              We retain your data for as long as your account is active. You may delete your account at any time from the Profile &amp; Account page, which will permanently remove all your data from our systems.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              You can also contact us at{" "}
              <a href="mailto:admin@nivelpm.app" className="text-primary hover:underline">
                admin@nivelpm.app
              </a>{" "}
              for data-related requests.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              If Nivel is discontinued, we will provide reasonable notice before shutting down.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">8. Your Rights</h2>
            <h3 className="text-xl font-medium mt-6 mb-3">8.1 All Users</h3>
            <p className="text-muted-foreground leading-relaxed">
              All users of the Service have the right to:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-2 text-muted-foreground">
              <li>Access your personal data</li>
              <li>Correct inaccurate personal data</li>
              <li>Request deletion of your personal data</li>
              <li>Delete your account at any time through the Profile &amp; Account page</li>
              <li>Withdraw consent at any time</li>
            </ul>

            <h3 className="text-xl font-medium mt-6 mb-3">8.2 California Residents (CCPA/CPRA)</h3>
            <p className="text-muted-foreground leading-relaxed">
              If you are a California resident, you additionally have the right to:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-2 text-muted-foreground">
              <li>Know what personal information we collect, use, and disclose</li>
              <li>Delete your personal information (with certain exceptions)</li>
              <li>Opt out of the sale or sharing of your personal information - we do not sell your data</li>
              <li>Non-discrimination for exercising your privacy rights</li>
              <li>Correct inaccurate personal information</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-2">
              We do not sell personal information to third parties. We do not use or disclose sensitive personal information for purposes other than providing the Service.
            </p>

            <h3 className="text-xl font-medium mt-6 mb-3">8.3 Exercising Your Rights</h3>
            <p className="text-muted-foreground leading-relaxed">
              You can delete your account at any time from the Profile &amp; Account page. For other requests, contact us at{" "}
              <a href="mailto:admin@nivelpm.app" className="text-primary hover:underline">
                admin@nivelpm.app
              </a>
              . We will respond to verifiable requests within the timeframes required by applicable law (typically 45 days for CCPA).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">9. Cookies</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use essential cookies only:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Maintaining your session and authentication state</li>
              <li>Remembering your preferences</li>
              <li>Ensuring security of the Service</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              We do not use advertising cookies, tracking pixels, or third-party marketing analytics.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">10. Children's Privacy</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service is not intended for use by anyone under 13 years of age. We do not knowingly collect personal information from children under 13.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">11. International Data Transfers</h2>
            <p className="text-muted-foreground leading-relaxed">
              Your data is processed and stored in the United States. If you access the Service from outside the United States, your data will be transferred to and processed in the United States.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">12. Changes to This Policy</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may update this Privacy Policy from time to time. We will indicate changes by updating the "Last updated" date at the top of this page. Your continued use of the Service after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">13. Contact</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have questions about this Privacy Policy, contact us at{" "}
              <a href="mailto:admin@nivelpm.app" className="text-primary hover:underline">
                admin@nivelpm.app
              </a>.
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
            <Link href="/disclaimer">
              <span className="hover:text-foreground cursor-pointer">Disclaimer</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
