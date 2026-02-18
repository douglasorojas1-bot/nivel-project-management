import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Terms() {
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

        <h1 className="text-4xl font-bold mb-2">Terms of Service</h1>
        <p className="text-muted-foreground mb-8">Last updated: {lastUpdated}</p>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">A Note Before You Read</h2>
            <p className="text-muted-foreground leading-relaxed">
              Before you read the legal text below, here's the short version:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>
                <strong>Nivel is Free &amp; In Beta.</strong> This is a project controls platform built by a certified Project Management Professional (PMP) for the construction industry. It's in active development. Use it to manage your projects, but please verify critical calculations independently.
              </li>
              <li>
                <strong>Your Data is Yours.</strong> I do not sell, rent, or trade your project data to anyone, for any reason.
              </li>
              <li>
                <strong>No Warranty.</strong> Because this is a free tool in active development, I can't guarantee everything will work perfectly yet. Use it at your own risk.
              </li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Below is the formal legal agreement required to operate this service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Agreement to Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              By accessing or using Nivel ("the Service"), available at nivelpm.app, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. Beta Software Status</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel is currently in beta and is provided as a free tool under active development. By using this Service, you acknowledge and accept that:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Features may change, be modified, or removed without notice</li>
              <li>Data loss may occur due to system updates, errors, or bugs</li>
              <li>Service availability and uptime are not guaranteed</li>
              <li>Performance may vary and the Service may experience downtime</li>
              <li>You should maintain your own backups of any critical project data</li>
              <li>You should independently verify all calculations, analytics, and scheduling outputs before relying on them for business decisions</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Nivel is designed for professional use in construction project management, but as beta software it has inherent limitations. It is not a substitute for professional judgment or validated enterprise-grade systems on active construction projects.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. User Accounts</h2>
            <p className="text-muted-foreground leading-relaxed">
              You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You agree to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Provide accurate and complete information when creating an account</li>
              <li>Notify us immediately of any unauthorized use of your account</li>
              <li>Accept responsibility for all activities conducted through your account</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. Acceptable Use</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree not to use the Service to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Violate any applicable laws or regulations</li>
              <li>Infringe on the rights of others</li>
              <li>Transmit harmful, offensive, or illegal content</li>
              <li>Attempt to gain unauthorized access to the Service or its systems</li>
              <li>Interfere with or disrupt the Service or its infrastructure</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Intellectual Property &amp; Data Ownership</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service and its original content, features, and functionality are owned by Nivel and are protected by applicable intellectual property laws.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Your Data Rights:</strong> You retain full ownership of all data, schedules, budgets, and content you create or upload to the Service ("User Content"). Nivel does not sell, rent, or monetize your User Content or personal data to third parties for advertising, marketing, or any other purpose. You grant us a limited, worldwide, royalty-free license to use, host, and display your User Content solely for the purpose of providing the Service to you. In plain terms, this license exists only so the app can store and show your data back to you.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. Third-Party Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              The Service may in the future integrate with third-party services for features such as payment processing or enhanced analytics. When such integrations are active, your use of those third-party services will be subject to their respective terms and policies. Any active third-party integrations will be listed in our Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              <strong>TO THE MAXIMUM EXTENT PERMITTED BY LAW:</strong>
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>The Service is provided "AS IS" and "AS AVAILABLE" without warranties of any kind, express or implied</li>
              <li>We disclaim all warranties, including merchantability, fitness for a particular purpose, and non-infringement</li>
              <li>We shall not be liable for any indirect, incidental, special, consequential, or punitive damages</li>
              <li>We shall not be liable for any loss of data, profits, revenue, or business opportunities</li>
              <li>Our total aggregate liability shall not exceed the amount you paid for the Service, if any</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Exception:</strong> Nothing in these Terms shall limit liability for gross negligence, willful misconduct, fraud, or any liability that cannot be excluded or limited by applicable law.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">8. Indemnification</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree to indemnify and hold harmless Nivel and its operator from any claims, damages, losses, or expenses (including reasonable attorneys' fees) arising from your use of the Service, your violation of these terms, or your violation of any third-party rights.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">9. Account Deletion and Data Removal</h2>
            <p className="text-muted-foreground leading-relaxed">
              You may delete your account at any time through the Profile &amp; Account page. Upon deletion, your account and all associated project data will be permanently removed from our systems. This action cannot be undone.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              We reserve the right to terminate or suspend your access to the Service at any time, without prior notice, for any reason including breach of these terms. If we terminate your account, we will make reasonable efforts to notify you before removal, except in cases of abuse or legal requirement.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">10. Changes to Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may update these terms from time to time. We will indicate any changes by updating the "Last updated" date at the top of this page. Continued use of the Service after changes constitutes acceptance of the modified terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">11. Governing Law and Jurisdiction</h2>
            <p className="text-muted-foreground leading-relaxed">
              These Terms shall be governed by and construed in accordance with the laws of the State of New York, United States, without regard to its conflict of law provisions. Any legal action or proceeding arising out of these Terms or your use of the Service shall be brought exclusively in the state or federal courts located in New York, and you consent to the personal jurisdiction of such courts.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">12. Contact</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have questions about these Terms of Service, please contact us at{" "}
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
