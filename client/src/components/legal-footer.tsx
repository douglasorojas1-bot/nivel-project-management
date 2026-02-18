import { Link } from "wouter";

export function LegalFooter() {
  return (
    <footer className="py-6 px-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} Nivel. All rights reserved.</p>
        <p className="text-center">Nivel is under active development and may occasionally make mistakes.</p>
        <div className="flex gap-6">
          <Link href="/about">
            <span className="hover:text-foreground transition-colors cursor-pointer">About</span>
          </Link>
          <Link href="/terms">
            <span className="hover:text-foreground transition-colors cursor-pointer">Terms of Service</span>
          </Link>
          <Link href="/privacy">
            <span className="hover:text-foreground transition-colors cursor-pointer">Privacy Policy</span>
          </Link>
          <Link href="/disclaimer">
            <span className="hover:text-foreground transition-colors cursor-pointer">Disclaimer</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
