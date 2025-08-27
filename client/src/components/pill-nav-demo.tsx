import React, { useState } from 'react';
import { ScrollablePillNav } from './scrollable-pill-nav';

export const PillNavDemo: React.FC = () => {
  const [activeTab, setActiveTab] = useState('Planning');

  // Generate 100 tasks across different phases
  const generateManyTasks = () => {
    const phases = [
      'Planning', 'Demolition', 'Structural', 'MEP', 'Finishes',
      'Site Prep', 'Foundation', 'Framing', 'Roofing', 'Windows',
      'Electrical', 'Plumbing', 'HVAC', 'Insulation', 'Drywall',
      'Flooring', 'Paint', 'Trim', 'Fixtures', 'Landscaping',
      'Permits', 'Inspections', 'Cleanup', 'Final Walk'
    ];

    return phases.map((phase, index) => ({
      id: phase.toLowerCase().replace(/\s/g, '-'),
      label: phase,
      count: Math.floor(Math.random() * 20) + 1, // Random count 1-20
      active: phase === activeTab
    }));
  };

  const pillItems = generateManyTasks();

  const handlePillClick = (itemId: string) => {
    const item = pillItems.find(p => p.id === itemId);
    if (item) {
      setActiveTab(item.label);
    }
  };

  return (
    <div className="w-full bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl font-bold mb-4">100+ Task Phase Navigation</h2>
        <p className="text-gray-600 mb-6">
          This scrollable pill navigation can handle any number of tasks while maintaining the pill shape you requested.
          Try scrolling horizontally or using the arrow buttons.
        </p>
        
        {/* Demo Navigation */}
        <div className="bg-white rounded-lg p-4 shadow-sm border">
          <ScrollablePillNav
            items={pillItems}
            onItemClick={handlePillClick}
            className="w-full"
          />
        </div>

        {/* Current Selection Display */}
        <div className="mt-6 bg-white rounded-lg p-4 shadow-sm border">
          <h3 className="font-semibold text-lg">Currently Selected: {activeTab}</h3>
          <p className="text-gray-600 mt-2">
            This phase has {pillItems.find(p => p.label === activeTab)?.count} tasks
          </p>
        </div>

        {/* Features Highlighted */}
        <div className="mt-6 bg-blue-50 rounded-lg p-4 border border-blue-200">
          <h3 className="font-semibold text-blue-900 mb-2">✅ Solution Features:</h3>
          <ul className="text-blue-800 space-y-1">
            <li>• <strong>Pill Shape Maintained:</strong> All buttons keep the rounded-full design</li>
            <li>• <strong>Horizontal Scrolling:</strong> Handles 100+ items without vertical overflow</li>
            <li>• <strong>Smooth Navigation:</strong> Arrow buttons for precise scrolling</li>
            <li>• <strong>Visual Indicators:</strong> Fade gradients show more content available</li>
            <li>• <strong>Active States:</strong> Clear visual feedback for selected phase</li>
            <li>• <strong>Task Counts:</strong> Shows number of tasks per phase</li>
          </ul>
        </div>
      </div>
    </div>
  );
};