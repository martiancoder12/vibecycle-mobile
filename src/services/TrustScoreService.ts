import { UserProfile } from '../models/UserProfile';
import { SocialGraph } from '../models/SocialGraph';

/**
 * Trust Score Service for calculating user trust scores
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */
export class TrustScoreService {
  private socialGraph: SocialGraph;

  constructor(socialGraph: SocialGraph) {
    this.socialGraph = socialGraph;
  }

  /**
   * Calculate trust score for a user, handling both connected and disconnected users
   * Requirements: 6.1 - use graph centrality metrics including degree and betweenness centrality
   * Requirements: 6.4 - assign baseline Trust_Score based on profile completeness
   */
  calculateUserTrustScore(userId: string, userProfile?: UserProfile): number {
    if (!this.socialGraph.hasUser(userId)) {
      // User not in graph, return baseline score if profile provided
      if (userProfile) {
        const completeness = this.calculateProfileCompleteness(userProfile);
        return this.socialGraph.calculateBaselineTrustScore(completeness);
      }
      return 0;
    }

    // Check if user has any connections
    const neighbors = this.socialGraph.getNeighbors(userId);
    
    if (neighbors.length === 0) {
      // User is in graph but has no connections, use baseline score
      if (userProfile) {
        const completeness = this.calculateProfileCompleteness(userProfile);
        return this.socialGraph.calculateBaselineTrustScore(completeness);
      }
      return 0; // No trust score for users with no profile and no connections
    }

    // User has connections, use centrality-based trust score (0-1)
    return this.socialGraph.calculateTrustScore(userId);
  }

  /**
   * Calculate profile completeness score (0-1)
   * Requirements: 6.4 - baseline Trust_Score based on profile completeness
   */
  calculateProfileCompleteness(profile: UserProfile): number {
    let completenessScore = 0;
    let totalFields = 0;

    // Required fields (each worth equal weight)
    const requiredFields = [
      { field: 'name', weight: 1 },
      { field: 'age', weight: 1 },
      { field: 'location', weight: 1 },
      { field: 'interests', weight: 1 },
      { field: 'preferences', weight: 1 }
    ];

    for (const { field, weight } of requiredFields) {
      totalFields += weight;
      
      switch (field) {
        case 'name':
          if (profile.name && profile.name.trim().length > 0) {
            completenessScore += weight;
          }
          break;
        case 'age':
          if (profile.age && profile.age >= 18 && profile.age <= 100) {
            completenessScore += weight;
          }
          break;
        case 'location':
          if (profile.location && 
              typeof profile.location.latitude === 'number' && 
              typeof profile.location.longitude === 'number') {
            completenessScore += weight;
          }
          break;
        case 'interests':
          if (profile.interests && Array.isArray(profile.interests) && profile.interests.length > 0) {
            // Bonus for more interests (up to 5)
            const interestBonus = Math.min(profile.interests.length / 5, 1);
            completenessScore += weight * interestBonus;
          }
          break;
        case 'preferences':
          if (profile.preferences) {
            let prefScore = 0;
            let prefFields = 0;
            
            // Check each preference field
            if (profile.preferences.ageRange && Array.isArray(profile.preferences.ageRange)) {
              prefScore += 0.25;
            }
            prefFields += 0.25;
            
            if (typeof profile.preferences.maxDistance === 'number') {
              prefScore += 0.25;
            }
            prefFields += 0.25;
            
            if (typeof profile.preferences.maxDegreesSeparation === 'number') {
              prefScore += 0.25;
            }
            prefFields += 0.25;
            
            if (Array.isArray(profile.preferences.requiredInterests)) {
              prefScore += 0.25;
            }
            prefFields += 0.25;
            
            completenessScore += weight * (prefScore / prefFields);
          }
          break;
      }
    }

    return totalFields > 0 ? completenessScore / totalFields : 0;
  }

  /**
   * Get trust score display information
   * Requirements: 6.2 - show numerical rating and explain contributing factors
   */
  getTrustScoreDisplay(userId: string, userProfile?: UserProfile): {
    score: number;
    factors: {
      degreeCentrality?: number;
      betweennessCentrality?: number;
      profileCompleteness?: number;
      connectionCount?: number;
    };
    explanation: string;
  } {
    const score = this.calculateUserTrustScore(userId, userProfile);
    const factors: any = {};
    let explanation = '';

    if (!this.socialGraph.hasUser(userId)) {
      // User not in graph
      if (userProfile) {
        factors.profileCompleteness = this.calculateProfileCompleteness(userProfile);
        explanation = `Trust score based on profile completeness (${Math.round(factors.profileCompleteness * 100)}%). User has no social connections.`;
      } else {
        explanation = 'No trust score available - user not found in social graph and no profile provided.';
      }
    } else {
      const neighbors = this.socialGraph.getNeighbors(userId);
      factors.connectionCount = neighbors.length;

      if (neighbors.length === 0) {
        // User in graph but no connections
        if (userProfile) {
          factors.profileCompleteness = this.calculateProfileCompleteness(userProfile);
          explanation = `Trust score based on profile completeness (${Math.round(factors.profileCompleteness * 100)}%). User has no social connections yet.`;
        } else {
          explanation = 'Trust score based on baseline calculation. User has no social connections.';
        }
        factors.degreeCentrality = 0;
        factors.betweennessCentrality = 0;
      } else {
        // User has connections, calculate centrality metrics
        const degreeCentrality = (this.socialGraph as any).calculateDegreeCentrality?.(userId) || 0;
        const betweennessCentrality = (this.socialGraph as any).calculateBetweennessCentrality?.(userId) || 0;
        
        factors.degreeCentrality = Math.round(degreeCentrality * 100);
        factors.betweennessCentrality = Math.round(betweennessCentrality * 100);
        
        explanation = `Trust score based on social network position: ${factors.connectionCount} connections, ` +
                     `${factors.degreeCentrality}% degree centrality, ${factors.betweennessCentrality}% betweenness centrality.`;
      }
    }

    return {
      score,
      factors,
      explanation
    };
  }

  /**
   * Check if trust score is very low and should be flagged
   * Requirements: 6.5 - flag profile for potential review when Trust_Score is very low
   */
  shouldFlagForReview(trustScore: number): boolean {
    // Flag users with trust score below 15
    return trustScore < 15;
  }
}