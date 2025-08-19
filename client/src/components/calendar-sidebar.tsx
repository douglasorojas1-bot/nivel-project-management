import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Filter, Check, X, Calendar, Clock } from 'lucide-react';

interface CalendarSidebarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  filters: {
    showCompleted: boolean;
    showWeekends: boolean;
    showOverdue: boolean;
    showMilestones: boolean;
  };
  onFilterChange: (filterName: string, enabled: boolean) => void;
  taskCount: {
    total: number;
    completed: number;
    overdue: number;
    milestones: number;
  };
}

export const CalendarSidebar: React.FC<CalendarSidebarProps> = ({
  searchQuery,
  onSearchChange,
  filters,
  onFilterChange,
  taskCount
}) => {
  return (
    <div className="w-80 bg-gray-50 border-l border-gray-200 flex flex-col h-full">
      {/* Search Bar */}
      <div className="p-4 border-b border-gray-200 bg-white">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 bg-white"
          />
        </div>
      </div>

      {/* Filter Cards */}
      <div className="flex-1 p-4 space-y-4 overflow-y-auto">
        <Card className="bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Display Filters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <FilterToggle
              label="Show Completed Tasks"
              description={`${taskCount.completed} completed`}
              enabled={filters.showCompleted}
              onChange={(enabled) => onFilterChange('showCompleted', enabled)}
              icon={<Check className="h-3 w-3" />}
              color="green"
            />
            
            <FilterToggle
              label="Show Weekends"
              description="Include Sat & Sun"
              enabled={filters.showWeekends}
              onChange={(enabled) => onFilterChange('showWeekends', enabled)}
              icon={<Calendar className="h-3 w-3" />}
              color="blue"
            />
            
            <FilterToggle
              label="Show Overdue Tasks"
              description={`${taskCount.overdue} overdue`}
              enabled={filters.showOverdue}
              onChange={(enabled) => onFilterChange('showOverdue', enabled)}
              icon={<Clock className="h-3 w-3" />}
              color="red"
            />
            
            <FilterToggle
              label="Show Milestones"
              description={`${taskCount.milestones} milestones`}
              enabled={filters.showMilestones}
              onChange={(enabled) => onFilterChange('showMilestones', enabled)}
              icon={<Badge className="h-3 w-3" />}
              color="purple"
            />
          </CardContent>
        </Card>

        {/* Task Summary Card */}
        <Card className="bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Task Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Total Tasks:</span>
              <span className="font-medium">{taskCount.total}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Completed:</span>
              <span className="font-medium text-green-600">{taskCount.completed}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Overdue:</span>
              <span className="font-medium text-red-600">{taskCount.overdue}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Milestones:</span>
              <span className="font-medium text-purple-600">{taskCount.milestones}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

interface FilterToggleProps {
  label: string;
  description: string;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  icon: React.ReactNode;
  color: 'green' | 'blue' | 'red' | 'purple';
}

const FilterToggle: React.FC<FilterToggleProps> = ({
  label,
  description,
  enabled,
  onChange,
  icon,
  color
}) => {
  const colorClasses = {
    green: enabled ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-white',
    blue: enabled ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-white',
    red: enabled ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white',
    purple: enabled ? 'border-purple-200 bg-purple-50' : 'border-gray-200 bg-white'
  };

  return (
    <div
      className={`border rounded-lg p-3 cursor-pointer transition-colors ${colorClasses[color]}`}
      onClick={() => onChange(!enabled)}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <div className="text-sm font-medium text-gray-900">{label}</div>
            <div className="text-xs text-gray-500">{description}</div>
          </div>
        </div>
        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
          enabled 
            ? `border-${color}-500 bg-${color}-500` 
            : 'border-gray-300 bg-white'
        }`}>
          {enabled && <Check className="h-3 w-3 text-white" />}
        </div>
      </div>
    </div>
  );
};