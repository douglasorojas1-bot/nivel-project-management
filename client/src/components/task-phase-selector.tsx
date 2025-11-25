import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, ChevronDown } from 'lucide-react';
import { Task } from '@shared/schema';

interface TaskPhaseSelectorProps {
  tasks: Task[];
  selectedPhase?: string;
  onPhaseSelect: (phase: string) => void;
  className?: string;
}

export const TaskPhaseSelector: React.FC<TaskPhaseSelectorProps> = ({
  tasks,
  selectedPhase = 'All Activities',
  onPhaseSelect,
  className = ""
}) => {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Helper function to determine task phase
  const getTaskPhase = (taskName: string) => {
    const name = taskName.toLowerCase();
    if (name.includes('permit') || name.includes('planning')) return 'Planning';
    if (name.includes('demolition')) return 'Demolition';
    if (name.includes('structural') || name.includes('foundation')) return 'Structural';
    if (name.includes('mep') || name.includes('electrical') || name.includes('plumbing')) return 'MEP';
    if (name.includes('finish') || name.includes('interior')) return 'Finishes';
    return 'General';
  };

  // Group tasks by phase
  const phases = React.useMemo(() => {
    const phaseGroups: Record<string, Task[]> = {
      'All Activities': tasks
    };

    tasks.forEach(task => {
      const phase = getTaskPhase(task.name);
      if (!phaseGroups[phase]) {
        phaseGroups[phase] = [];
      }
      phaseGroups[phase].push(task);
    });

    return Object.entries(phaseGroups).map(([name, phaseTasks]) => ({
      name,
      count: phaseTasks.length,
      tasks: phaseTasks
    }));
  }, [tasks]);

  // Filter phases based on search term
  const filteredPhases = phases.filter(phase =>
    phase.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    phase.tasks.some(task => 
      task.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const handlePhaseSelect = (phaseName: string) => {
    onPhaseSelect(phaseName);
    setOpen(false);
    setSearchTerm('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-200 ${className}`}
          style={{
            backgroundColor: 'rgba(96, 165, 250, 0.15)',
            borderColor: 'rgba(96, 165, 250, 0.3)',
            color: '#1e40af'
          }}
        >
          {selectedPhase}
          <ChevronDown className="ml-2 h-3 w-3" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80 p-0" align="start">
        {/* Search Bar */}
        <div className="p-3 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search phases or activities..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 h-9"
            />
          </div>
        </div>

        {/* Phase List */}
        <div className="max-h-64 overflow-y-auto">
          {filteredPhases.length > 0 ? (
            filteredPhases.map((phase) => (
              <button
                key={phase.name}
                onClick={() => handlePhaseSelect(phase.name)}
                className={`w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between transition-colors ${
                  selectedPhase === phase.name ? 'bg-blue-50 text-blue-700' : ''
                }`}
              >
                <span className="font-medium">{phase.name}</span>
                <Badge variant="secondary" className="text-xs">
                  {phase.count}
                </Badge>
              </button>
            ))
          ) : (
            <div className="px-3 py-6 text-center text-gray-500 text-sm">
              No phases or activities found
            </div>
          )}
        </div>

        {/* Show matching tasks if searching */}
        {searchTerm && (
          <div className="border-t p-3">
            <div className="text-xs font-medium text-gray-500 mb-2">Matching Activities:</div>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {tasks
                .filter(task => task.name.toLowerCase().includes(searchTerm.toLowerCase()))
                .slice(0, 5)
                .map(task => (
                  <div key={task.id} className="text-xs text-gray-600 truncate">
                    • {task.name}
                  </div>
                ))
              }
              {tasks.filter(task => task.name.toLowerCase().includes(searchTerm.toLowerCase())).length > 5 && (
                <div className="text-xs text-gray-500">
                  +{tasks.filter(task => task.name.toLowerCase().includes(searchTerm.toLowerCase())).length - 5} more...
                </div>
              )}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};