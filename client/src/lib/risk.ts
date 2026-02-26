// Unified risk assessment utilities for consistent thresholds and labels across the app
//
// METHODOLOGY POLICY — Risk Band Thresholds
//
// The cutoffs below are heuristic project-health bands, not values prescribed
// by PMI PMBOK or AACE International.  No standard mandates specific numeric
// boundaries; these were chosen to reflect common industry practice:
//
//   Band       Min-Index Gate   Combined-Avg Gate   Rationale
//   ────────   ──────────────   ─────────────────   ─────────────────────────────
//   CRITICAL   min(SPI,CPI) < 0.80                  Either index severely degraded
//   HIGH       min(SPI,CPI) < 0.90                  One index weak enough to mask
//   MEDIUM                      (SPI+CPI)/2 < 0.95  Average slightly below target
//   LOW                         otherwise            Both indices near or above 1.0
//
// The min-index gate ensures a single critically weak index cannot be hidden by
// a strong counterpart (e.g. SPI 0.75 / CPI 1.10 → avg 0.925, but min = 0.75
// → CRITICAL, not MEDIUM).
//
// These thresholds are tunable policy.  If your organization or contract
// requires different bands, adjust the constants in getRiskBandFromCombinedIndex
// and update this table to match.

export type RiskBand = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RiskAssessment {
  level: RiskBand;
  indicators: string[];
  color: string; // tailwind text color class
  bgColor: string; // tailwind bg color class
  description: string;
}

function minIndex(spi: number, cpi: number) {
  const safeSPI = Number.isFinite(spi) ? spi : 1;
  const safeCPI = Number.isFinite(cpi) ? cpi : 1;
  return Math.min(safeSPI, safeCPI);
}

export function getRiskBandFromCombinedIndex(spi: number, cpi: number): RiskBand {
  const safeSPI = Number.isFinite(spi) ? spi : 1;
  const safeCPI = Number.isFinite(cpi) ? cpi : 1;
  const combined = (safeSPI + safeCPI) / 2;
  const minVal = minIndex(spi, cpi);
  // If either is critical, treat as critical
  if (minVal < 0.80) return 'CRITICAL';
  // If one side is weak (min drives), elevate to HIGH even if average is higher
  if (minVal < 0.90) return 'HIGH';
  if (combined < 0.95) return 'MEDIUM';
  return 'LOW';
}

export function getUnifiedRiskLevel(spi: number, cpi: number): RiskAssessment {
  const safeSPI = Number.isFinite(spi) ? spi : 1;
  const safeCPI = Number.isFinite(cpi) ? cpi : 1;
  const level = getRiskBandFromCombinedIndex(spi, cpi);
  const indicators: string[] = [];
  if (safeSPI < 0.90) indicators.push('Schedule delay');
  if (safeCPI < 0.90) indicators.push('Cost overrun');
  if (safeSPI < 0.80 || safeCPI < 0.80) indicators.push('Critical variance on index');

  switch (level) {
    case 'CRITICAL':
      return {
        level,
        indicators: indicators.length ? indicators : ['Performance below critical threshold'],
        color: 'text-red-600',
        bgColor: 'bg-red-100',
        description: 'Immediate intervention required based on current SPI/CPI bands',
      };
    case 'HIGH':
      return {
        level,
        indicators: indicators.length ? indicators : ['Performance below target'],
        color: 'text-orange-600',
        bgColor: 'bg-orange-100',
        description: 'Attention required, implement corrective measures',
      };
    case 'MEDIUM':
      return {
        level,
        indicators: indicators.length ? indicators : ['Minor variances detected'],
        color: 'text-yellow-600',
        bgColor: 'bg-yellow-100',
        description: 'Monitor closely, minor adjustments may be needed',
      };
    case 'LOW':
    default:
      return {
        level: 'LOW',
        indicators: indicators.length ? indicators : ['On track'],
        color: 'text-green-600',
        bgColor: 'bg-green-100',
        description: 'Maintain current practices',
      };
  }
}

