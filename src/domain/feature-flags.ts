// Feature flags for controlled rollout of new features
import { FeatureFlags } from './types';

export class FeatureFlagManager {
  private static flags: FeatureFlags = {
    guidedPhotoCapture: true,
    onDeviceStorage: true,
    advancedFitEngine: true,
    virtualTryOn: true,
    pantsFitting: false, // Coming soon
    dressesFitting: false // Coming soon
  };

  /**
   * Check if a feature is enabled
   */
  static isEnabled(feature: keyof FeatureFlags): boolean {
    return this.flags[feature] || false;
  }

  /**
   * Get all enabled features
   */
  static getEnabledFeatures(): Partial<FeatureFlags> {
    const enabled: Partial<FeatureFlags> = {};
    
    for (const [key, value] of Object.entries(this.flags)) {
      if (value) {
        enabled[key as keyof FeatureFlags] = true;
      }
    }
    
    return enabled;
  }

  /**
   * Enable a feature (for testing/admin)
   */
  static enable(feature: keyof FeatureFlags): void {
    this.flags[feature] = true;
    this.saveToStorage();
  }

  /**
   * Disable a feature
   */
  static disable(feature: keyof FeatureFlags): void {
    this.flags[feature] = false;
    this.saveToStorage();
  }

  /**
   * Load flags from localStorage (for user preferences)
   */
  static loadFromStorage(): void {
    try {
      const stored = localStorage.getItem('stylefit_feature_flags');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.flags = { ...this.flags, ...parsed };
      }
    } catch (error) {
      console.warn('Failed to load feature flags from storage:', error);
    }
  }

  /**
   * Save current flags to localStorage
   */
  private static saveToStorage(): void {
    try {
      localStorage.setItem('stylefit_feature_flags', JSON.stringify(this.flags));
    } catch (error) {
      console.warn('Failed to save feature flags to storage:', error);
    }
  }

  /**
   * Get upcoming features (disabled but planned)
   */
  static getUpcomingFeatures(): Array<{key: keyof FeatureFlags, name: string, description: string}> {
    return [
      {
        key: 'pantsFitting',
        name: 'Pants & Jeans Fitting',
        description: 'Virtual try-on for pants, jeans, and trousers with waist, inseam, and leg width analysis'
      },
      {
        key: 'dressesFitting',
        name: 'Dress Fitting',
        description: 'Fit analysis for dresses with bust, waist, hip, and length considerations'
      }
    ].filter(feature => !this.flags[feature.key]);
  }

  /**
   * Initialize feature flags system
   */
  static initialize(): void {
    this.loadFromStorage();
    
    // Check for URL-based feature toggles (for development)
    const params = new URLSearchParams(window.location.search);
    const featureParam = params.get('features');
    
    if (featureParam) {
      const features = featureParam.split(',');
      features.forEach(feature => {
        if (feature.startsWith('enable:')) {
          const featureName = feature.replace('enable:', '') as keyof FeatureFlags;
          if (featureName in this.flags) {
            this.enable(featureName);
          }
        } else if (feature.startsWith('disable:')) {
          const featureName = feature.replace('disable:', '') as keyof FeatureFlags;
          if (featureName in this.flags) {
            this.disable(featureName);
          }
        }
      });
    }
  }
}

// Initialize on import
if (typeof window !== 'undefined') {
  FeatureFlagManager.initialize();
}