/**
 * Validation middleware for API requests
 * Requirements: 1.2, 1.3, 1.4, 7.1
 */

import { Request, Response, NextFunction } from 'express';
import { UserProfileValidator } from '../../models/UserProfile';

/**
 * Validate user profile creation data
 * Requirements: 1.2 - validate all required fields are present and properly formatted
 * Requirements: 1.3 - accept geographic coordinates and radius parameters
 * Requirements: 1.4 - store interests as structured list
 */
export function validateUserProfile(req: Request, res: Response, next: NextFunction): void {
  const profileData = req.body;

  // Validate using the UserProfile validator
  const validation = UserProfileValidator.validateProfile(profileData);

  if (!validation.isValid) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      message: 'Invalid user profile data',
      details: validation.errors
    });
    return;
  }

  next();
}

/**
 * Validate user profile update data
 * Requirements: 1.2 - validate all required fields are present and properly formatted
 * Requirements: 1.3 - accept geographic coordinates and radius parameters
 * Requirements: 1.4 - store interests as structured list
 */
export function validateUserUpdate(req: Request, res: Response, next: NextFunction): void {
  const updateData = req.body;

  // For updates, we validate only the fields that are present
  const validation = UserProfileValidator.validateProfile(updateData, true); // true for partial validation

  if (!validation.isValid) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      message: 'Invalid user profile update data',
      details: validation.errors
    });
    return;
  }

  next();
}

/**
 * Validate match filters
 * Requirements: 7.1 - accept separation values from 1 to 3 only
 */
export function validateMatchFilters(req: Request, res: Response, next: NextFunction): void {
  const { maxDegreesSeparation, ageRange, maxDistance, requiredInterests } = req.query;

  const errors: string[] = [];

  // Validate degrees of separation
  if (maxDegreesSeparation !== undefined) {
    const degrees = parseInt(maxDegreesSeparation as string);
    if (isNaN(degrees) || degrees < 1 || degrees > 3) {
      errors.push('maxDegreesSeparation must be between 1 and 3');
    }
  }

  // Validate age range
  if (ageRange) {
    try {
      const range = JSON.parse(ageRange as string);
      if (!Array.isArray(range) || range.length !== 2) {
        errors.push('ageRange must be an array with exactly 2 elements');
      } else {
        const [minAge, maxAge] = range;
        if (typeof minAge !== 'number' || typeof maxAge !== 'number') {
          errors.push('ageRange values must be numbers');
        } else if (minAge < 18 || maxAge > 100 || minAge > maxAge) {
          errors.push('ageRange must be valid (18-100, min <= max)');
        }
      }
    } catch {
      errors.push('ageRange must be valid JSON array');
    }
  }

  // Validate max distance
  if (maxDistance !== undefined) {
    const distance = parseFloat(maxDistance as string);
    if (isNaN(distance) || distance < 0) {
      errors.push('maxDistance must be a non-negative number');
    }
  }

  // Validate required interests
  if (requiredInterests) {
    try {
      const interests = JSON.parse(requiredInterests as string);
      if (!Array.isArray(interests)) {
        errors.push('requiredInterests must be an array');
      } else if (!interests.every(interest => typeof interest === 'string')) {
        errors.push('requiredInterests must be an array of strings');
      }
    } catch {
      errors.push('requiredInterests must be valid JSON array');
    }
  }

  if (errors.length > 0) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      message: 'Invalid match filter parameters',
      details: errors
    });
    return;
  }

  next();
}

/**
 * Validate pagination parameters
 */
export function validatePagination(req: Request, res: Response, next: NextFunction): void {
  const { page, limit } = req.query;

  const errors: string[] = [];

  if (page !== undefined) {
    const pageNum = parseInt(page as string);
    if (isNaN(pageNum) || pageNum < 1) {
      errors.push('page must be a positive integer');
    }
  }

  if (limit !== undefined) {
    const limitNum = parseInt(limit as string);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      errors.push('limit must be between 1 and 100');
    }
  }

  if (errors.length > 0) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      message: 'Invalid pagination parameters',
      details: errors
    });
    return;
  }

  next();
}