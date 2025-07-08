import { Loader2 } from "lucide-react";

export function SkeletonLoader() {
  return (
    <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
      <div className="text-center">
        {/* Logo */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-blue-600 mb-2">ProjectRojas</h1>
          <p className="text-sm text-gray-500">Construction Project Management</p>
        </div>
        
        {/* Spinner */}
        <div className="mb-4">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
        </div>
        
        {/* Loading message */}
        <p className="text-gray-600 text-sm">Loading project data...</p>
      </div>
    </div>
  );
}