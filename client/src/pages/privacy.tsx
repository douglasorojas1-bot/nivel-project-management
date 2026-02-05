import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Privacy() {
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

        <h1 className="text-4xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground mb-8">Last updated: {lastUpdated}</p>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Introduction</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel ("we," "our," or "us") respects your privacy and is committed to protecting your personal data. 
              This Privacy Policy explains how we collect, use, and safeguard your information when you use our 
              construction management platform.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. Information We Collect</h2>
            
            <h3 className="text-xl font-medium mt-6 mb-3">2.1 Information You Provide</h3>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li><strong>Account Information:</strong> Name, email address, and profile details from your Replit account</li>
              <li><strong>Project Data:</strong> Project names, descriptions, schedules, budgets, and task information you enter</li>
              <li><strong>Communication Data:</strong> Messages and chat interactions within the platform</li>
              <li><strong>Support Requests:</strong> Information you provide when contacting support</li>
            </ul>

            <h3 className="text-xl font-medium mt-6 mb-3">2.2 Automatically Collected Information</h3>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li><strong>Usage Data:</strong> How you interact with the Service, features used, and actions taken</li>
              <li><strong>Device Information:</strong> Browser type, operating system, and device identifiers</li>
              <li><strong>Log Data:</strong> IP addresses, access times, and pages visited</li>
              <li><strong>Session Information:</strong> Login times and session duration for security purposes</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. How We Use Your Information</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use your information to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Provide and maintain the Service</li>
              <li>Authenticate your identity and manage your account</li>
              <li>Process your project data and generate analytics</li>
              <li>Improve and personalize your experience</li>
              <li>Communicate with you about the Service</li>
              <li>Ensure security and prevent fraud</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. AI and Data Processing</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel uses artificial intelligence services to provide intelligent analysis and insights. 
              When you use AI-powered features:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Your project data may be processed by third-party AI providers</li>
              <li>AI analysis is performed to generate insights, recommendations, and reports</li>
              <li>We do not sell your data to AI providers; data is used solely to provide the Service</li>
              <li>AI-generated content should be reviewed for accuracy before relying on it</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Third-Party Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              We integrate with the following third-party services that may collect and process your data:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>
                <strong>Replit:</strong> Provides authentication and hosting services. 
                See <a href="https://replit.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Replit's Privacy Policy</a>
              </li>
              <li>
                <strong>Stripe:</strong> Processes payments (if applicable). 
                See <a href="https://stripe.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Stripe's Privacy Policy</a>
              </li>
              <li>
                <strong>AI Services (Anthropic, xAI):</strong> Power intelligent analysis features. 
                Data shared is limited to what's necessary for analysis.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. Data Storage and Security</h2>
            <p className="text-muted-foreground leading-relaxed">
              We implement appropriate security measures to protect your data:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Data is stored in secure cloud infrastructure</li>
              <li>Access to data is restricted to authorized personnel</li>
              <li>We use encryption for data in transit</li>
              <li>Regular security reviews are conducted</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Note:</strong> As a beta/MVP service, while we take reasonable precautions, 
              we cannot guarantee absolute security. Please do not store highly sensitive information 
              in the platform.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Data Retention</h2>
            <p className="text-muted-foreground leading-relaxed">
              We retain your data for as long as your account is active or as needed to provide the Service. 
              You may request deletion of your data at any time by contacting us through the Help section.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">8. Your Rights</h2>
            <p className="text-muted-foreground leading-relaxed">
              Depending on your location, you may have specific rights under applicable data protection laws:
            </p>
            
            <h3 className="text-xl font-medium mt-6 mb-3">8.1 For EU/EEA Residents (GDPR)</h3>
            <p className="text-muted-foreground leading-relaxed">
              If you are located in the European Union or European Economic Area, you have the right to:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-2 text-muted-foreground">
              <li>Access your personal data and receive a copy</li>
              <li>Rectify inaccurate personal data</li>
              <li>Request erasure of your personal data ("right to be forgotten")</li>
              <li>Restrict processing of your personal data</li>
              <li>Data portability (receive your data in a structured, machine-readable format)</li>
              <li>Object to processing of your personal data</li>
              <li>Withdraw consent at any time</li>
              <li>Lodge a complaint with your local supervisory authority</li>
            </ul>

            <h3 className="text-xl font-medium mt-6 mb-3">8.2 For California Residents (CCPA/CPRA)</h3>
            <p className="text-muted-foreground leading-relaxed">
              If you are a California resident, you have the right to:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-2 text-muted-foreground">
              <li>Know what personal information we collect, use, disclose, and sell</li>
              <li>Delete your personal information (with some exceptions)</li>
              <li>Opt-out of the sale or sharing of your personal information (we do not sell your data)</li>
              <li>Non-discrimination for exercising your privacy rights</li>
              <li>Correct inaccurate personal information</li>
              <li>Limit use and disclosure of sensitive personal information</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-2">
              We do not sell personal information to third parties. We do not use or disclose sensitive 
              personal information for purposes other than providing the Service.
            </p>

            <h3 className="text-xl font-medium mt-6 mb-3">8.3 How to Exercise Your Rights</h3>
            <p className="text-muted-foreground leading-relaxed">
              To exercise any of these rights, please contact us through the Help section of the application. 
              We will respond to verifiable requests within the timeframes required by applicable law 
              (typically 30 days for GDPR, 45 days for CCPA). We may ask you to verify your identity before 
              processing your request.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">9. Cookies and Tracking</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use essential cookies for:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Maintaining your session and authentication state</li>
              <li>Remembering your preferences</li>
              <li>Ensuring security of the Service</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              We do not use advertising cookies or tracking for marketing purposes.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">10. Children's Privacy</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service is not intended for use by children under 13 years of age. We do not knowingly 
              collect personal information from children under 13.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">11. International Data Transfers</h2>
            <p className="text-muted-foreground leading-relaxed">
              Your data may be transferred to and processed in countries other than your own. 
              We take appropriate measures to ensure your data is protected in accordance with this policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">12. Changes to This Policy</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may update this Privacy Policy from time to time. We will notify you of any changes 
              by posting the new policy on this page and updating the "Last updated" date.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">13. Contact Us</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have questions about this Privacy Policy or our data practices, please contact us 
              through the Help section of the application.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <div className="flex gap-4 text-sm text-muted-foreground">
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
