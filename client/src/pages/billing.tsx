import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import Navigation from "@/components/navigation";
import {
  CreditCard,
  Download,
  Calendar,
  DollarSign,
  CheckCircle,
  AlertCircle,
  Plus,
  Edit3,
  Trash2,
  Building2,
  Users,
  Star,
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle,
  CreditCard,
  DollarSign,
  Download,
  Edit3,
  Plus,
  Save,
  Shield,
  Star,
  Trash2,
  Users,
} from "lucide-react";
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Billing() {
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState("professional");
  const [billingPreferences, setBillingPreferences] = useState(() => {
    try {
      const stored = localStorage.getItem("nivel_billing_preferences");
      return stored
        ? JSON.parse(stored)
        : {
            autopayEnabled: true,
            invoiceEmail: "finance@example.com",
            sendDunning: true,
            exportFormat: "pdf",
            taxId: "",
          };
    } catch (error) {
      console.error("Failed to parse billing preferences", error);
      return {
        autopayEnabled: true,
        invoiceEmail: "finance@example.com",
        sendDunning: true,
        exportFormat: "pdf",
        taxId: "",
      };
    }
  });

  useEffect(() => {
    localStorage.setItem("nivel_billing_preferences", JSON.stringify(billingPreferences));
  }, [billingPreferences]);
  
  const currentPlan = {
    name: "Professional",
    price: 49,
    period: "month",
    users: 10,
    projects: 25,
    storage: "100 GB",
    support: "Priority Support"
  };

  const plans = [
    {
      id: "starter",
      name: "Starter",
      price: 19,
      period: "month",
      features: [
        "Up to 3 users",
        "5 projects",
        "10 GB storage",
        "Basic support",
        "Email notifications"
      ],
      popular: false
    },
    {
      id: "professional", 
      name: "Professional",
      price: 49,
      period: "month",
      features: [
        "Up to 10 users",
        "25 projects",
        "100 GB storage",
        "Priority support",
        "Advanced reporting",
        "AI insights (In Development)"
      ],
      popular: true
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: 99,
      period: "month",
      features: [
        "Unlimited users",
        "Unlimited projects",
        "1 TB storage",
        "24/7 dedicated support",
        "Custom integrations",
        "Advanced security",
        "AI insights (In Development)"
      ],
      popular: false
    }
  ];

  const paymentMethods = [
    {
      id: 1,
      type: "card",
      brand: "Visa",
      last4: "4242",
      expiry: "12/26",
      primary: true
    },
    {
      id: 2,
      type: "card", 
      brand: "Mastercard",
      last4: "8888",
      expiry: "08/25",
      primary: false
    }
  ];

  const invoices = [
    {
      id: "INV-2024-001",
      date: "2024-01-01",
      amount: 49.00,
      status: "paid",
      plan: "Professional"
    },
    {
      id: "INV-2023-012",
      date: "2023-12-01",
      amount: 49.00,
      status: "paid",
      plan: "Professional"
    },
    {
      id: "INV-2023-011",
      date: "2023-11-01",
      amount: 49.00,
      status: "paid",
      plan: "Professional"
    },
    {
      id: "INV-2023-010",
      date: "2023-10-01",
      amount: 49.00,
      status: "paid",
      plan: "Professional"
    }
  ];

  const handlePlanChange = (planId: string) => {
    if (planId === currentPlan.name.toLowerCase()) return;

    toast({
      title: "Plan Update Requested",
      description: `Your request to change to the ${planId} plan has been submitted.`,
    });
  };

  const downloadInvoice = (invoiceId: string) => {
    toast({
      title: "Download Started",
      description: `Invoice ${invoiceId} is being downloaded.`,
    });
  };

  const addPaymentMethod = () => {
    toast({
      title: "Add Payment Method",
      description: "Redirecting to secure payment form...",
    });
  };

  const handleBillingPreferenceChange = (field: string, value: string | boolean) => {
    setBillingPreferences(prev => ({ ...prev, [field]: value }));
  };

  const handleBillingSave = () => {
    toast({
      title: "Billing preferences saved",
      description: "Autopay, invoice recipients, and export formats have been updated.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Billing & Subscription</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Manage your subscription, billing information, and payment methods
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Current Plan & Usage */}
            <div className="lg:col-span-1 space-y-6">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Current Plan</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-xl font-bold text-foreground">{currentPlan.name}</h3>
                    <div className="flex items-baseline justify-center gap-1 mt-2">
                      <span className="text-2xl font-bold text-primary">${currentPlan.price}</span>
                      <span className="text-sm text-muted-foreground">/{currentPlan.period}</span>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Users</span>
                      <span className="font-medium">3 / {currentPlan.users}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Projects</span>
                      <span className="font-medium">12 / {currentPlan.projects}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Storage</span>
                      <span className="font-medium">45 GB / {currentPlan.storage}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Support</span>
                      <span className="font-medium">{currentPlan.support}</span>
                    </div>
                  </div>

                  <Button variant="outline" className="w-full">
                    Manage Plan
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Next Billing</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <p className="text-sm text-muted-foreground">Your next bill is</p>
                    <p className="text-2xl font-bold text-foreground mt-1">${currentPlan.price}.00</p>
                    <p className="text-sm text-muted-foreground mt-1">on February 1, 2024</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Available Plans */}
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Available Plans</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {plans.map((plan) => (
                      <div 
                        key={plan.id}
                        className={`relative p-4 rounded-lg border ${
                          plan.popular ? 'border-primary bg-primary/5' : 'border-border'
                        } ${selectedPlan === plan.id ? 'ring-2 ring-primary' : ''}`}
                      >
                        {plan.popular && (
                          <Badge className="absolute -top-2 left-1/2 -translate-x-1/2">
                            Most Popular
                          </Badge>
                        )}
                        
                        <div className="text-center mb-4">
                          <h3 className="font-semibold text-foreground">{plan.name}</h3>
                          <div className="flex items-baseline justify-center gap-1 mt-2">
                            <span className="text-2xl font-bold text-foreground">${plan.price}</span>
                            <span className="text-sm text-muted-foreground">/{plan.period}</span>
                          </div>
                        </div>

                        <ul className="space-y-2 mb-4">
                          {plan.features.map((feature, index) => (
                            <li key={index} className="flex items-center gap-2 text-sm">
                              <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                              <span className="text-muted-foreground">{feature}</span>
                            </li>
                          ))}
                        </ul>

                        <Button 
                          variant={plan.id === currentPlan.name.toLowerCase() ? "secondary" : "outline"}
                          className="w-full"
                          disabled={plan.id === currentPlan.name.toLowerCase()}
                          onClick={() => handlePlanChange(plan.id)}
                        >
                          {plan.id === currentPlan.name.toLowerCase() ? "Current Plan" : "Select Plan"}
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Payment Methods */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <CardTitle className="text-lg">Payment Methods</CardTitle>
                    </div>
                    <Button size="sm" onClick={addPaymentMethod}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add New
                    </Button>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {paymentMethods.map((method) => (
                      <div key={method.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center gap-3">
                          <CreditCard className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">
                                {method.brand} ending in {method.last4}
                              </span>
                              {method.primary && (
                                <Badge variant="secondary" className="text-xs">Primary</Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">Expires {method.expiry}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm">
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          {!method.primary && (
                            <Button variant="ghost" size="sm">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Billing History */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Billing History</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {invoices.map((invoice) => (
                      <div key={invoice.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{invoice.id}</span>
                            <Badge
                              variant={invoice.status === 'paid' ? 'secondary' : 'destructive'}
                              className="text-xs"
                            >
                              {invoice.status === 'paid' && <CheckCircle className="h-3 w-3 mr-1" />}
                              {invoice.status === 'overdue' && <AlertCircle className="h-3 w-3 mr-1" />}
                              {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {new Date(invoice.date).toLocaleDateString()} • {invoice.plan}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-sm">${invoice.amount.toFixed(2)}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => downloadInvoice(invoice.id)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Billing Contacts & Preferences */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Billing Contacts</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="invoiceEmail">Invoice recipient</Label>
                    <Input
                      id="invoiceEmail"
                      type="email"
                      value={billingPreferences.invoiceEmail}
                      onChange={(event) => handleBillingPreferenceChange('invoiceEmail', event.target.value)}
                      placeholder="finance@example.com"
                      className="rounded-full"
                    />
                    <p className="text-xs text-muted-foreground">We'll send invoices and payment confirmations to this address.</p>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Enable autopay</Label>
                      <p className="text-xs text-muted-foreground">Automatically charge the primary payment method on renewal.</p>
                    </div>
                    <Switch
                      checked={billingPreferences.autopayEnabled}
                      onCheckedChange={(checked) => handleBillingPreferenceChange('autopayEnabled', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Send dunning notices</Label>
                      <p className="text-xs text-muted-foreground">Alert accounting if a payment is past due.</p>
                    </div>
                    <Switch
                      checked={billingPreferences.sendDunning}
                      onCheckedChange={(checked) => handleBillingPreferenceChange('sendDunning', checked)}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="exportFormat">Invoice export format</Label>
                      <Select
                        value={billingPreferences.exportFormat}
                        onValueChange={(value) => handleBillingPreferenceChange('exportFormat', value)}
                      >
                        <SelectTrigger id="exportFormat" className="rounded-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pdf">PDF</SelectItem>
                          <SelectItem value="csv">CSV</SelectItem>
                          <SelectItem value="xlsx">Excel</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="taxId">Tax ID / VAT</Label>
                      <Input
                        id="taxId"
                        value={billingPreferences.taxId}
                        onChange={(event) => handleBillingPreferenceChange('taxId', event.target.value)}
                        placeholder="Optional"
                        className="rounded-full"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button variant="outline" size="sm" onClick={handleBillingSave}>
                      <Save className="h-4 w-4 mr-2" />
                      Save preferences
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Security */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Payment Security</CardTitle>
                  </div>
                  <div className="h-px bg-blue-500 w-full"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 border rounded-lg bg-muted/40">
                    <p className="text-sm text-muted-foreground">
                      Nivel tokenizes your cards using PCI DSS compliant providers. Sensitive data never touches our servers.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-muted-foreground">
                    <div className="p-3 border rounded-lg">
                      <p className="font-medium text-foreground">Compliance</p>
                      <p>PCI DSS Level 1</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="font-medium text-foreground">Encryption</p>
                      <p>AES-256 at rest</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="font-medium text-foreground">Fraud checks</p>
                      <p>3DSecure & velocity limits</p>
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    Need additional controls? Reach out to <a href="mailto:security@nivel.com" className="text-primary hover:underline">security@nivel.com</a> to enable payment approvals and role-based spend limits.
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