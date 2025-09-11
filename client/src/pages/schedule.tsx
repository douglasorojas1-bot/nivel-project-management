ate()) === 'at-risk';
                                      }).length}
                                    </div>
                                    <div className="text-black">tasks need attention</div>
                                  </div>
                                 </div>

                                 {/* Management Insights */}
                                 <div className="text-xs text-black mt-2 space-y-1 bg-amber-50 p-3 rounded">
                                   <div className="font-semibold text-amber-800">💡 Management Insights:</div>
                                   <div>🎯 Critical tasks have zero float - any delay directly impacts project completion</div>
                                   <div>📅 {criticalTasks.length} tasks determine your minimum project duration</div>
                                   <div>⚠️ Focus all management attention on critical path activities</div>
                                   <div>🔥 Any critical task delay = entire project delay</div>
                                   {criticalTasks.some(ct => {
                                     const orig = tasks.find(t => t.id === ct.id);
                                     return orig && calculateTaskStatus(orig, new Date()) === 'at-risk';
                                   }) && (
                                     <div className="text-red-600 font-semibold">🚨 URGENT: At-risk critical tasks require immediate intervention!</div>
                                   )}
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}

                       {selectedMetric === 'totalFloat' && (
                         <>
                           {(() => {
                             const cmpTasks = calculateCPM(tasks);
                             const totalFloat = cmpTasks.reduce((acc, task) => acc + task.float, 0);
                             const nonCriticalTasks = cmpTasks.filter(t => !t.isCritical);
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-blue-600">Total Float Calculation:</div>
                                 {nonCriticalTasks.slice(0, 3).map((task) => {
                                   const originalTask = tasks.find(t => t.id === task.id);
                                   return (
                                     <div key={task.id} className="pl-4 border-l-2 border-blue-600/30">
                                       <div className="font-medium">{originalTask?.name}:</div>
                                       <div className="text-foreground">
                                         Float = LS ({task.ls}) - ES ({task.es}) = {task.float} days
                                       </div>
                                     </div>
                                   );
                                 })}
                                 {nonCriticalTasks.length > 3 && (
                                   <div className="text-xs text-black">... and {nonCriticalTasks.length - 3} more non-critical tasks</div>
                                 )}
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-blue-600">
                                     Total Float = {totalFloat.toFixed(1)} days across {tasks.length} tasks
                                   </div>
                                   <div className="text-xs text-black mt-1 space-y-1">
                                     <div>📊 Average float per task: {(totalFloat / Math.max(tasks.length, 1)).toFixed(1)} days</div>
                                     <div>🔒 Critical tasks contribute 0 days to total float</div>
                                     <div>🎯 Higher float provides better schedule flexibility</div>
                                   </div>
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}

                       {selectedMetric === 'parallelActivities' && (
                         <>
                           {(() => {
                             const activeTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active');
                             const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk');
                             const totalParallel = activeTasks.length + atRiskTasks.length;
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-purple-600">Parallel Activities Calculation:</div>
                                 <div className="pl-4 border-l-2 border-purple-600/30">
                                   <div className="font-medium">Active Tasks:</div>
                                   {activeTasks.slice(0, 2).map((task) => (
                                     <div key={task.id} className="text-black pl-2">• {task.name}</div>
                                   ))}
                                   {activeTasks.length > 2 && (
                                     <div className="text-xs text-black pl-2">... and {activeTasks.length - 2} more</div>
                                   )}
                                 </div>
                                 <div className="pl-4 border-l-2 border-purple-600/30">
                                   <div className="font-medium">At-Risk Tasks:</div>
                                   {atRiskTasks.slice(0, 2).map((task) => (
                                     <div key={task.id} className="text-black pl-2">• {task.name}</div>
                                   ))}
                                   {atRiskTasks.length > 2 && (
                                     <div className="text-xs text-black pl-2">... and {atRiskTasks.length - 2} more</div>
                                   )}
                                 </div>
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-purple-600">
                                     Parallel Activities = {activeTasks.length} (Active) + {atRiskTasks.length} (At-Risk) = {totalParallel}
                                   </div>
                                   <div className="text-xs text-black mt-1 space-y-1">
                                     <div>📈 Resource utilization: {((totalParallel / Math.max(tasks.length, 1)) * 100).toFixed(1)}%</div>
                                     <div>⚡ Optimal range: 2-5 concurrent activities</div>
                                     <div>🎯 Balance parallel work with resource capacity</div>
                                   </div>
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}

                       {selectedMetric === 'riskScore' && (
                         <>
                           {(() => {
                             const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk');
                             const riskPercentage = (atRiskTasks.length / Math.max(tasks.length, 1)) * 100;
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-orange-600">Risk Score Calculation:</div>
                                 {atRiskTasks.slice(0, 3).map((task) => (
                                   <div key={task.id} className="pl-4 border-l-2 border-orange-600/30">
                                     <div className="font-medium">{task.name}:</div>
                                     <div className="text-foreground">
                                       Progress: {task.progressPercent || 0}% | Status: At-Risk
                                     </div>
                                   </div>
                                 ))}
                                 {atRiskTasks.length > 3 && (
                                   <div className="text-xs text-black">... and {atRiskTasks.length - 3} more at-risk tasks</div>
                                 )}
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-orange-600">
                                     Risk Score = ({atRiskTasks.length} ÷ {tasks.length}) × 10 = {scheduleMetrics.riskScore.toFixed(1)}/10
                                   </div>
                                   <div className="text-xs text-black mt-1 space-y-1">
                                     <div>📊 Risk percentage: {riskPercentage.toFixed(1)}%</div>
                                     <div>🎯 Target: Keep below 2.0 for healthy projects</div>
                                     <div>⚠️ Monitor at-risk tasks closely to prevent delays</div>
                                   </div>
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}
                     </div>
                   </CardContent>
                 </Card>
               </CollapsibleContent>
                            </Collapsible>
             </div>
          </DialogContent>
        </Dialog>
        
        <ProjectProgressDrawer
          task={selectedMilestone}
          isOpen={milestoneDrawerOpen}
          onClose={closeMilestoneDrawer}
        />
    </div>
  );
}
