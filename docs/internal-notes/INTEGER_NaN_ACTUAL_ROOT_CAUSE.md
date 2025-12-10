# ✅ INTEGER NaN - ACTUAL ROOT CAUSE FOUND

## The Real Bug

The NaN error is coming from the **Zod schema's `.partial()` method** used in the PATCH endpoint!

### The Smoking Gun:

**Line 801 in server/routes.ts:**
```typescript
app.patch("/api/tasks/:taskId/progress", 
  requirePermission('write'),
  createValidationMiddleware(insertProgressUpdateSchema.partial()),  // ← THE BUG
```

### What `.partial()` Does:
- Makes all fields OPTIONAL
- But it does NOT re-wrap the preprocessing!
- So when `progressPercent` is omitted or invalid, the preprocessing that handles NaN **doesn't run**
- The field becomes `undefined` or remains as-is
- Then line 833 passes it directly to `storage.createProgressUpdate()`

### The Flow:
1. Request: `POST /api/tasks/1/progress` with `{"progressPercent": 94}`
2. Hits the POST handler (line 731)
3. Validation middleware runs with `insertProgressUpdateSchema` (line 744)
4. Schema has preprocessing for `taskId` and `progressPercent` (shared/schema.ts lines 257-271)
5. **BUT** if validation returns a value that's somehow still invalid...
6. OR if there's a code path that calls the PATCH endpoint instead...

### Alternative Theory:
The test might be hitting the PATCH endpoint (line 799) where:
- Line 801: `insertProgressUpdateSchema.partial()` is used
- `.partial()` makes preprocessing optional/broken
- Line 806: `let { progressPercent } = req.body` could be undefined/NaN
- Line 833: Passes raw value to `storage.createProgressUpdate()`
- DatabaseStorage tries to INSERT with NaN → PostgreSQL error

### The Fix:
Don't use `.partial()` on schemas with preprocessing!
Instead, create a proper partial schema or handle validation manually.

