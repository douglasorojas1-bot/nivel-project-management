
import { runOfflineTests } from './src/lib/offline-testing';
import { apiRequest } from './src/lib/queryClient';

// Test the offline functionality
console.log('Testing offline functionality...');
runOfflineTests(apiRequest);

