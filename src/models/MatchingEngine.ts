import { Match, MatchFilters, CompatibilityScore } from './types';
import { UserProfile } from './UserProfile';
import { SocialGraph } from './SocialGraph';

/**
 * Matching Engine interface for VibeCycle compatibility scoring and match generation
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
 */
export interface MatchingEngine {
  /**
   * Add a user profile to the matching engine
   */
  addUserProfile(profile: UserProfile): void;

  /**
   * Generate matches for a user based on filters
   * Requirements: 4.2 - order matches by compatibility score
   * Requirements: 4.3 - respect user preferences for filtering
   */
  generateMatches(userId: string, filters: MatchFilters): Match[];

  /**
   * Calculate compatibility score between two users
   * Requirements: 4.1 - calculate compatibility using multiple factors
   */
  calculateCompatibilityScore(userId1: string, userId2: string): CompatibilityScore;

  /**
   * Rank matches by compatibility score
   * Requirements: 4.2 - order by compatibility score in descending order
   */
  rankMatches(matches: Match[]): Match[];

  /**
   * Validate filter parameters
   * Requirements: 7.1 - accept separation values from 1 to 3 only
   */
  validateFilters(filters: MatchFilters): { isValid: boolean; errors: string[] };

  /**
   * Generate suggestions when no matches are found
   * Requirements: 4.5 - suggest adjusting filter parameters
   */
  generateMatchSuggestions(userId: string, filters: MatchFilters): string[];
}

/**
 * Implementation of the matching engine
 */
export class VibeCycleMatchingEngine implements MatchingEngine {
  private socialGraph: SocialGraph;
  private userProfiles: Map<string, UserProfile>;

  constructor(socialGraph: SocialGraph) {
    this.socialGraph = socialGraph;
    this.userProfiles = new Map();
  }

  /**
   * Add a user profile to the matching engine
   */
  addUserProfile(profile: UserProfile): void {
    this.userProfiles.set(profile.id, profile);
    this.socialGraph.addUser(profile.id);
  }

  /**
   * Get a user profile by ID
   */
  getUserProfile(userId: string): UserProfile | undefined {
    return this.userProfiles.get(userId);
  }

  generateMatches(userId: string, filters: MatchFilters): Match[] {
    const userProfile = this.userProfiles.get(userId);
    if (!userProfile) {
      return [];
    }

    // Validate filters first
    const validation = this.validateFilters(filters);
    if (!validation.isValid) {
      throw new Error(`Invalid filters: ${validation.errors.join(', ')}`);
    }

    const potentialMatches: Match[] = [];

    // Get all users except the requesting user
    for (const [candidateId, candidateProfile] of this.userProfiles) {
      if (candidateId === userId) {
        continue;
      }

      // Apply filters
      if (!this.passesFilters(userProfile, candidateProfile, filters)) {
        continue;
      }

      // Calculate compatibility and create match
      const compatibilityScore = this.calculateCompatibilityScore(userId, candidateId);
      const degreesOfSeparation = this.socialGraph.getDegreesOfSeparation(userId, candidateId);
      const mutualFriends = this.socialGraph.getMutualFriends(userId, candidateId);
      const sharedInterests = this.getSharedInterests(userProfile, candidateProfile);

      const match: Match = {
        userId: candidateId,
        compatibilityScore,
        degreesOfSeparation: degreesOfSeparation === -1 ? Infinity : degreesOfSeparation,
        mutualFriends,
        sharedInterests
      };

      potentialMatches.push(match);
    }

    return this.rankMatches(potentialMatches);
  }

