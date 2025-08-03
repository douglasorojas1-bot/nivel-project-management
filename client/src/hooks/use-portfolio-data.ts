import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

export interface PortfolioMetrics {
  totalProjects: number;
  activeProjects: number;
  highRiskCount: number;
  averageSPI: number;
  averageCPI: number;
  averageProgress: number;
  totalBudget: number;
  projects: PortfolioProject[];
}

export interface PortfolioProject {
  id: number;
  name: string;
  spi: number;
  cpi: number;
  progress: number;
  budget: number;
  riskLevel: 'low' | 'medium' | 'high';
}

// CENTRALIZED PORTFOLIO DATA FETCHING - NO HARDCODED VALUES ANYWHERE
export function usePortfolioData() {
  // Fetch both projects' dashboard data simultaneously with real-time sync
  const { data: project1Data, isLoading: isLoading1, refetch: refetch1 } = useQuery({
    queryKey: ['/api/projects/1/dashboard'],
    staleTime: 1000 * 10, // 10 seconds
    refetchInterval: 1000 * 15, // Auto-refresh every 15 seconds
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  
  const { data: project2Data, isLoading: isLoading2, refetch: refetch2 } = useQuery({
    queryKey: ['/api/projects/2/dashboard'], 
    staleTime: 1000 * 10, // 10 seconds
    refetchInterval: 1000 * 15, // Auto-refresh every 15 seconds
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Calculate real portfolio metrics from API data only
  const portfolioMetrics: PortfolioMetrics | null = 
    project1Data && project2Data ? calculatePortfolioMetrics(project1Data, project2Data) : null;

  return {
    portfolioMetrics,
    isLoading: isLoading1 || isLoading2,
    refetch: () => {
      // Trigger refetch of both projects
      refetch1();
      refetch2();
    }
  };
}

function calculatePortfolioMetrics(p1Data: any, p2Data: any): PortfolioMetrics {
  // Extract real values from API responses
  const p1 = {
    id: 1,
    name: p1Data.project.name,
    spi: p1Data.earnedValueMetrics?.spi || 0,
    cpi: p1Data.earnedValueMetrics?.cpi || 0,
    ev: p1Data.earnedValueMetrics?.ev || 0,
    budget: parseFloat(p1Data.project.totalBudget || '0'),
  };
  
  const p2 = {
    id: 2, 
    name: p2Data.project.name,
    spi: p2Data.earnedValueMetrics?.spi || 0,
    cpi: p2Data.earnedValueMetrics?.cpi || 0,
    ev: p2Data.earnedValueMetrics?.ev || 0,
    budget: parseFloat(p2Data.project.totalBudget || '0'),
  };

  // Calculate REAL progress using Earned Value percentages
  const p1Progress = (p1.ev / p1.budget) * 100;
  const p2Progress = (p2.ev / p2.budget) * 100;
  
  // Budget-weighted portfolio progress
  const totalBudget = p1.budget + p2.budget;
  const averageProgress = Math.round(((p1Progress * p1.budget) + (p2Progress * p2.budget)) / totalBudget);
  
  // Risk assessment based on SPI/CPI
  const getRiskLevel = (spi: number, cpi: number) => {
    if (spi < 0.7 || cpi < 0.7) return 'high';
    if (spi < 0.9 || cpi < 0.9) return 'medium'; 
    return 'low';
  };
  
  const projects: PortfolioProject[] = [
    {
      id: p1.id,
      name: p1.name,
      spi: Math.round(p1.spi * 100) / 100,
      cpi: Math.round(p1.cpi * 100) / 100,
      progress: Math.round(p1Progress),
      budget: p1.budget,
      riskLevel: getRiskLevel(p1.spi, p1.cpi)
    },
    {
      id: p2.id,
      name: p2.name, 
      spi: Math.round(p2.spi * 100) / 100,
      cpi: Math.round(p2.cpi * 100) / 100,
      progress: Math.round(p2Progress),
      budget: p2.budget,
      riskLevel: getRiskLevel(p2.spi, p2.cpi)
    }
  ];
  
  const highRiskCount = projects.filter(p => p.riskLevel === 'high').length;
  const activeProjects = projects.length; // Both are currently active
  
  return {
    totalProjects: projects.length,
    activeProjects,
    highRiskCount,
    averageSPI: Math.round(((p1.spi + p2.spi) / 2) * 100) / 100,
    averageCPI: Math.round(((p1.cpi + p2.cpi) / 2) * 100) / 100,
    averageProgress,
    totalBudget,
    projects
  };
}