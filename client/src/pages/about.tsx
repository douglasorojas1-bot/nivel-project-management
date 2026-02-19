import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function About() {
  return (
    <div className="min-h-screen bg-white text-slate-900 relative">
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.3] pointer-events-none" />
      <div className="relative z-10 max-w-4xl mx-auto px-6 py-12">
        <Link href="/">
          <Button variant="ghost" className="mb-8 text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </Link>

        <h1 className="text-4xl font-bold mb-2 bg-slate-900 text-white inline-block px-4 py-1 rounded-lg">Nivel</h1>
        <p className="text-slate-500 mb-8">About</p>

        <div className="prose prose-neutral max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Why I Built Nivel</h2>
            <p className="text-muted-foreground leading-relaxed">
              I&apos;m a PMP working in the construction industry. I wanted to learn how project controls actually work under the hood. Not just use the outputs, but understand the math behind CPM scheduling, earned value, and critical path analysis.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Building Nivel was my way of doing that. The best way to learn something is to build it yourself, so that&apos;s what I did.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">What It Does</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel is a browser-based project management platform that includes:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>CPM Scheduling:</strong> Forward and backward pass calculations with automatic critical path identification</li>
              <li><strong>Earned Value Management:</strong> Track planned vs. actual progress with standard EVM metrics including CPI, SPI, and variance analysis</li>
              <li><strong>Network Diagrams:</strong> Visual representation of your project logic with full and critical path views</li>
              <li><strong>Gantt Charts:</strong> Interactive scheduling view with dependency visualization and critical path highlighting</li>
              <li><strong>S-Curve Reporting:</strong> Cumulative progress tracking for cost and schedule performance</li>
              <li><strong>Dependency Management:</strong> Finish-to-start dependency logic with topological sorting to ensure valid schedules</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              No downloads, no installations, no license fees. Just open your browser and go.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Why It&apos;s Free</h2>
            <p className="text-muted-foreground leading-relaxed">
              I built Nivel because I wanted to learn, and I want others to learn too.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              Project controls shouldn&apos;t be something you only get exposed to if you land at the right company or can afford the right software. A junior PM should be able to open a tool, build a CPM schedule, see how earned value works, and actually understand what&apos;s happening behind the numbers. That kind of hands-on learning is hard to get when the tools are locked behind enterprise paywalls.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              So Nivel is free. No sales team, no hidden agenda, no plan to harvest your data. Just a tool built by someone in the industry who thinks more people should have access to proper project controls.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              In return, all I ask is that you use it, break it, and tell me what you think. Your feedback is what makes this better.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Current Status</h2>
            <p className="text-muted-foreground leading-relaxed">
              Nivel is in public beta. The core features are built and functional, but the platform is still under active development. You may encounter bugs, and things will change as the platform evolves based on feedback from people actually using it.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              If you run into issues or have ideas, I&apos;d love to hear from you at{" "}
              <a href="mailto:admin@nivelpm.app" className="text-primary hover:underline">
                admin@nivelpm.app
              </a>.
            </p>
          </section>
        </div>

      </div>
    </div>
  );
}
