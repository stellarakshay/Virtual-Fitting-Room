// Fit engine with standardized calculations and confidence levels
import { UserMeasurements, GarmentMeasurements, FitAnalysis, FitMeasurement } from './types';

export class FitEngine {
  // Ease ranges for different fit types (in cm)
  private static readonly FIT_RANGES = {
    'too-tight': { min: -Infinity, max: 0 },
    'slim': { min: 0, max: 4 },
    'tailored': { min: 4, max: 8 },
    'relaxed': { min: 8, max: 14 },
    'oversized': { min: 14, max: Infinity }
  } as const;

  // Confidence levels based on measurement reliability
  private static readonly CONFIDENCE_THRESHOLDS = {
    high: { minScore: 85, maxDeviation: 2 },
    medium: { minScore: 70, maxDeviation: 4 },
    low: { minScore: 0, maxDeviation: Infinity }
  } as const;

  /**
   * Convert measurements between units
   */
  static convertMeasurement(value: number, from: 'cm' | 'inches', to: 'cm' | 'inches'): number {
    if (from === to) return value;
    if (from === 'inches' && to === 'cm') return value * 2.54;
    if (from === 'cm' && to === 'inches') return value / 2.54;
    return value;
  }

  /**
   * Normalize measurements to cm for consistent calculations
   */
  static normalizeMeasurements(measurements: UserMeasurements): UserMeasurements {
    if (measurements.unit === 'metric') return measurements;
    
    return {
      ...measurements,
      chest: this.convertMeasurement(measurements.chest, 'inches', 'cm'),
      waist: this.convertMeasurement(measurements.waist, 'inches', 'cm'),
      hips: this.convertMeasurement(measurements.hips, 'inches', 'cm'),
      shoulders: this.convertMeasurement(measurements.shoulders, 'inches', 'cm'),
      inseam: this.convertMeasurement(measurements.inseam, 'inches', 'cm'),
      neckSize: this.convertMeasurement(measurements.neckSize, 'inches', 'cm'),
      height: this.convertMeasurement(measurements.height, 'inches', 'cm'),
      weight: measurements.weight * 0.453592, // lbs to kg
      unit: 'metric'
    };
  }

  /**
   * Calculate fit for a specific measurement area
   */
  static calculateMeasurementFit(
    userMeasurement: number,
    garmentMeasurement: number,
    area: string,
    fabricStretch: 'none' | 'some' | 'high' = 'none'
  ): FitMeasurement {
    // Adjust for fabric stretch
    const stretchAdjustment = {
      'none': 0,
      'some': 1,
      'high': 2
    }[fabricStretch];

    const adjustedGarmentMeasurement = garmentMeasurement + stretchAdjustment;
    const ease = adjustedGarmentMeasurement - userMeasurement;

    // Determine fit category
    let fit: FitMeasurement['fit'] = 'tailored';
    for (const [fitType, range] of Object.entries(this.FIT_RANGES)) {
      if (ease >= range.min && ease < range.max) {
        fit = fitType as FitMeasurement['fit'];
        break;
      }
    }

    // Calculate score (0-100)
    const idealEase = 6; // 6cm is ideal for most garments
    const deviation = Math.abs(ease - idealEase);
    const score = Math.max(0, Math.min(100, 100 - (deviation * 10)));

    // Determine confidence based on measurement type and deviation
    const measurementReliability = this.getMeasurementReliability(area);
    let confidence: 'low' | 'medium' | 'high' = 'low';
    
    for (const [level, threshold] of Object.entries(this.CONFIDENCE_THRESHOLDS)) {
      if (score >= threshold.minScore && deviation <= threshold.maxDeviation && measurementReliability >= 0.7) {
        confidence = level as 'low' | 'medium' | 'high';
        break;
      }
    }

    // Generate recommendation
    let recommendation: string | undefined;
    if (fit === 'too-tight') {
      recommendation = `${area} will be too tight. Consider sizing up.`;
    } else if (fit === 'oversized' && score < 70) {
      recommendation = `${area} may be too loose. Consider sizing down.`;
    }

    return {
      area,
      userMeasurement,
      garmentMeasurement: adjustedGarmentMeasurement,
      ease,
      score: Math.round(score),
      confidence,
      fit,
      recommendation
    };
  }

  /**
   * Get measurement reliability factor based on area
   */
  private static getMeasurementReliability(area: string): number {
    const reliabilityMap: Record<string, number> = {
      'chest': 0.9,
      'shoulder': 0.8,
      'length': 0.7,
      'waist': 0.8,
      'inseam': 0.9,
      'sleeve': 0.7
    };
    return reliabilityMap[area] || 0.6;
  }