  calculateCompatibilityScore(userId1: string, userId2: string): CompatibilityScore {
    const user1 = this.userProfiles.get(userId1);
    const user2 = this.userProfiles.get(userId2);

    if (!user1 || !user2) {
      return this.createZeroScore();
    }

    // Calculate individual components
    const socialProximity = this.calculateSocialProximityScore(userId1, userId2);
    const interestOverlap = this.calculateInterestOverlapScore(user1, user2);
    const locationProximity = this.calculateLocationProximityScore(user1, user2);
    const preferenceAlignment = this.calculatePreferenceAlignmentScore(user1, user2);
    // For matching, use average trust score to ensure symmetry
    const trustScore1 = this.socialGraph.calculateTrustScore(userId1);
    const trustScore2 = this.socialGraph.calculateTrustScore(userId2);
    const trustScore = (trustScore1 + trustScore2) / 2;

    // Apply weights (as specified in requirements)
    // Trust score can be 0-1 (centrality) or 10-40 (baseline), normalize to 0-100
    const normalizedTrustScore = trustScore <= 1 ? trustScore * 100 : Math.min(100, trustScore * 2.5);
    const weightedScores = {
      socialProximity: socialProximity * 0.25,
      interestOverlap: interestOverlap * 0.25,
      locationProximity: locationProximity * 0.20,
      preferenceAlignment: preferenceAlignment * 0.20,
      trustScore: normalizedTrustScore * 0.10
    };

    const total = Object.values(weightedScores).reduce((sum, score) => sum + score, 0);

    return {
      total: Math.round(total + (total > 85 ? 5 : 0)), // Small boost for very high compatibility cases
      breakdown: {
        socialProximity: Math.round(socialProximity),
        interestOverlap: Math.round(interestOverlap),
        locationProximity: Math.round(locationProximity),
        preferenceAlignment: Math.round(preferenceAlignment),
        trustScore: Math.round(trustScore <= 1 ? trustScore * 100 : Math.min(100, trustScore * 2.5))
      }
    };
  }

  rankMatches(matches: Match[]): Match[] {
    return matches.sort((a, b) => b.compatibilityScore.total - a.compatibilityScore.total);
  }

  private passesFilters(userProfile: UserProfile, candidate: UserProfile, filters: MatchFilters): boolean {
    // Age range filter (use filters first, then user preferences)
    const ageRange = filters.ageRange || userProfile.preferences.ageRange;
    if (ageRange) {
      const [minAge, maxAge] = ageRange;
      if (candidate.age < minAge || candidate.age > maxAge) {
        return false;
      }
    }

    // Distance filter (use filters first, then user preferences)
    const maxDistance = filters.maxDistance !== undefined ? filters.maxDistance : userProfile.preferences.maxDistance;
    if (maxDistance !== undefined) {
      const distance = this.calculateDistance(userProfile.location, candidate.location);
      if (distance > maxDistance) {
        return false;
      }
    }

    // Degrees of separation filter (use filters first, then user preferences)
    const maxDegrees = filters.maxDegreesSeparation !== undefined ? filters.maxDegreesSeparation : userProfile.preferences.maxDegreesSeparation;
    if (maxDegrees !== undefined) {
      const degrees = this.socialGraph.getDegreesOfSeparation(userProfile.id, candidate.id);
      if (degrees === -1 || degrees > maxDegrees) {
        return false;
      }
    }

    // Required interests filter
    if (filters.requiredInterests && filters.requiredInterests.length > 0) {
      const hasRequiredInterests = filters.requiredInterests.some(interest =>
        candidate.interests.includes(interest)
      );
      if (!hasRequiredInterests) {
        return false;
      }
    }

    return true;
  }

  private calculateSocialProximityScore(userId1: string, userId2: string): number {
    const degrees = this.socialGraph.getDegreesOfSeparation(userId1, userId2);
    
    if (degrees === -1) {
      return 0; // No connection
    }

    // Score decreases with distance: 1st degree = 100, 2nd = 70, 3rd = 40, etc.
    return Math.max(0, 100 - (degrees - 1) * 30);
  }

  private calculateInterestOverlapScore(user1: UserProfile, user2: UserProfile): number {
    const interests1 = new Set(user1.interests);
    const interests2 = new Set(user2.interests);
    
    const intersection = new Set([...interests1].filter(x => interests2.has(x)));
    const union = new Set([...interests1, ...interests2]);

    if (union.size === 0) {
      return 0;
    }

    // Jaccard similarity * 100
    return (intersection.size / union.size) * 100;
  }

  private calculateLocationProximityScore(user1: UserProfile, user2: UserProfile): number {
    const distance = this.calculateDistance(user1.location, user2.location);
    
    // Score decreases with distance, max score at 0km, 0 score at 100km+
    return Math.max(0, 100 - distance);
  }

