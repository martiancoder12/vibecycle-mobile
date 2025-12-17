import { MatchingEngine, VibeCycleMatchingEngine } from './MatchingEngine';
import { Match, MatchFilters, CompatibilityScore } from './types';
import { UserProfile } from './UserProfile';
import { SocialGraph } from './SocialGraph';
import { CacheService } from '../services/CacheService';

/**
 * Cached Matching Engine implementation that wraps the base engine with Redis caching
 * Requirements: 8.1, 8.2, 8.3, 8.4 - performance optimization and caching
 */
export class CachedMatchingEngine implements MatchingEngine {
  private baseEngine: MatchingEngine;
  private cacheService: CacheService;

  constructor(socialGraph: SocialGraph, cacheService?: CacheService) {
    this.baseEngine = new VibeCycleMatchingEngine(socialGraph);
    this.cacheService = cacheService || new CacheService();
  }

  /**
   * Initialize the cache connection
   */
  async initialize(): Promise<void> {
    await this.cacheService.connect();
  }

  /**
   * Cleanup cache connection
   */
  async cleanup(): Promise<void> {
    await this.cacheService.disconnect();
  }

  addUserProfile(profile: UserProfile): void {
    this.baseEngine.addUserProfile(profile);
    
    // Cache the user profile data
    this.cacheUserProfile(profile);
  }

  /**
   * Get user profile with caching
   */
  async getUserProfile(userId: string): Promise<UserProfile | undefined> {
    // Try to get from cache first
    const cachedProfile = await this.cacheService.getCachedUserData(userId);
    if (cachedProfile) {
      return cachedProfile as UserProfile;
    }

    // Get from base engine
    const profile = (this.baseEngine as any).getUserProfile?.(userId);
    if (profile) {
      // Cache the profile
      await this.cacheService.cacheUserData(userId, profile);
    }

    return profile;
  }

  generateMatches(userId: string, filters: MatchFilters): Match[] {
    // For now, delegate to base engine
    // In a production system, we might cache match results based on filters
    return this.baseEngine.generateMatches(userId, filters);
  }

  calculateCompatibilityScore(userId1: string, userId2: string): CompatibilityScore {
    // For synchronous compatibility, delegate to base engine
    return this.baseEngine.calculateCompatibilityScore(userId1, userId2);
  }

  /**
   * Async version with caching for compatibility score calculation
   */
  async calculateCompatibilityScoreCached(userId1: string, userId2: string): Promise<CompatibilityScore> {
    // Try to get from cache first
    const cachedScore = await this.cacheService.getCachedCompatibilityScore(userId1, userId2);
    if (cachedScore) {
      return cachedScore;
    }

    // Measure performance for compatibility calculation
    const startTime = Date.now();
    
    // Calculate using base engine
    const score = this.baseEngine.calculateCompatibilityScore(userId1, userId2);
    
    const executionTime = Date.now() - startTime;
    this.cacheService.recordBFSPerformance('compatibility_calculation', executionTime);

    // Cache the result
    await this.cacheService.cacheCompatibilityScore(userId1, userId2, score);

    return score;
  }

  rankMatches(matches: Match[]): Match[] {
    return this.baseEngine.rankMatches(matches);
  }

  validateFilters(filters: MatchFilters): { isValid: boolean; errors: string[] } {
    return this.baseEngine.validateFilters(filters);
  }

  generateMatchSuggestions(userId: string, filters: MatchFilters): string[] {
    return this.baseEngine.generateMatchSuggestions(userId, filters);
  }

  /**
   * Cache user profile data
   * Requirements: 8.3 - cache frequently accessed user data
   */
  private async cacheUserProfile(profile: UserProfile): Promise<void> {
    try {
      await this.cacheService.cacheUserData(profile.id, profile, 3600); // 1 hour TTL
    } catch (error) {
      console.error('Error caching user profile:', error);
    }
  }

  /**
   * Invalidate cache for a user when their profile changes
   * Requirements: 8.3 - implement cache invalidation on graph structure changes
   */
  async invalidateUserCache(userId: string): Promise<void> {
    await this.cacheService.invalidateUserCache(userId);
  }

  /**
   * Batch cache user profiles for better performance
   */
  async batchCacheUserProfiles(profiles: UserProfile[]): Promise<void> {
    const cachePromises = profiles.map(profile => this.cacheUserProfile(profile));
    await Promise.all(cachePromises);
  }

  /**
   * Pre-calculate and cache compatibility scores for a user with their potential matches
   */
  async preCalculateCompatibilityScores(userId: string, potentialMatchIds: string[]): Promise<void> {
    console.log(`Pre-calculating compatibility scores for user ${userId} with ${potentialMatchIds.length} potential matches...`);
    
    const startTime = Date.now();
    const calculations = potentialMatchIds.map(matchId => 
      this.calculateCompatibilityScoreCached(userId, matchId)
    );

    await Promise.all(calculations);
    
    const totalTime = Date.now() - startTime;
    console.log(`Pre-calculation completed in ${totalTime}ms`);
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(): { [operation: string]: { count: number; averageTimeMs: number; totalTimeMs: number } } {
    return this.cacheService.getBFSPerformanceMetrics();
  }

  /**
   * Clear performance metrics
   */
  clearPerformanceMetrics(): void {
    this.cacheService.clearPerformanceMetrics();
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<any> {
    return await this.cacheService.getCacheStats();
  }
}