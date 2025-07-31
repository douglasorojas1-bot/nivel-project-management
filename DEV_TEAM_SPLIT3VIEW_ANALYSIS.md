# DEV TEAM: SPLIT3VIEW MASKING ISSUE ANALYSIS

## 🎯 EXACT LOCATION
- **File**: `client/src/pages/schedule.tsx`
- **Split3View Component**: **Line 2621** (confirmed via grep)
- **Critical Fix Applied**: React shallow comparison with status-based keys

## 🔍 SPLIT-VIEW MASKING ISSUE EXPLAINED

### The Problem
When you have **multiple grid instances** in a split view:
1. **Left Panel**: GridView with `gridId="split-grid-left"`
2. **Right Panel**: GanttView with `gridId="split-gantt-right"`

**React was using identical keys** (`key={task.id}`) for both grids, causing:
- Stale prop conflicts between grid instances
- Status changes not reflecting in real-time
- Grid masking where updates to one panel don't sync to the other

### The Solution Applied
```typescript
// BEFORE (Broken)
key={task.id}

// AFTER (Fixed)
const currentStatus = calculateTaskStatus(task, new Date());
key={`${gridId}-${task.id}-${currentStatus}`}
```

## 🛠️ SPECIFIC CODE LOCATIONS TO VERIFY

### 1. GridView Component (~line 1410)
```typescript
{groupTasks.map((task: any, index: number) => {
  // CRITICAL FIX: Calculate current status for React key uniqueness
  const currentStatus = calculateTaskStatus(task, new Date());
  
  return (
    <tr 
      key={`${gridId}-${task.id}-${currentStatus}`}  // UNIQUE KEY PER GRID
```

### 2. GanttView Component (~line 150)
```typescript
{tasks.map((task, index) => {
  // CRITICAL FIX: Calculate current status for React key uniqueness  
  const currentStatus = calculateTaskStatus(task, new Date());
  
  return (
    <div key={`${gridId}-${task.id}-${currentStatus}`}  // UNIQUE KEY PER GRID
```

### 3. Split3View Internal Grids (~line 1935 & 2135)
```typescript
// Split Grid Mapping
{filteredSplitTasks.map((task) => {
  const currentStatus = calculateTaskStatus(task, new Date());
  return (
    <tr key={`split3-grid-${task.id}-${currentStatus}`}

// Split Gantt Mapping  
{filteredSplitTasks.map((task) => {
  const currentStatus = calculateTaskStatus(task, new Date());
  return (
    <div key={`split3-gantt-${task.id}-${currentStatus}`}
```

## ✅ VERIFICATION CHECKLIST

### React DevTools Check
1. Open React DevTools
2. Navigate to Schedule → Detail view tab
3. Look for task rows with keys like:
   - `split-grid-left-2-at-risk` (Left panel)
   - `split-gantt-right-2-at-risk` (Right panel)
4. Verify no duplicate keys exist

### Browser Console Check
Look for status calculation logs:
```
🔥 Demolition status → at-risk
📊 EVM ANALYSIS - Interior Finishes: {"expectedProgress":"35.5","actualProgress":0}
⚠️ VARIANCE RISK DETECTED - Interior Finishes: Setting status to 'at-risk'
```

### Visual Verification
1. Go to Schedule page
2. Click "Detail view" tab (Split3View)
3. Find **Demolition task** (85% complete, past March 15)
4. Verify it shows **RED "at-risk" status** in BOTH:
   - Left grid panel
   - Right Gantt panel

### Status Synchronization Test
1. Edit Demolition task progress in left panel
2. Verify right Gantt panel updates immediately
3. Status color should remain consistent

## 🐛 DEBUGGING COMMANDS

```bash
# Find Split3View component
grep -n "const Split3View" client/src/pages/schedule.tsx

# Check for calculateTaskStatus usage
grep -n "calculateTaskStatus" client/src/pages/schedule.tsx

# Find all task mapping keys
grep -n "key={.*task.id" client/src/pages/schedule.tsx
```

## 🎯 SUCCESS CRITERIA
- Demolition task shows red "at-risk" status consistently
- No React key warnings in console
- Real-time status updates across both grid instances
- No split-view masking issues