  /**
   * Analyze complete fit for a garment
   */
  static analyzeFit(
    userMeasurements: UserMeasurements,
    garmentMeasurements: GarmentMeasurements,
    selectedSize: string,
    fabricStretch: 'none' | 'some' | 'high' = 'none'
  ): FitAnalysis {
    const normalizedUser = this.normalizeMeasurements(userMeasurements);
    const measurements: FitMeasurement[] = [];

    // Analyze each available measurement
    const measurementMap = [
      { area: 'chest', user: normalizedUser.chest, garment: garmentMeasurements.chest },
      { area: 'shoulder', user: normalizedUser.shoulders, garment: garmentMeasurements.shoulder },
      { area: 'length', user: this.estimateTorsoLength(normalizedUser.height), garment: garmentMeasurements.length },
      { area: 'waist', user: normalizedUser.waist, garment: garmentMeasurements.waist },
      { area: 'inseam', user: normalizedUser.inseam, garment: garmentMeasurements.inseam }
    ];

    for (const { area, user, garment } of measurementMap) {
      if (user && garment) {
        measurements.push(
          this.calculateMeasurementFit(user, garment, area, fabricStretch)
        );
      }
    }

    // Calculate overall metrics
    const scores = measurements.map(m => m.score);
    const overallScore = Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
    
    const confidenceCounts = measurements.reduce((acc, m) => {
      acc[m.confidence] = (acc[m.confidence] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const overallConfidence = confidenceCounts.high >= 2 ? 'high' :
                             confidenceCounts.medium >= 2 ? 'medium' : 'low';

    // Determine overall fit category
    const fitCounts = measurements.reduce((acc, m) => {
      acc[m.fit] = (acc[m.fit] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const overallFit = Object.entries(fitCounts).reduce((a, b) => 
      fitCounts[a[0]] > fitCounts[b[0]] ? a : b
    )[0] as FitAnalysis['overallFit'];

    // Generate recommendations
    const recommendations = this.generateRecommendations(measurements, overallScore, overallFit);

    return {
      overallScore,
      overallConfidence,
      overallFit,
      measurements,
      recommendations,
      selectedSize,
      analyzedAt: new Date().toISOString()
    };
  }

  /**
   * Estimate torso length from height (rough approximation)
   */
  private static estimateTorsoLength(height: number): number {
    return height * 0.32; // Torso is roughly 32% of total height
  }

  /**
   * Generate contextual recommendations
   */
  private static generateRecommendations(
    measurements: FitMeasurement[],
    overallScore: number,
    overallFit: string
  ): string[] {
    const recommendations: string[] = [];

    // Overall fit feedback
    if (overallScore >= 85) {
      recommendations.push("Excellent fit! This size should work perfectly for you.");
    } else if (overallScore >= 70) {
      recommendations.push("Good fit overall. This size should work well for you.");
    } else {
      recommendations.push("Consider trying a different size for a better fit.");
    }

    // Specific measurement recommendations
    const problematicMeasurements = measurements.filter(m => m.score < 70);
    for (const measurement of problematicMeasurements.slice(0, 2)) {
      if (measurement.recommendation) {
        recommendations.push(measurement.recommendation);
      }
    }

    // Fit-specific advice
    if (overallFit === 'too-tight') {
      recommendations.push("Consider sizing up for better comfort and mobility.");
    } else if (overallFit === 'oversized') {
      recommendations.push("This will have a loose, relaxed fit. Size down for a more fitted look.");
    } else if (overallFit === 'tailored') {
      recommendations.push("This offers a classic tailored fit with appropriate ease for movement.");
    }

    return recommendations.slice(0, 4); // Limit to 4 recommendations
  }

  /**
   * Validate measurements for completeness and reasonableness
   */
  static validateMeasurements(measurements: Partial<UserMeasurements>): string[] {
    const errors: string[] = [];
    const required = ['chest', 'waist', 'height'];

    for (const field of required) {
      if (!measurements[field as keyof UserMeasurements] || measurements[field as keyof UserMeasurements] <= 0) {
        errors.push(`${field} is required and must be greater than 0`);
      }
    }

    // Reasonable ranges (in cm)
    const ranges = {
      chest: { min: 60, max: 150 },
      waist: { min: 50, max: 140 },
      height: { min: 120, max: 220 },
      shoulders: { min: 30, max: 60 }
    };

    for (const [field, range] of Object.entries(ranges)) {
      const value = measurements[field as keyof UserMeasurements];
      if (value && (value < range.min || value > range.max)) {
        errors.push(`${field} seems unreasonable (${value}cm). Please double-check.`);
      }
    }

    return errors;
  }
}