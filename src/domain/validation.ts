// Input validation utilities for StyleFit
import { ValidationError } from './types';

export class ValidationUtils {
  /**
   * Validate email format
   */
  static validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validate URL format
   */
  static validateUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate clothing URL is from supported retailers
   */
  static validateClothingUrl(url: string): ValidationError | null {
    if (!this.validateUrl(url)) {
      return {
        field: 'url',
        message: 'Please enter a valid URL'
      };
    }

    const supportedDomains = [
      'amazon.com', 'amazon.co.uk', 'amazon.ca', 'amazon.de',
      'asos.com', 'hm.com', 'zara.com', 'uniqlo.com',
      'target.com', 'walmart.com', 'nike.com', 'adidas.com',
      'gap.com', 'oldnavy.com', 'jcrew.com', 'macys.com'
    ];

    try {
      const domain = new URL(url).hostname.toLowerCase().replace('www.', '');
      const isSupported = supportedDomains.some(supportedDomain => 
        domain === supportedDomain || domain.endsWith(`.${supportedDomain}`)
      );

      if (!isSupported) {
        return {
          field: 'url',
          message: `This retailer is not yet supported. Try: ${supportedDomains.slice(0, 5).join(', ')}, and more`
        };
      }
    } catch {
      return {
        field: 'url',
        message: 'Unable to determine retailer from URL'
      };
    }

    return null;
  }

  /**
   * Validate measurement value
   */
  static validateMeasurement(value: string, field: string, unit: 'metric' | 'imperial' = 'metric'): ValidationError | null {
    const numValue = parseFloat(value);
    
    if (isNaN(numValue) || numValue <= 0) {
      return {
        field,
        message: `${field} must be a positive number`
      };
    }

    // Define reasonable ranges (in cm for metric, inches for imperial)
    const ranges = unit === 'metric' ? {
      height: { min: 120, max: 220 },
      chest: { min: 60, max: 150 },
      waist: { min: 50, max: 140 },
      hips: { min: 60, max: 150 },
      shoulders: { min: 30, max: 60 },
      inseam: { min: 60, max: 100 },
      neckSize: { min: 30, max: 50 },
      weight: { min: 30, max: 200 } // kg
    } : {
      height: { min: 48, max: 84 }, // ~4-7 feet
      chest: { min: 24, max: 60 },
      waist: { min: 20, max: 55 },
      hips: { min: 24, max: 60 },
      shoulders: { min: 12, max: 24 },
      inseam: { min: 24, max: 40 },
      neckSize: { min: 12, max: 20 },
      weight: { min: 66, max: 440 } // lbs
    };

    const range = ranges[field as keyof typeof ranges];
    if (range && (numValue < range.min || numValue > range.max)) {
      const unitLabel = unit === 'metric' ? (field === 'weight' ? 'kg' : 'cm') : (field === 'weight' ? 'lbs' : 'inches');
      return {
        field,
        message: `${field} seems unrealistic (${numValue}${unitLabel}). Expected range: ${range.min}-${range.max}${unitLabel}`
      };
    }

    return null;
  }

  /**
   * Validate age
   */
  static validateAge(age: string): ValidationError | null {
    const numAge = parseInt(age);
    
    if (isNaN(numAge) || numAge < 13 || numAge > 120) {
      return {
        field: 'age',
        message: 'Age must be between 13 and 120 years'
      };
    }

    return null;
  }

  /**
   * Validate name
   */
  static validateName(name: string): ValidationError | null {
    if (name.trim().length < 2) {
      return {
        field: 'name',
        message: 'Name must be at least 2 characters long'
      };
    }

    if (name.trim().length > 50) {
      return {
        field: 'name',
        message: 'Name must be less than 50 characters'
      };
    }

    // Check for invalid characters (allow letters, spaces, hyphens, apostrophes)
    const nameRegex = /^[a-zA-Z\s'-]+$/;
    if (!nameRegex.test(name.trim())) {
      return {
        field: 'name',
        message: 'Name can only contain letters, spaces, hyphens, and apostrophes'
      };
    }

    return null;
  }

  /**
   * Sanitize input to prevent XSS
   */
  static sanitizeText(text: string): string {
    return text
      .replace(/</g, '<')
      .replace(/>/g, '>')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  /**
   * Validate image file
   */
  static validateImageFile(file: File): ValidationError | null {
    // Check file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      return {
        field: 'image',
        message: 'Please upload a JPEG, PNG, or WebP image'
      };
    }

    // Check file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (file.size > maxSize) {
      return {
        field: 'image',
        message: 'Image must be smaller than 10MB'
      };
    }

    return null;
  }

  /**
   * Validate all form fields at once
   */
  static validateProfileForm(formData: any, unit: 'metric' | 'imperial'): ValidationError[] {
    const errors: ValidationError[] = [];

    // Validate required fields
    const requiredFields = ['name', 'height', 'chest', 'waist', 'hips'];
    
    for (const field of requiredFields) {
      if (!formData[field] || formData[field].toString().trim() === '') {
        errors.push({
          field,
          message: `${field} is required`
        });
        continue;
      }

      // Validate specific field types
      if (field === 'name') {
        const nameError = this.validateName(formData[field]);
        if (nameError) errors.push(nameError);
      } else if (field !== 'name') {
        const measurementError = this.validateMeasurement(formData[field], field, unit);
        if (measurementError) errors.push(measurementError);
      }
    }

    // Validate optional fields if present
    const optionalMeasurements = ['shoulders', 'inseam', 'neckSize', 'weight'];
    for (const field of optionalMeasurements) {
      if (formData[field] && formData[field].toString().trim() !== '') {
        const measurementError = this.validateMeasurement(formData[field], field, unit);
        if (measurementError) errors.push(measurementError);
      }
    }

    // Validate age if present
    if (formData.age && formData.age.toString().trim() !== '') {
      const ageError = this.validateAge(formData.age);
      if (ageError) errors.push(ageError);
    }

    return errors;
  }
}