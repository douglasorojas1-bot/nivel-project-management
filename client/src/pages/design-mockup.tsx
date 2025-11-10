import { Link } from "wouter";
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  DollarSign,
  LayoutDashboard,
  ArrowLeft,
  Target,
  Layers
} from "lucide-react";
import styles from "./design-mockup.module.css";

export default function DesignMockup() {
  return (
    <div className={styles.mockupShell} data-testid="container-design-mockup">
      {/* Header */}
      <header className={styles.header}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              <Link href="/">
                <span className={styles.logo}>Nivel</span>
              </Link>
              <Link href="/dashboard">
                <button className={styles.backButton}>
                  <ArrowLeft className="h-4 w-4" />
                  Back to Dashboard
                </button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className={styles.userAvatar}>
                <span className={styles.userInitials}>JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Page Title */}
        <div className="mb-8">
          <h2 className={styles.pageTitle}>
            Design Recommendations Mockup
          </h2>
          <p className={styles.pageSubtitle}>
            Enterprise-grade UI patterns recommended for NIVEL
          </p>
        </div>

        {/* Tier 1: Executive Snapshot */}
        <section className="mb-8">
          <h3 className={styles.sectionHeading}>
            <Target className="h-5 w-5" style={{ color: '#001F3F' }} />
            Tier 1: Executive Snapshot
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* KPI Card 1 - Portfolio Health */}
            <div className="kpiCard">
              <div className="flex items-center justify-between mb-3">
                <div className={styles.kpiLabel}>Portfolio Health</div>
                <CheckCircle2 className="h-5 w-5" style={{ color: '#22C55E' }} />
              </div>
              <div className={styles.kpiValue}>92%</div>
              <div className={`${styles.kpiTrend} ${styles.success}`}>
                <TrendingUp className="h-3 w-3" />
                <span>+5% vs last week</span>
              </div>
            </div>

            {/* KPI Card 2 - Critical Issues */}
            <div className="kpiCard">
              <div className="flex items-center justify-between mb-3">
                <div className={styles.kpiLabel}>Critical Issues</div>
                <AlertTriangle className="h-5 w-5" style={{ color: '#F59E0B' }} />
              </div>
              <div className={styles.kpiValue}>3</div>
              <div className={`${styles.kpiTrend} ${styles.neutral}`}>
                <Clock className="h-3 w-3" />
                <span>2 require action today</span>
              </div>
            </div>

            {/* KPI Card 3 - Budget Performance */}
            <div className="kpiCard">
              <div className="flex items-center justify-between mb-3">
                <div className={styles.kpiLabel}>Budget Performance</div>
                <DollarSign className="h-5 w-5" style={{ color: '#001F3F' }} />
              </div>
              <div className={styles.kpiValue}>0.98</div>
              <div className={`${styles.kpiTrend} ${styles.success}`}>
                <span>CPI (2% under budget)</span>
              </div>
            </div>

            {/* KPI Card 4 - Schedule Index */}
            <div className="kpiCard">
              <div className="flex items-center justify-between mb-3">
                <div className={styles.kpiLabel}>Schedule Index</div>
                <TrendingDown className="h-5 w-5" style={{ color: '#EF4444' }} />
              </div>
              <div className={styles.kpiValue}>0.87</div>
              <div className={`${styles.kpiTrend} ${styles.error}`}>
                <TrendingDown className="h-3 w-3" />
                <span>13% behind schedule</span>
              </div>
            </div>
          </div>
        </section>

        {/* Tier 2: Risk Triage Panel */}
        <section className="mb-8">
          <h3 className={styles.sectionHeading}>
            <Layers className="h-5 w-5" style={{ color: '#001F3F' }} />
            Tier 2: Priority Intelligence
          </h3>

          <div className="riskCard">
            <div className={styles.riskHeader}>
              <div className={styles.riskTitle}>Risk Triage</div>
              <div className={styles.badgeCritical + ' ' + styles.badge}>
                3 Critical
              </div>
            </div>
            
            <div>
              {/* Risk Item 1 */}
              <div className={styles.riskItem}>
                <div className="flex items-start gap-3 flex-1">
                  <AlertTriangle className="h-5 w-5 mt-0.5 flex-shrink-0" style={{ color: '#EF4444' }} />
                  <div className="flex-1">
                    <div className={styles.riskItemTitle}>
                      Foundation Work 15% Behind Schedule
                    </div>
                    <div className={styles.riskItemDetail}>
                      Brooklyn Heights Tower • Expected 65%, Actual 50%
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className={styles.badgeCritical + ' ' + styles.badge}>Critical</div>
                  <span className="text-xs" style={{ color: '#9CA3AF' }}>2 days ago</span>
                </div>
              </div>

              {/* Risk Item 2 */}
              <div className={styles.riskItem}>
                <div className="flex items-start gap-3 flex-1">
                  <AlertTriangle className="h-5 w-5 mt-0.5 flex-shrink-0" style={{ color: '#F59E0B' }} />
                  <div className="flex-1">
                    <div className={styles.riskItemTitle}>
                      HVAC Installation Budget Overrun
                    </div>
                    <div className={styles.riskItemDetail}>
                      Manhattan Office Retrofit • $45K over allocated budget
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className={styles.badgeHigh + ' ' + styles.badge}>High</div>
                  <span className="text-xs" style={{ color: '#9CA3AF' }}>5 days ago</span>
                </div>
              </div>

              {/* Risk Item 3 */}
              <div className={styles.riskItem}>
                <div className="flex items-start gap-3 flex-1">
                  <Clock className="h-5 w-5 mt-0.5 flex-shrink-0" style={{ color: '#3B82F6' }} />
                  <div className="flex-1">
                    <div className={styles.riskItemTitle}>
                      Permit Approval Pending Review
                    </div>
                    <div className={styles.riskItemDetail}>
                      Brooklyn Heights Tower • Electrical inspection scheduled
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className={styles.badgeMedium + ' ' + styles.badge}>Medium</div>
                  <span className="text-xs" style={{ color: '#9CA3AF' }}>1 week ago</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Design Principles */}
        <section className="mb-8">
          <h3 className={styles.sectionHeading}>
            <LayoutDashboard className="h-5 w-5" style={{ color: '#001F3F' }} />
            Key Design Improvements
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="improvementCard">
              <div className={styles.improvementTitle}>Simplified Typography</div>
              <div className={styles.improvementList}>
                <p>• Single font family (Inter) instead of 3 fonts</p>
                <p>• Consistent font weights (400, 500, 600)</p>
                <p>• Clear hierarchy with size and weight only</p>
              </div>
            </div>

            <div className="improvementCard">
              <div className={styles.improvementTitle}>Neutral Background</div>
              <div className={styles.improvementList}>
                <p>• Solid background color (no gradients)</p>
                <p>• Consistent card elevation with subtle shadows</p>
                <p>• Professional corporate aesthetic</p>
              </div>
            </div>

            <div className="improvementCard">
              <div className={styles.improvementTitle}>Progressive Disclosure</div>
              <div className={styles.improvementList}>
                <p>• 3-tier information architecture</p>
                <p>• Most critical data above the fold</p>
                <p>• Details accessible via expansion/navigation</p>
              </div>
            </div>

            <div className="improvementCard">
              <div className={styles.improvementTitle}>Enhanced Accessibility</div>
              <div className={styles.improvementList}>
                <p>• Icons + text labels (not color alone)</p>
                <p>• Clear status indicators with redundancy</p>
                <p>• High contrast for readability</p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer Note */}
        <div className={styles.infoBanner}>
          <p>
            <strong>Note:</strong> This mockup demonstrates recommended UI patterns 
            including executive KPI cards, risk triage panels, simplified typography (Inter only), 
            solid neutral background (#F8FAFB), and cleaner visual hierarchy. These patterns improve 
            decision speed and align with enterprise standards from Asana, Monday.com, and Smartsheet.
          </p>
        </div>
      </main>
    </div>
  );
}
