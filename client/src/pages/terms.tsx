import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Terms() {
  const lastUpdated = "February 9, 2026";

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/">
          <Button variant="ghost" className="mb-8">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </Link>

        <h1 className="text-4xl font-bold mb-2">Terms of Service</h1>
        <p className="text-muted-foreground mb-8">Last updated: {lastUpdated}</p>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Agreement to Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              By accessing or using Nivel ("the Service"), you agree to be bound by these Terms of Service. 
              If you do not agree to these terms, please do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. Beta/MVP Status Disclaimer</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>IMPORTANT:</strong> Nivel is currently in beta/MVP (Minimum Viable Product) stage and is provided 
              for educational and demonstration purposes. The Service is under active development and may contain bugs, 
              errors, or incomplete features. By using this Service, you acknowledge and accept that:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Features may change, be modified, or removed without notice</li>
              <li>Data loss may occur due to system updates or errors</li>
              <li>Service availability is not guaranteed</li>
              <li>Performance may vary and the Service may experience downtime</li>
              <li>The Service should not be relied upon for critical business operations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. Educational Purpose</h2>
            <p className="text-muted-foreground leading-relaxed">
              This platform is primarily designed for educational purposes, including learning, testing, 
              and demonstration of construction project management concepts. It is not intended as a 
              replacement for professional project management software or professional advice.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. User Accounts</h2>
            <p className="text-muted-foreground leading-relaxed">
              You are responsible for maintaining the confidentiality of your account credentials and for 
              all activities that occur under your account. You agree to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Provide accurate and complete information when creating an account</li>
              <li>Notify us immediately of any unauthorized use of your account</li>
              <li>Accept responsibility for all activities conducted through your account</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Acceptable Use</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree not to use the Service to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Violate any applicable laws or regulations</li>
              <li>Infringe on the rights of others</li>
              <li>Transmit harmful, offensive, or illegal content</li>
              <li>Attempt to gain unauthorized access to the Service or its systems</li>
              <li>Interfere with or disrupt the Service or its infrastructure</li>
              <li>Use the Service for any commercial purpose without authorization</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. Intellectual Property</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service and its original content, features, and functionality are owned by Nivel and are 
              protected by international copyright, trademark, and other intellectual property laws. Your 
              data remains your property, but you grant us a license to use it to provide the Service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Third-Party Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service may integrate with third-party services including but not limited to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>Stripe:</strong> For payment processing (if applicable)</li>
              <li><strong>AI Services:</strong> For optional AI-assisted analysis features</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Your use of these third-party services is subject to their respective terms and policies.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">8. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>TO THE MAXIMUM EXTENT PERMITTED BY LAW:</strong>
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>The Service is provided "AS IS" and "AS AVAILABLE" without warranties of any kind</li>
              <li>We disclaim all warranties, express or implied, including merchantability and fitness for a particular purpose</li>
              <li>We shall not be liable for any indirect, incidental, special, consequential, or punitive damages</li>
              <li>We shall not be liable for any loss of data, profits, or business opportunities</li>
              <li>Our total liability shall not exceed the amount you paid for the Service (if any)</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Exception:</strong> Nothing in these Terms shall limit our liability for gross negligence, 
              willful misconduct, fraud, or any liability that cannot be excluded or limited by applicable law.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">9. Indemnification</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree to indemnify and hold harmless Nivel and its operators from any claims, damages, 
              losses, or expenses arising from your use of the Service or violation of these terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">10. Account Deletion and Termination</h2>
            <p className="text-muted-foreground leading-relaxed">
              You may delete your account at any time through the Profile & Account page. Upon deletion, 
              your account and all associated data will be permanently removed. This action cannot be undone.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              We also reserve the right to terminate or suspend your access to the Service at any time, 
              without prior notice, for any reason, including breach of these terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">11. Changes to Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may update these terms from time to time. Continued use of the Service after changes 
              constitutes acceptance of the modified terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">12. Governing Law and Jurisdiction</h2>
            <p className="text-muted-foreground leading-relaxed">
              These Terms shall be governed by and construed in accordance with the laws of the State of Delaware, 
              United States, without regard to its conflict of law provisions. You agree that any legal action or 
              proceeding arising out of or relating to these Terms or your use of the Service shall be brought 
              exclusively in the state or federal courts located in Delaware, and you consent to the personal 
              jurisdiction of such courts.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">13. Contact Information</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have any questions about these Terms of Service, please contact us through the 
              Help section of the application.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <div className="flex gap-4 text-sm text-muted-foreground">
            <Link href="/privacy">
              <span className="hover:text-foreground cursor-pointer">Privacy Policy</span>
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
