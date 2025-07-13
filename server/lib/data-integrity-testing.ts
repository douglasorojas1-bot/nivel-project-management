import { storage } from "../storage";
import { calculateEarnedValueMetrics } from "./earned-value-calculations";
import { validateTaskDependencies, validateProjectBudgetAllocation, validateTaskProgressConsistency } from "@shared/schema";

// Test result interface
export interface TestResult {
  test: string;
  passed: boolean;
  expected: any;
  actual: any;
  message: string;
  timestamp: Date;
}

// Automated Data Integrity Testing Suite
export class DataIntegrityTester {
  private testResults: TestResult[] = [];

  // Run comprehensive data integrity tests
  async runAllTests(projectId: number = 1): Promise<DataIntegrityTestReport> {
    console.log('🧪 Running Data Integrity Shield Tests...');
    
    this.testResults = [];
    
    // Get project and task data
    const project = await storage.getProject(projectId);
    const tasks = await storage.getTasksByProject(projectId);
    
    if (!project || !tasks) {
      throw new Error(`Project ${projectId} or tasks not found`);
    }
    
    // Run all test categories
    await this.testDatabaseConstraints(project, tasks);
    await this.testBusinessRules(project, tasks);
    await this.testCalculationAccuracy(tasks);
    await this.testCrossComponentConsistency(project, tasks);
    await this.testPerformanceMetrics(tasks);
    
    const report = this.generateTestReport();
    console.log(`🔍 Data Integrity Tests Complete: ${report.passedTests}/${report.totalTests} passed`);
    
    return report;
  }

  // Test database-level constraints
  private async testDatabaseConstraints(project: any, tasks: any[]): Promise<void> {
    // Test project date constraints
    this.addTest(
      'Project Date Validation',
      new Date(project.endDate) > new Date(project.startDate),
      true,
      'Project end date must be after start date'
    );
    
    // Test project budget constraints
    const projectBudget = parseFloat(project.totalBudget);
    this.addTest(
      'Project Budget Validation',
      projectBudget > 0 && projectBudget <= 10000000,
      true,
      'Project budget must be positive and within limits'
    );
    
    // Test task constraints
    tasks.forEach((task, index) => {
      // Progress percentage constraints
      this.addTest(
        `Task ${index + 1} Progress Validation`,
        task.progressPercent >= 0 && task.progressPercent <= 100,
        true,
        'Task progress must be between 0 and 100'
      );
      
      // Cost constraints
      const estimatedCost = parseFloat(task.estimatedCost);
      const actualCost = parseFloat(task.actualCost);
      this.addTest(
        `Task ${index + 1} Cost Validation`,
        estimatedCost >= 0 && actualCost >= 0,
        true,
        'Task costs must be non-negative'
      );
      
      // Date constraints
      this.addTest(
        `Task ${index + 1} Date Validation`,
        new Date(task.endDate) > new Date(task.startDate),
        true,
        'Task end date must be after start date'
      );
    });
  }

  // Test business rules
  private async testBusinessRules(project: any, tasks: any[]): Promise<void> {
    // Test task dependencies
    const taskIds = tasks.map(t => t.id);
    tasks.forEach((task, index) => {
      if (task.dependencies) {
        const dependencyValid = validateTaskDependencies(task.dependencies, taskIds);
        this.addTest(
          `Task ${index + 1} Dependencies Validation`,
          dependencyValid,
          true,
          'Task dependencies must reference existing tasks'
        );
      }
    });
    
    // Test project budget allocation
    const projectBudget = parseFloat(project.totalBudget);
    const budgetAllocationValid = validateProjectBudgetAllocation(tasks, projectBudget);
    this.addTest(
      'Project Budget Allocation',
      budgetAllocationValid,
      true,
      'Total estimated task costs must not exceed project budget'
    );
    
    // Test task progress consistency
    tasks.forEach((task, index) => {
      const progressConsistency = validateTaskProgressConsistency(
        task.progressPercent,
        parseFloat(task.actualCost),
        parseFloat(task.estimatedCost)
      );
      this.addTest(
        `Task ${index + 1} Progress Consistency`,
        progressConsistency,
        true,
        'Task progress should be roughly proportional to costs incurred'
      );
    });
  }

