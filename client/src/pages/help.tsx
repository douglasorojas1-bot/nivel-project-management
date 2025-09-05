import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import Navigation from "@/components/navigation";
import { 
  HelpCircle, 
  Send, 
  Search, 
  Book, 
  MessageCircle, 
  Clock, 
  CheckCircle,
  AlertTriangle,
  FileText,
  Video,
  Download
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

const faqData = [
  {
    id: "getting-started",
    question: "How do I create my first project in Yavin?",
    answer: "To create your first project, navigate to the Projects page and click 'New Project'. Fill in the project details including name, description, location, start/end dates, and total budget. Once created, you can start adding tasks and tracking progress.",
    category: "Getting Started"
  },
  {
    id: "task-management",
    question: "How do I add and manage tasks within a project?",
    answer: "In your project dashboard, click 'Add Task' to create new tasks. For each task, specify the name, description, start/end dates, estimated cost, and any dependencies. You can update progress, add notes, and modify details as work progresses.",
    category: "Project Management"
  },
  {
    id: "earned-value",
    question: "What is Earned Value Management and how does Yavin calculate it?",
    answer: "Earned Value Management (EVM) tracks project performance by comparing planned work (PV), completed work value (EV), and actual costs (AC). Yavin automatically calculates key metrics like Schedule Performance Index (SPI) and Cost Performance Index (CPI) to help you understand project health.",
    category: "Analytics"
  },
  {
    id: "budget-tracking",
    question: "How do I track project budgets and costs?",
    answer: "Set estimated costs for each task when creating them. As work progresses, update actual costs through progress updates. Yavin provides real-time budget analysis, variance reports, and alerts when approaching budget thresholds.",
    category: "Budget Management"
  },
  {
    id: "team-collaboration",
    question: "How do I add team members and manage permissions?",
    answer: "Navigate to Settings > Users to invite team members. Assign roles (Project Manager, Engineer, Contributor, or Viewer) to control access levels. Team members will receive email invitations to join your projects.",
    category: "Team Management"
  },
  {
    id: "notifications",
    question: "How do I customize my notification preferences?",
    answer: "Go to your Profile > Notifications to configure email and push notifications. You can set preferences for project updates, task deadlines, budget alerts, and report frequency to match your workflow needs.",
    category: "Settings"
  },
  {
    id: "reports-export",
    question: "Can I export project data and generate reports?",
    answer: "Yes! Yavin provides comprehensive reporting features. You can export project data as PDF reports, Excel spreadsheets, or CSV files. Custom date ranges and filtered data export options are available in the Reports section.",
    category: "Reporting"
  },
  {
    id: "ai-features",
    question: "What AI features are available in Yavin?",
    answer: "Yavin's AI capabilities are currently in development. Planned features include intelligent project insights, risk prediction, schedule optimization, and automated progress analysis. Stay tuned for updates as these features become available.",
    category: "AI & Analytics"
  },
  {
    id: "data-security",
    question: "How secure is my project data in Yavin?",
    answer: "Yavin employs enterprise-grade security including data encryption, secure authentication, role-based access control, and regular security audits. Your project data is backed up regularly and stored securely in compliance with industry standards.",
    category: "Security"
  },
  {
    id: "integrations",
    question: "Does Yavin integrate with other tools?",
    answer: "Yavin offers integrations with popular construction and project management tools. Export capabilities include Excel, PDF, and CSV formats. API access for custom integrations may be available depending on your plan.",
    category: "Integrations"
  }
];

export default function Help() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  
  // Contact form state
  const [contactForm, setContactForm] = useState({
    category: "",
    subject: "",
    message: "",
    priority: "normal"
  });

  // Filter FAQs based on search and category
  const filteredFAQs = faqData.filter(faq => {
    const matchesSearch = faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = ["all", ...Array.from(new Set(faqData.map(faq => faq.category)))];

  // Submit contact form mutation
  const submitContactMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/support-tickets", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Support Request Submitted",
        description: "We've received your message and will respond within 24 hours.",
      });
      setContactForm({
        category: "",
        subject: "",
        message: "",
        priority: "normal"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Submission Failed",
        description: "Failed to submit your request. Please try again or contact support directly.",
        variant: "destructive",
      });
    },
  });

  const handleContactSubmit = () => {
    if (!contactForm.category || !contactForm.subject || !contactForm.message) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    submitContactMutation.mutate(contactForm);
  };

  const handleInputChange = (field: string, value: string) => {
    setContactForm(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Help & Support</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Find answers to common questions or get in touch with our support team
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Search and FAQ Section */}
            <div className="lg:col-span-2 space-y-6">
              {/* Search */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Search className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Search Help Articles</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="relative">
                    <Input
                      placeholder="Search for help articles..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="rounded-full pl-10"
                    />
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  </div>
                  
                  <div className="flex flex-wrap gap-2">
                    {categories.map(category => (
                      <Button
                        key={category}
                        variant={selectedCategory === category ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedCategory(category)}
                        className="rounded-full"
                      >
                        {category === "all" ? "All Topics" : category}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* FAQ Section */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Frequently Asked Questions</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  {filteredFAQs.length > 0 ? (
                    <Accordion type="single" collapsible className="w-full">
                      {filteredFAQs.map((faq) => (
                        <AccordionItem key={faq.id} value={faq.id}>
                          <AccordionTrigger className="text-left hover:no-underline">
                            <div className="flex items-start gap-3">
                              <Badge variant="secondary" className="text-xs">
                                {faq.category}
                              </Badge>
                              <span className="flex-1">{faq.question}</span>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="text-muted-foreground pt-2">
                            {faq.answer}
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  ) : (
                    <div className="text-center py-8">
                      <HelpCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">
                        No help articles found matching your search.
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Try using different keywords or contact support below.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Contact Support & Resources */}
            <div className="space-y-6">
              {/* Contact Form */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Contact Support</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="category">Category *</Label>
                    <Select 
                      value={contactForm.category} 
                      onValueChange={(value) => handleInputChange('category', value)}
                    >
                      <SelectTrigger id="category" className="rounded-full">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="technical">Technical Issue</SelectItem>
                        <SelectItem value="billing">Billing Question</SelectItem>
                        <SelectItem value="feature">Feature Request</SelectItem>
                        <SelectItem value="account">Account Support</SelectItem>
                        <SelectItem value="general">General Question</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="priority">Priority</Label>
                    <Select 
                      value={contactForm.priority} 
                      onValueChange={(value) => handleInputChange('priority', value)}
                    >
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

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject *</Label>
                    <Input
                      id="subject"
                      placeholder="Brief description of your issue"
                      value={contactForm.subject}
                      onChange={(e) => handleInputChange('subject', e.target.value)}
                      className="rounded-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message *</Label>
                    <Textarea
                      id="message"
                      placeholder="Please provide detailed information about your question or issue..."
                      value={contactForm.message}
                      onChange={(e) => handleInputChange('message', e.target.value)}
                      className="min-h-[120px] resize-none"
                    />
                  </div>

                  <Button 
                    onClick={handleContactSubmit} 
                    className="w-full"
                    disabled={submitContactMutation.isPending}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {submitContactMutation.isPending ? "Sending..." : "Send Message"}
                  </Button>
                </CardContent>
              </Card>

              {/* Resources */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Book className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Additional Resources</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer">
                      <FileText className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">User Guide</p>
                        <p className="text-xs text-muted-foreground">Complete documentation</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer">
                      <Video className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">Video Tutorials</p>
                        <p className="text-xs text-muted-foreground">Step-by-step guides</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer">
                      <Download className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">Quick Start Guide</p>
                        <p className="text-xs text-muted-foreground">PDF download</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Support Status */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Support Hours</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="text-sm">24/7 Online Support</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-500" />
                      <span className="text-sm">Response within 24 hours</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <span className="text-sm">Priority support for urgent issues</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}