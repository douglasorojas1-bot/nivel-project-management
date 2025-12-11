// Data Integrity Analysis Script
// Let's manually verify the EVM calculations and identify discrepancies

const tasks = [
  {
    name: "Permits & Planning",
    estimatedCost: 15000,
    actualCost: 15000,
    progressPercent: 100,
    startDate: new Date('2025-01-15'),
    endDate: new Date('2025-02-15')
  },
  {
    name: "Demolition", 
    estimatedCost: 45000,
    actualCost: 42000,
    progressPercent: 85,
    startDate: new Date('2025-02-16'),
    endDate: new Date('2025-03-15')
  },
  {
    name: "Structural Work",
    estimatedCost: 125000,
    actualCost: 95000,
    progressPercent: 35,
    startDate: new Date('2025-03-16'),
    endDate: new Date('2025-05-15')
  },
  {
    name: "MEP Installation",
    estimatedCost: 85000,
    actualCost: 25000,
    progressPercent: 20,
    startDate: new Date('2025-05-16'),
    endDate: new Date('2025-07-15')
  },
  {
    name: "Interior Finishes",
    estimatedCost: 95000,
    actualCost: 0,
    progressPercent: 0,
    startDate: new Date('2025-07-16'),
    endDate: new Date('2025-08-30')
  }
];

console.log("=== EARNED VALUE ANALYSIS ===");

// Calculate EV (Earned Value)
let totalEV = 0;
let totalAC = 0;
let totalEstimated = 0;

tasks.forEach(task => {
  const ev = task.estimatedCost * (task.progressPercent / 100);
  totalEV += ev;
  totalAC += task.actualCost;
  totalEstimated += task.estimatedCost;
  
  console.log(`${task.name}:`);
  console.log(`  Estimated: $${task.estimatedCost.toLocaleString()}`);
  console.log(`  Actual: $${task.actualCost.toLocaleString()}`);
  console.log(`  Progress: ${task.progressPercent}%`);
  console.log(`  EV: $${task.estimatedCost.toLocaleString()} × ${task.progressPercent}% = $${ev.toLocaleString()}`);
  
  // Check for potential red flags
  if (task.actualCost > task.estimatedCost) {
    console.log(`  ⚠️  OVERRUN: Actual cost exceeds estimate by $${(task.actualCost - task.estimatedCost).toLocaleString()}`);
  }
  
  if (task.progressPercent > 0) {
    const costPerPercent = task.actualCost / task.progressPercent;
    const projectedFinal = costPerPercent * 100;
    if (projectedFinal > task.estimatedCost) {
      console.log(`  ⚠️  PROJECTED OVERRUN: $${projectedFinal.toLocaleString()} (${((projectedFinal/task.estimatedCost - 1) * 100).toFixed(1)}% over)`);
    }
  }
  
  console.log("");
});

console.log(`TOTALS:`);
console.log(`Total Estimated Cost: $${totalEstimated.toLocaleString()}`);
console.log(`Total Earned Value: $${totalEV.toLocaleString()}`);
console.log(`Total Actual Cost: $${totalAC.toLocaleString()}`);

// Calculate overall completion
const overallCompletion = (totalEV / totalEstimated) * 100;
console.log(`Overall Completion: ${overallCompletion.toFixed(1)}%`);

// Budget Analysis - Remove hardcoded value
const projectBudget = tasks.reduce((sum, task) => sum + task.estimatedCost, 0);
const budgetUtilization = (totalAC / projectBudget) * 100;
console.log(`Budget Utilization: ${budgetUtilization.toFixed(1)}%`);

// Check user's claim about $122K EV
console.log("\n=== USER CLAIM ANALYSIS ===");
console.log(`User claims EV should be ~$122K`);
console.log(`Actual EV calculation: $${totalEV.toLocaleString()}`);
console.log(`Difference: $${(122000 - totalEV).toLocaleString()}`);

// MEP Installation Analysis
console.log("\n=== MEP INSTALLATION ANALYSIS ===");
const mepTask = tasks.find(t => t.name === "MEP Installation");
console.log(`MEP: 20% complete, $25K spent on $85K budget`);
console.log(`Expected spend at 20%: $${(mepTask.estimatedCost * 0.20).toLocaleString()}`);
console.log(`Actual spend: $${mepTask.actualCost.toLocaleString()}`);
console.log(`Spending efficiency: ${((mepTask.actualCost / (mepTask.estimatedCost * 0.20)) * 100).toFixed(1)}%`);

// Check for front-loading
if (mepTask.actualCost > mepTask.estimatedCost * 0.20) {
  console.log("⚠️  FRONT-LOADING: Spending ahead of progress");
} else {
  console.log("✅ NORMAL: Spending aligned with progress");
}