import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Navigation from "@/components/navigation";
import { 
  HelpCircle, 
  MessageSquare, 
  Mail, 
  Phone, 
  FileText, 
  Video, 
  Search,
  Clock,
  CheckCircle,
  Send,
  Book,
  Lightbulb,
  AlertCircle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Help() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [supportForm, setSupportForm] = useState({
    category: "",
    subject: "",
    message: "",
    priority: "normal"
  });

  const faqs = [
    {
      question: "How do I create a new project?",
      answer: "To create a new project, navigate to the Projects page and click the 'Add Project' button. Fill in the project details including name, budget, start date, and end date, then click 'Create Project'."
    },
    {
      question: "How do I track project progress?",
      answer: "Project progress is automatically calculated based on completed tasks. You can view progress on the Dashboard or Projects page. Each task completion updates the overall project percentage."
    },
    {
      question: "What is earned value management?",
      answer: "Earned Value Management (EVM) is a project management technique that measures project performance by comparing planned work, completed work, and actual costs. Our system calculates key metrics like Schedule Performance Index (SPI) and Cost Performance Index (CPI)."
    },
    {
      question: "How do I add team members to a project?",
      answer: "Go to the Permissions page or use the team management section in your project settings. Click 'Add Member', enter their email address, and assign appropriate permissions (Viewer, Contributor, Project Manager, or Executive)."
    },
    {
      question: "Can I export project reports?",
      answer: "Yes, you can export project reports from the Reports page. Click the export button and choose your preferred format (PDF, Excel, or CSV). Reports include financial summaries, progress updates, and earned value metrics."
    },
    {
      question: "How do AI insights work?",
      answer: "AI insights analyze your project data to provide predictions, risk assessments, and recommendations. This feature is currently in development and will be available in a future update."
    },
    {
      question: "What happens if I exceed my plan limits?",
      answer: "If you exceed your plan's user or project limits, you'll receive a notification to upgrade. Your existing data remains safe, but you won't be able to add new users or projects until you upgrade or remove some existing ones."
    },
    {
      question: "How do I change my password?",
      answer: "Go to the Security page in your account settings. Enter your current password and your new password twice, then click 'Update Password'. We recommend using a strong password with at least 8 characters."
    }
  ];

  const resources = [
    {
      title: "Getting Started Guide",
      description: "Complete walkthrough for new users",
      icon: Book,
      type: "Guide",
      link: "#"
    },
    {
      title: "Video Tutorials",
      description: "Watch step-by-step video instructions",
      icon: Video,
      type: "Video",
      link: "#"
    },
    {
      title: "Best Practices",
      description: "Tips for effective project management",
      icon: Lightbulb,
      type: "Tips",
      link: "#"
    },
    {
      title: "API Documentation",
      description: "Integration guides and API reference",
      icon: FileText,
      type: "Technical",
      link: "#"
    }
  ];

  const recentTickets = [
    {
      id: "TK-2024-001",
      subject: "Dashboard loading slowly",
      status: "resolved",
      created: "2 days ago",
      updated: "1 day ago"
    },
    {
      id: "TK-2024-002", 
      subject: "Export functionality question",
      status: "closed",
      created: "1 week ago",
      updated: "5 days ago"
    }
  ];

  const filteredFaqs = faqs.filter(faq =>
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSupportSubmit = () => {
    if (!supportForm.category || !supportForm.subject || !supportForm.message) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Support Ticket Created",
      description: "We'll get back to you within 24 hours.",
    });

    setSupportForm({
      category: "",
      subject: "",
      message: "",
      priority: "normal"
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Help & Support</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Get help, find answers, and contact our support team
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Support Options */}
            <div className="lg:col-span-1 space-y-6">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Get Support</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <Button variant="outline" className="w-full justify-start">
                      <MessageSquare className="h-4 w-4 mr-3" />
                      Live Chat
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <Mail className="h-4 w-4 mr-3" />
                      Email Support
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <Phone className="h-4 w-4 mr-3" />
                      Phone Support
                    </Button>
                  </div>

                  <div className="text-center text-sm text-muted-foreground">
                    <p>Average response time: 2 hours</p>
                    <p>Monday - Friday, 9 AM - 6 PM EST</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Resources</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {resources.map((resource, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 cursor-pointer">
                        <div className="flex items-center gap-3">
                          <resource.icon className="h-4 w-4 text-primary" />
                          <div>
                            <p className="text-sm font-medium text-foreground">{resource.title}</p>
                            <p className="text-xs text-muted-foreground">{resource.description}</p>
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          {resource.type}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Recent Tickets */}
              {recentTickets.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-primary" />
                      <CardTitle className="text-lg">Recent Tickets</CardTitle>
                    </div>
                    <div className="h-px bg-blue-500 w-full"></div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {recentTickets.map((ticket) => (
                        <div key={ticket.id} className="p-3 border rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium">{ticket.id}</span>
                            <Badge 
                              variant={ticket.status === 'resolved' ? 'secondary' : 'outline'} 
                              className="text-xs"
                            >
                              {ticket.status === 'resolved' && <CheckCircle className="h-3 w-3 mr-1" />}
                              {ticket.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-foreground mb-1">{ticket.subject}</p>
                          <p className="text-xs text-muted-foreground">
                            Created {ticket.created} • Updated {ticket.updated}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              {/* Search & FAQ */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Search className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Frequently Asked Questions</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="mb-6">
                    <Label htmlFor="search">Search FAQ</Label>
                    <div className="relative mt-2">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="search"
                        placeholder="Search for help topics..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 rounded-full"
                      />
                    </div>
                  </div>

                  <Accordion type="single" collapsible className="w-full">
                    {filteredFaqs.map((faq, index) => (
                      <AccordionItem key={index} value={`item-${index}`}>
                        <AccordionTrigger className="text-left">
                          {faq.question}
                        </AccordionTrigger>
                        <AccordionContent className="text-muted-foreground">
                          {faq.answer}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>

                  {filteredFaqs.length === 0 && searchQuery && (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        No FAQs found matching your search. Try different keywords or contact support for help.
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* Contact Form */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Send className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Contact Support</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="category">Category *</Label>
                      <Select value={supportForm.category} onValueChange={(value) => setSupportForm(prev => ({ ...prev, category: value }))}>
                        <SelectTrigger id="category" className="rounded-full">
                          <SelectValue placeholder="Select a category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="technical">Technical Issue</SelectItem>
                          <SelectItem value="billing">Billing Question</SelectItem>
                          <SelectItem value="feature">Feature Request</SelectItem>
                          <SelectItem value="account">Account Issue</SelectItem>
                          <SelectItem value="general">General Question</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="priority">Priority</Label>
                      <Select value={supportForm.priority} onValueChange={(value) => setSupportForm(prev => ({ ...prev, priority: value }))}>
                        <SelectTrigger id="priority" className="rounded-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject *</Label>
                    <Input
                      id="subject"
                      placeholder="Brief description of your issue"
                      value={supportForm.subject}
                      onChange={(e) => setSupportForm(prev => ({ ...prev, subject: e.target.value }))}
                      className="rounded-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message *</Label>
                    <Textarea
                      id="message"
                      placeholder="Please provide as much detail as possible about your issue or question..."
                      value={supportForm.message}
                      onChange={(e) => setSupportForm(prev => ({ ...prev, message: e.target.value }))}
                      rows={6}
                      className="resize-none"
                    />
                  </div>

                  <Button onClick={handleSupportSubmit} className="w-full">
                    <Send className="h-4 w-4 mr-2" />
                    Send Support Request
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}