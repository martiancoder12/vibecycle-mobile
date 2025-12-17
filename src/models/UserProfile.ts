import { GeoPoint, MatchingPreferences } from './types';

/**
 * User Profile interface representing a user in the VibeCycle system
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5
 */
export interface UserProfile {
  id: string;
  name: string;
  age: number;
  location: GeoPoint;
  interests: string[];
  preferences: MatchingPreferences;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Validation functions for UserProfile data
 */
export class UserProfileValidator {
  /**
   * Validates a user profile (complete or partial)
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   */
  static validateProfile(profile: Partial<UserProfile>, isPartialUpdate: boolean = false): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Required fields validation (only for complete profiles)
    if (!isPartialUpdate) {
      if (!profile.name || profile.name.trim().length === 0) {
        errors.push('Name is required and cannot be empty');
      } else if (profile.name.length > 100) {
        errors.push('name cannot be longer than 100 characters');
      }

      if (profile.age === undefined || profile.age < 18 || profile.age > 100) {
        errors.push('Age must be between 18 and 100');
      }

      if (!profile.location) {
        errors.push('Location is required');
      }

      if (!profile.interests || !Array.isArray(profile.interests)) {
        errors.push('Interests must be provided as an array');
      }

      if (!profile.preferences) {
        errors.push('Preferences are required');
      }
    }

    // Validate fields that are present (for both complete and partial)
    if (profile.name !== undefined) {
      if (!profile.name || profile.name.trim().length === 0) {
        errors.push('Name cannot be empty');
      } else if (profile.name.length > 100) {
        errors.push('name cannot be longer than 100 characters');
      }
    }

    if (profile.age !== undefined) {
      if (profile.age < 18 || profile.age > 100) {
        errors.push('Age must be between 18 and 100');
      }
    }

    if (profile.location !== undefined) {
      const locationErrors = this.validateLocation(profile.location);
      errors.push(...locationErrors);
    }

    if (profile.interests !== undefined) {
      if (!Array.isArray(profile.interests)) {
        errors.push('Interests must be an array');
      }
    }

    if (profile.preferences !== undefined) {
      if (profile.preferences) {
        const prefErrors = this.validatePreferences(profile.preferences);
        errors.push(...prefErrors);
      } else {
        errors.push('Preferences cannot be null');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validates geographic coordinates
   * Requirements: 1.3 - accept geographic coordinates and radius parameters
   */
  static validateLocation(location: GeoPoint): string[] {
    const errors: string[] = [];

    if (typeof location.latitude !== 'number' || 
        location.latitude < -90 || 
        location.latitude > 90) {
      errors.push('Latitude must be a number between -90 and 90');
    }

    if (typeof location.longitude !== 'number' || 
        location.longitude < -180 || 
        location.longitude > 180) {
      errors.push('Longitude must be a number between -180 and 180');
    }

    return errors;
  }

  /**
   * Validates matching preferences
   * Requirements: 1.2 - validate preferences are properly formatted
   */
  static validatePreferences(preferences: MatchingPreferences): string[] {
    const errors: string[] = [];

    // Age range validation
    if (!Array.isArray(preferences.ageRange) || 
        preferences.ageRange.length !== 2 ||
        preferences.ageRange[0] < 18 || 
        preferences.ageRange[1] > 100 ||
        preferences.ageRange[0] > preferences.ageRange[1]) {
      errors.push('Age range must be [min, max] where 18 <= min <= max <= 100');
    }

    // Distance validation
    if (typeof preferences.maxDistance !== 'number' || 
        preferences.maxDistance < 0 || 
        preferences.maxDistance > 20000) {
      errors.push('Max distance must be between 0 and 20000 kilometers');
    }

    // Degrees of separation validation
    if (typeof preferences.maxDegreesSeparation !== 'number' ||
        preferences.maxDegreesSeparation < 1 ||
        preferences.maxDegreesSeparation > 3) {
      errors.push('Max degrees of separation must be between 1 and 3');
    }

    // Interests validation
    if (!Array.isArray(preferences.requiredInterests)) {
      errors.push('Required interests must be an array');
    }

    if (!Array.isArray(preferences.dealBreakers)) {
      errors.push('Deal breakers must be an array');
    }

    return errors;
  }
}