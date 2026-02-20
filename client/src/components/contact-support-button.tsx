import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  MessageCircle,
  Send,
  X,
  CheckCircle2,
  Bug,
  Lightbulb,
  HelpCircle,
  ChevronLeft,
  Clock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@/contexts/user-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";

type WidgetView = "home" | "compose" | "sent" | "history";

const QUICK_ACTIONS = [
  { id: "bug", label: "Report a bug", icon: Bug, category: "technical" },
  { id: "feature", label: "Request a feature", icon: Lightbulb, category: "feature" },
  { id: "question", label: "Ask a question", icon: HelpCircle, category: "general" },
] as const;

export default function ContactSupportButton() {
  const { toast } = useToast();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<WidgetView>("home");
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(() => {
    try { return localStorage.getItem("support-alert-dismissed") === "1"; } catch { return false; }
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Entrance animation on mount
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 600);
    return () => clearTimeout(t);
  }, []);

  // Fetch ticket history
  const { data: tickets } = useQuery({
    queryKey: ["/api/support-tickets"],
    enabled: open,
  });

  const ticketList = Array.isArray(tickets) ? tickets : [];

  // Auto-focus textarea when entering compose view
  useEffect(() => {
    if (view === "compose" && textareaRef.current) {
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [view]);

  const handleOpen = () => {
    setOpen(true);
    setView("home");
    setMessage("");
  };

  const handleClose = () => {
    setOpen(false);
    setView("home");
    setMessage("");
    setCategory("general");
  };

  const handleQuickAction = (action: (typeof QUICK_ACTIONS)[number]) => {
    setCategory(action.category);
    setView("compose");
  };

  const handleSubmit = async () => {
    if (!message.trim()) {
      toast({
        title: "Message required",
        description: "Please describe how we can help.",
        variant: "destructive",
      });
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/contact-support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: user?.name || "",
          email: user?.email || "",
          message: message.trim(),
          category,
        }),
      });

      if (!res.ok) throw new Error(await res.text());

      queryClient.invalidateQueries({ queryKey: ["/api/support-tickets"] });
      setView("sent");
    } catch {
      toast({
        title: "Failed to send",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendAnother = () => {
    setMessage("");
    setCategory("general");
    setView("home");
  };

  // Status badge helper
  const statusBadge = (status: string) => {
    if (status === "open") return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">{status}</Badge>;
    if (status === "in-progress") return <Badge className="text-[10px] px-1.5 py-0">{status}</Badge>;
    return <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{status}</Badge>;
  };

  return (
    <>
      {/* Floating trigger pill */}
      {!open && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
          {!alertDismissed && mounted && (
            <div className="flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 pl-3 pr-1.5 py-1.5 shadow-md animate-in fade-in slide-in-from-bottom-2 duration-500 motion-reduce:animate-none">
              <span className="text-xs font-medium whitespace-nowrap">We'd love your feedback!</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setAlertDismissed(true);
                  try { localStorage.setItem("support-alert-dismissed", "1"); } catch {}
                }}
                className="text-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
                aria-label="Dismiss"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          <button
            aria-label="Contact support"
            onClick={handleOpen}
            className={`flex items-center gap-2 rounded-full bg-primary text-primary-foreground pl-3.5 pr-4 py-2.5 shadow-lg transition-all duration-500 hover:shadow-xl hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              !alertDismissed && mounted ? "ring-2 ring-amber-400/60 ring-offset-2 ring-offset-background" : ""
            } ${
              mounted
                ? "translate-y-0 opacity-100"
                : "translate-y-4 opacity-0"
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            <span className="text-sm font-medium">Support</span>
          </button>
        </div>
      )}

      {/* Expanded widget panel */}
      {open && (
        <div
          className="fixed bottom-6 right-6 z-50 w-[340px] rounded-2xl border bg-card shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300"
          style={{ maxHeight: "min(520px, calc(100vh - 80px))" }}
        >
          {/* ─── Header ─── */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-primary/5">
            <div className="flex items-center gap-2">
              {view !== "home" && view !== "sent" && (
                <button
                  onClick={() => setView("home")}
                  className="text-muted-foreground hover:text-foreground transition-colors mr-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              <div>
                <h3 className="text-sm font-semibold text-foreground leading-tight">
                  {view === "history"
                    ? "Your Messages"
                    : view === "compose"
                      ? "New Message"
                      : "How can we help?"}
                </h3>
                {view === "home" && (
                  <p className="text-[11px] text-muted-foreground">
                    Standard replies are under 4 business hours
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={handleClose}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* ─── Body ─── */}
          <div className="flex-1 overflow-y-auto">
            {/* HOME VIEW */}
            {view === "home" && (
              <div className="p-4 space-y-4">
                {/* Quick actions */}
                <div className="space-y-2">
                  {QUICK_ACTIONS.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.id}
                        onClick={() => handleQuickAction(action)}
                        className="flex items-center gap-3 w-full rounded-xl border p-3 text-left transition-colors hover:bg-accent/50 hover:border-primary/30 group"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary/20 transition-colors">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-medium text-foreground">
                          {action.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Or just type */}
                <button
                  onClick={() => {
                    setCategory("general");
                    setView("compose");
                  }}
                  className="w-full rounded-xl border border-dashed p-3 text-sm text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors text-center"
                >
                  Or just send us a message...
                </button>

                {/* Ticket history link */}
                {ticketList.length > 0 && (
                  <button
                    onClick={() => setView("history")}
                    className="flex items-center gap-2 w-full text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    View your previous messages ({ticketList.length})
                  </button>
                )}
              </div>
            )}

            {/* COMPOSE VIEW */}
            {view === "compose" && (
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs capitalize">
                    {category === "technical"
                      ? "Bug report"
                      : category === "feature"
                        ? "Feature request"
                        : "Question"}
                  </Badge>
                </div>

                <Textarea
                  ref={textareaRef}
                  placeholder={
                    category === "technical"
                      ? "Describe what happened and what you expected..."
                      : category === "feature"
                        ? "Tell us about the feature you'd like..."
                        : "What can we help you with?"
                  }
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="min-h-[120px] resize-none text-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      handleSubmit();
                    }
                  }}
                />

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">
                    Ctrl+Enter to send
                  </span>
                  <Button
                    size="sm"
                    onClick={handleSubmit}
                    disabled={sending || !message.trim()}
                  >
                    {sending ? (
                      <span className="flex items-center gap-1.5">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                        Sending
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <Send className="h-3.5 w-3.5" />
                        Send
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* SENT VIEW */}
            {view === "sent" && (
              <div className="flex flex-col items-center gap-4 p-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
                  <CheckCircle2 className="h-7 w-7 text-emerald-500" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Message sent!</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    We'll get back to you as soon as possible.
                  </p>
                </div>
                <div className="flex gap-2 mt-2">
                  <Button variant="outline" size="sm" onClick={handleSendAnother}>
                    Send another
                  </Button>
                  <Button size="sm" onClick={handleClose}>
                    Done
                  </Button>
                </div>
              </div>
            )}

            {/* HISTORY VIEW */}
            {view === "history" && (
              <div className="p-4 space-y-3">
                {ticketList.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No messages yet.
                  </p>
                ) : (
                  (ticketList as any[])
                    .slice()
                    .sort(
                      (a: any, b: any) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                    )
                    .slice(0, 10)
                    .map((ticket: any) => (
                      <div
                        key={ticket.id}
                        className="rounded-lg border p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-foreground leading-snug line-clamp-1">
                            {ticket.subject || "Support message"}
                          </p>
                          {statusBadge(ticket.status)}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {ticket.message}
                        </p>
                        <p className="text-[10px] text-muted-foreground/70">
                          {new Date(ticket.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
