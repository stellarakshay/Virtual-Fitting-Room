// Core domain types for StyleFit

export interface UserMeasurements {
  chest: number; // in cm
  waist: number;
  hips: number;
  shoulders: number;
  inseam: number;
  neckSize: number;
  height: number; // in cm
  weight: number; // in kg
  unit: 'metric' | 'imperial';
}

export interface UserProfile {
  id: string;
  name: string;
  age?: number;
  gender?: 'male' | 'female' | 'non-binary' | 'prefer-not-to-say';
  measurements: UserMeasurements;
  photos?: {
    front?: string;
    side?: string;
    back?: string;
  };
  notes?: string;
  isComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GarmentMeasurements {
  chest?: number;
  length?: number;
  shoulder?: number;
  waist?: number;
  inseam?: number;
  sleeve?: number;
}

export interface GarmentInfo {
  url: string;
  name: string;
  brand?: string;
  price?: string;
  category: 'shirt' | 'pants' | 'dress' | 'jacket' | 'other';
  images: string[];
  description?: string;
  material?: string;
  fabricStretch: 'none' | 'some' | 'high';
  fit: 'slim' | 'tailored' | 'relaxed' | 'oversized';
  sizeChart: Record<string, GarmentMeasurements>;
  scrapedAt: string;
}

export interface FitMeasurement {
  area: string;
  userMeasurement: number;
  garmentMeasurement: number;
  ease: number; // difference in cm
  score: number; // 0-100
  confidence: 'low' | 'medium' | 'high';
  fit: 'too-tight' | 'slim' | 'tailored' | 'relaxed' | 'oversized';
  recommendation?: string;
}

export interface FitAnalysis {
  overallScore: number;
  overallConfidence: 'low' | 'medium' | 'high';
  overallFit: 'too-tight' | 'slim' | 'tailored' | 'relaxed' | 'oversized';
  measurements: FitMeasurement[];
  recommendations: string[];
  selectedSize: string;
  analyzedAt: string;
}

export interface PhotoCaptureGuide {
  position: 'front' | 'side' | 'back';
  instructions: string[];
  silhouette: string; // SVG or image path
  requirements: {
    lighting: string;
    distance: string;
    pose: string;
    clothing: string;
  };
}

export interface VirtualTryOnResult {
  originalImageUrl: string;
  generatedImageUrl: string;
  confidence: 'low' | 'medium' | 'high';
  adjustments?: {
    position: { x: number; y: number };
    scale: number;
    rotation: number;
  };
  generatedAt: string;
}

export type MeasurementUnit = 'cm' | 'inches';

export interface ValidationError {
  field: string;
  message: string;
}

export interface FeatureFlags {
  guidedPhotoCapture: boolean;
  onDeviceStorage: boolean;
  advancedFitEngine: boolean;
  virtualTryOn: boolean;
  pantsFitting: boolean;
  dressesFitting: boolean;
}