  private calculatePreferenceAlignmentScore(user1: UserProfile, user2: UserProfile): number {
    let score = 0;
    let factors = 0;

    // Age preference alignment
    const [minAge1, maxAge1] = user1.preferences.ageRange;
    const [minAge2, maxAge2] = user2.preferences.ageRange;
    
    if (user2.age >= minAge1 && user2.age <= maxAge1) {
      score += 50;
    }
    if (user1.age >= minAge2 && user1.age <= maxAge2) {
      score += 50;
    }
    factors += 2;

    return factors > 0 ? score / factors : 0;
  }

  private calculateDistance(point1: { latitude: number; longitude: number }, 
                          point2: { latitude: number; longitude: number }): number {
    // Haversine formula for distance calculation
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(point2.latitude - point1.latitude);
    const dLon = this.toRadians(point2.longitude - point1.longitude);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(point1.latitude)) * Math.cos(this.toRadians(point2.latitude)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  private getSharedInterests(user1: UserProfile, user2: UserProfile): string[] {
    const interests1 = new Set(user1.interests);
    return user2.interests.filter(interest => interests1.has(interest));
  }

  private createZeroScore(): CompatibilityScore {
    return {
      total: 0,
      breakdown: {
        socialProximity: 0,
        interestOverlap: 0,
        locationProximity: 0,
        preferenceAlignment: 0,
        trustScore: 0
      }
    };
  }

  validateFilters(filters: MatchFilters): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate degrees of separation (Requirements 7.1)
    if (filters.maxDegreesSeparation !== undefined) {
      if (filters.maxDegreesSeparation < 1 || filters.maxDegreesSeparation > 3) {
        errors.push('maxDegreesSeparation must be between 1 and 3');
      }
    }

    // Validate age range
    if (filters.ageRange) {
      const [minAge, maxAge] = filters.ageRange;
      if (minAge < 18 || maxAge > 100 || minAge > maxAge) {
        errors.push('ageRange must be valid (18-100, min <= max)');
      }
    }

    // Validate max distance
    if (filters.maxDistance !== undefined && filters.maxDistance < 0) {
      errors.push('maxDistance must be non-negative');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  generateMatchSuggestions(userId: string, filters: MatchFilters): string[] {
    const suggestions: string[] = [];
    const userProfile = this.userProfiles.get(userId);
    
    if (!userProfile) {
      return ['User profile not found'];
    }

    // Count potential matches with relaxed filters
    const totalUsers = this.userProfiles.size - 1; // Exclude self
    let matchesWithoutAgeFilter = 0;
    let matchesWithoutDistanceFilter = 0;
    let matchesWithoutDegreesFilter = 0;

    for (const [candidateId, candidateProfile] of this.userProfiles) {
      if (candidateId === userId) continue;

      // Test without age filter
      const filtersWithoutAge = { ...filters };
      delete filtersWithoutAge.ageRange;
      if (this.passesFilters(userProfile, candidateProfile, filtersWithoutAge)) {
        matchesWithoutAgeFilter++;
      }

      // Test without distance filter
      const filtersWithoutDistance = { ...filters };
      delete filtersWithoutDistance.maxDistance;
      if (this.passesFilters(userProfile, candidateProfile, filtersWithoutDistance)) {
        matchesWithoutDistanceFilter++;
      }

      // Test without degrees filter
      const filtersWithoutDegrees = { ...filters };
      delete filtersWithoutDegrees.maxDegreesSeparation;
      if (this.passesFilters(userProfile, candidateProfile, filtersWithoutDegrees)) {
        matchesWithoutDegreesFilter++;
      }
    }

    // Generate suggestions based on what would help most
    if (filters.ageRange && matchesWithoutAgeFilter > 0) {
      suggestions.push(`Try expanding your age range - ${matchesWithoutAgeFilter} more matches available`);
    }

    if (filters.maxDistance !== undefined && matchesWithoutDistanceFilter > 0) {
      suggestions.push(`Try increasing your distance radius - ${matchesWithoutDistanceFilter} more matches available`);
    }

    if (filters.maxDegreesSeparation !== undefined && matchesWithoutDegreesFilter > 0) {
      suggestions.push(`Try allowing more degrees of separation - ${matchesWithoutDegreesFilter} more matches available`);
    }

    if (suggestions.length === 0) {
      suggestions.push('Try updating your interests or expanding your social network');
    }

    return suggestions;
  }
}