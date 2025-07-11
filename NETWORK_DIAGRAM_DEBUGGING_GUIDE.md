# Vis-Network Canvas Debugging Guide

## IMPORTANT: Testing Steps

1. Navigate to Schedule page
2. Click "View detailed schedule" button  
3. In the dialog, click "View Engineering Analysis" button
4. Click on the "Network Diagram" tab (should be the second tab)
5. Check browser console for the debug logs

## Step-by-Step Debugging Plan

### 1. Console Logging Verification

I've added comprehensive console logging to the useEffect hook. When you open the Engineering Schedule Analysis dialog and click on the Network Diagram tab, you should see these console logs:

#### A. Container Verification
```javascript
🔍 Network Diagram useEffect triggered: {
  hasContainer: true/false,  // Should be true
  tasksLength: 5,            // Should be > 0
  selectedTab: "network",    // Must be "network"
  isNetworkTab: true         // Should be true
}
```

#### B. Container Dimensions
```javascript
📐 Container dimensions: {
  width: 600,              // Should be > 0
  height: 600,             // Should be > 0
  top: 100,                // Position from top
  left: 50,                // Position from left
  offsetWidth: 600,        // Should match width
  offsetHeight: 600,       // Should match height
  computedStyle: "block"   // Must not be "none"
}
```

#### C. CPM Calculation Results
```javascript
🧮 CPM calculation result: {
  tasksCount: 5,
  hasCriticalTasks: true,
  sampleTask: {            // Check for Infinity values
    es: 0,
    ef: 30,
    ls: 0,
    lf: 30,
    float: 0,
    isCritical: true
  }
}
```

#### D. Network Creation
```javascript
✅ Network created successfully: {
  networkInstance: true,
  hasCanvas: true,         // Critical - must be true
  canvasCount: 1          // Should be at least 1
}
```

#### E. Canvas Element Check
```javascript
🎨 Canvas element found: {
  width: 600,
  height: 600,
  display: "block",        // Must not be "none"
  visibility: "visible",   // Must be "visible"
  opacity: "1",           // Must be > 0
  position: "relative",    // Check positioning
  zIndex: "auto"          // Check layering
}
```

### 2. Browser DevTools Inspection

#### A. Elements Tab
1. Open DevTools (F12)
2. Navigate to Schedule page → Click "View detailed schedule" → "View Engineering Analysis"
3. In Elements tab, search for the container div with `ref={networkContainerRef}`
4. You should see this structure:
```html
<div class="w-full h-full" style="height: 600px">
  <div class="vis-network" style="position: relative; overflow: hidden; ...">
    <canvas width="600" height="600" style="position: relative; ..."></canvas>
  </div>
</div>
```

#### B. Check for Common Issues
- **Missing Canvas**: If no `<canvas>` element exists, vis-network failed to initialize
- **Zero Dimensions**: Canvas width/height = 0 means container had no size when initialized
- **Display None**: Any parent element with `display: none` will hide the canvas
- **Overflow Hidden**: Parent with `overflow: hidden` and wrong dimensions can clip the canvas

### 3. Common Problems and Solutions

#### Problem 1: Container has zero dimensions
**Symptom**: `width: 0, height: 0` in container dimensions log
**Solution**: Ensure the container has explicit height:
```jsx
<div ref={networkContainerRef} className="w-full h-full" style={{ minHeight: '600px' }} />
```

#### Problem 2: Canvas exists but is invisible
**Symptom**: Canvas element found but not visible
**Check**:
- Parent elements for `display: none`
- Opacity values
- Z-index conflicts
- Position absolute/fixed without proper dimensions

#### Problem 3: Network destroyed immediately
**Symptom**: "Network destroyed successfully" right after creation
**Solution**: Check the cleanup condition is correct

### 4. Enhanced Cleanup Function

The current cleanup function has been improved to:
```javascript
return () => {
  console.log('🧹 Cleanup function called:', {
    hasNetwork: !!networkRef.current,
    currentTab: selectedTab
  });
  if (networkRef.current) {
    try {
      networkRef.current.destroy();
      console.log('✅ Network destroyed successfully');
    } catch (error) {
      console.error('❌ Error destroying network:', error);
    }
    networkRef.current = null;
  }
};
```

### 5. Quick Fixes to Try

1. **Force container dimensions**:
```jsx
<div 
  ref={networkContainerRef} 
  className="w-full" 
  style={{ height: '600px', minHeight: '600px' }}
/>
```

2. **Add visibility check before creation**:
```javascript
// Add this before creating network
const isVisible = networkContainerRef.current.offsetWidth > 0 && 
                  networkContainerRef.current.offsetHeight > 0;
if (!isVisible) {
  console.error('Container not visible, delaying network creation');
  return;
}
```

3. **Force redraw after tab switch**:
```javascript
// Add to the network creation section
networkRef.current?.redraw();
networkRef.current?.fit();
```

### 6. What to Report Back

Please provide:
1. All console logs that appear when you open the Network Diagram tab
2. Whether you see a `<canvas>` element in DevTools
3. The computed styles of the canvas element (if it exists)
4. Any error messages in the console
5. Screenshot of the Elements tab showing the network container structure

This information will help identify exactly where the rendering is failing.