  // Test calculation accuracy
  private async testCalculationAccuracy(tasks: any[]): Promise<void> {
    const evmMetrics = calculateEarnedValueMetrics(tasks);
    
    // Test EVM relationships
    this.addTest(
      'Schedule Variance Calculation',
      Math.abs(evmMetrics.scheduleVariance - (evmMetrics.earnedValue - evmMetrics.plannedValue)) < 0.01,
      true,
      'Schedule Variance must equal EV - PV'
    );
    
    this.addTest(
      'Cost Variance Calculation',
      Math.abs(evmMetrics.costVariance - (evmMetrics.earnedValue - evmMetrics.actualCost)) < 0.01,
      true,
      'Cost Variance must equal EV - AC'
    );
    
    // Test performance indices
    if (evmMetrics.plannedValue > 0) {
      const expectedSPI = evmMetrics.earnedValue / evmMetrics.plannedValue;
      this.addTest(
        'Schedule Performance Index',
        Math.abs(evmMetrics.schedulePerformanceIndex - expectedSPI) < 0.01,
        true,
        'SPI must equal EV / PV'
      );
    }
    
    if (evmMetrics.actualCost > 0) {
      const expectedCPI = evmMetrics.earnedValue / evmMetrics.actualCost;
      this.addTest(
        'Cost Performance Index',
        Math.abs(evmMetrics.costPerformanceIndex - expectedCPI) < 0.01,
        true,
        'CPI must equal EV / AC'
      );
    }
  }

  // Test cross-component consistency
  private async testCrossComponentConsistency(project: any, tasks: any[]): Promise<void> {
    // Test task count consistency
    const taskCount = tasks.length;
    this.addTest(
      'Task Count Consistency',
      taskCount > 0,
      true,
      'Project must have at least one task'
    );
    
    // Test project timeline consistency
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    
    tasks.forEach((task, index) => {
      const taskStart = new Date(task.startDate);
      const taskEnd = new Date(task.endDate);
      
      this.addTest(
        `Task ${index + 1} Timeline Consistency`,
        taskStart >= projectStart && taskEnd <= projectEnd,
        true,
        'Task dates must be within project timeline'
      );
    });
  }

  // Test performance metrics
  private async testPerformanceMetrics(tasks: any[]): Promise<void> {
    const evmMetrics = calculateEarnedValueMetrics(tasks);
    
    // Test metric ranges
    this.addTest(
      'Planned Value Range',
      evmMetrics.plannedValue >= 0,
      true,
      'Planned Value must be non-negative'
    );
    
    this.addTest(
      'Earned Value Range',
      evmMetrics.earnedValue >= 0,
      true,
      'Earned Value must be non-negative'
    );
    
    this.addTest(
      'Actual Cost Range',
      evmMetrics.actualCost >= 0,
      true,
      'Actual Cost must be non-negative'
    );
    
    // Test SPI/CPI fallback values
    this.addTest(
      'SPI Fallback Logic',
      evmMetrics.schedulePerformanceIndex >= 0,
      true,
      'SPI must be non-negative (fallback to 1.0 when PV = 0)'
    );
    
    this.addTest(
      'CPI Fallback Logic',
      evmMetrics.costPerformanceIndex >= 0,
      true,
      'CPI must be non-negative (fallback to 1.0 when AC = 0)'
    );
  }

  // Add test result
  private addTest(testName: string, actual: boolean, expected: boolean, message: string): void {
    this.testResults.push({
      test: testName,
      passed: actual === expected,
      expected,
      actual,
      message,
      timestamp: new Date()
    });
  }

  // Generate comprehensive test report
  private generateTestReport(): DataIntegrityTestReport {
    const totalTests = this.testResults.length;
    const passedTests = this.testResults.filter(r => r.passed).length;
    const failedTests = this.testResults.filter(r => !r.passed);
    
    return {
      totalTests,
      passedTests,
      failedTests: failedTests.length,
      successRate: totalTests > 0 ? (passedTests / totalTests) * 100 : 0,
      testResults: this.testResults,
      failedTestDetails: failedTests,
      timestamp: new Date(),
      status: passedTests === totalTests ? 'PASSED' : 'FAILED'
    };
  }
}

// Test report interface
export interface DataIntegrityTestReport {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  successRate: number;
  testResults: TestResult[];
  failedTestDetails: TestResult[];
  timestamp: Date;
  status: 'PASSED' | 'FAILED';
}

// Export singleton instance
export const dataIntegrityTester = new DataIntegrityTester();