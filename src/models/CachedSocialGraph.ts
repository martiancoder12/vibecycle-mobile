import { SocialGraph, AdjacencyListGraph } from './SocialGraph';
import { CacheService } from '../services/CacheService';

/**
 * Cached Social Graph implementation that wraps the base graph with Redis caching
 * Requirements: 8.1, 8.2, 8.3, 8.4 - performance optimization and caching
 */
export class CachedSocialGraph implements SocialGraph {
  private baseGraph: SocialGraph;
  private cacheService: CacheService;

  constructor(baseGraph?: SocialGraph, cacheService?: CacheService) {
    this.baseGraph = baseGraph || new AdjacencyListGraph();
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

  addUser(userId: string): void {
    this.baseGraph.addUser(userId);
    // No need to invalidate cache for adding a user without connections
  }

  addFriendship(userId1: string, userId2: string): void {
    this.baseGraph.addFriendship(userId1, userId2);
    
    // Invalidate cache for both users since graph structure changed
    this.invalidateUsersCache([userId1, userId2]);
  }

  removeFriendship(userId1: string, userId2: string): void {
    this.baseGraph.removeFriendship(userId1, userId2);
    
    // Invalidate cache for both users since graph structure changed
    this.invalidateUsersCache([userId1, userId2]);
  }

  getDegreesOfSeparation(userId1: string, userId2: string): number {
    // For synchronous compatibility, delegate to base graph
    // Async caching will be handled by separate methods
    return this.baseGraph.getDegreesOfSeparation(userId1, userId2);
  }

  /**
   * Async version with caching for degrees of separation
   */
  async getDegreesOfSeparationCached(userId1: string, userId2: string): Promise<number> {
    // Try to get from cache first
    const cachedDegrees = await this.cacheService.getCachedDegreesOfSeparation(userId1, userId2);
    if (cachedDegrees !== null) {
      return cachedDegrees;
    }

    // Measure performance for BFS operation
    const startTime = Date.now();
    
    // Calculate using base graph
    const degrees = this.baseGraph.getDegreesOfSeparation(userId1, userId2);
    
    const executionTime = Date.now() - startTime;
    this.cacheService.recordBFSPerformance('degrees_of_separation', executionTime);

    // Cache the result
    await this.cacheService.cacheDegreesOfSeparation(userId1, userId2, degrees);

    return degrees;
  }

  getMutualFriends(userId1: string, userId2: string): string[] {
    // For synchronous compatibility, delegate to base graph
    return this.baseGraph.getMutualFriends(userId1, userId2);
  }

  /**
   * Async version with caching for mutual friends
   */
  async getMutualFriendsCached(userId1: string, userId2: string): Promise<string[]> {
    // Try to get from cache first
    const cachedMutualFriends = await this.cacheService.getCachedMutualFriends(userId1, userId2);
    if (cachedMutualFriends !== null) {
      return cachedMutualFriends;
    }

    // Calculate using base graph
    const mutualFriends = this.baseGraph.getMutualFriends(userId1, userId2);

    // Cache the result
    await this.cacheService.cacheMutualFriends(userId1, userId2, mutualFriends);

    return mutualFriends;
  }

  getNeighbors(userId: string): string[] {
    return this.baseGraph.getNeighbors(userId);
  }

  calculateTrustScore(userId: string): number {
    // For synchronous compatibility, delegate to base graph
    return this.baseGraph.calculateTrustScore(userId);
  }

  /**
   * Async version with caching for trust score calculation
   */
  async calculateTrustScoreCached(userId: string): Promise<number> {
    // Try to get from cache first
    const cachedTrustScore = await this.cacheService.getCachedTrustScore(userId);
    if (cachedTrustScore !== null) {
      return cachedTrustScore;
    }

    // Measure performance for trust score calculation
    const startTime = Date.now();
    
    // Calculate using base graph
    const trustScore = this.baseGraph.calculateTrustScore(userId);
    
    const executionTime = Date.now() - startTime;
    this.cacheService.recordBFSPerformance('trust_score_calculation', executionTime);

    // Cache the result with shorter TTL since trust scores change more frequently
    await this.cacheService.cacheTrustScore(userId, trustScore, 1800); // 30 minutes

    return trustScore;
  }

  calculateBaselineTrustScore(profileCompleteness: number): number {
    // Baseline trust scores don't need caching as they're computed from profile data
    return this.baseGraph.calculateBaselineTrustScore(profileCompleteness);
  }

  hasUser(userId: string): boolean {
    return this.baseGraph.hasUser(userId);
  }

  getUserCount(): number {
    return this.baseGraph.getUserCount();
  }

  /**
   * Get all users in the graph
   */
  getAllUsers(): string[] {
    if (typeof (this.baseGraph as any).getAllUsers === 'function') {
      return (this.baseGraph as any).getAllUsers();
    }
    return [];
  }

  /**
   * Clear all data from the graph and cache
   */
  async clear(): Promise<void> {
    if (typeof (this.baseGraph as any).clear === 'function') {
      (this.baseGraph as any).clear();
    }
    await this.cacheService.invalidateGraphCache();
  }

  /**
   * Invalidate cache for multiple users
   * Requirements: 8.3 - implement cache invalidation on graph structure changes
   */
  private async invalidateUsersCache(userIds: string[]): Promise<void> {
    try {
      await Promise.all(userIds.map(userId => this.cacheService.invalidateUserCache(userId)));
    } catch (error) {
      console.error('Error invalidating users cache:', error);
    }
  }

  /**
   * Get performance metrics for BFS operations
   * Requirements: 8.4 - add performance monitoring for BFS operations
   */
  getBFSPerformanceMetrics(): { [operation: string]: { count: number; averageTimeMs: number; totalTimeMs: number } } {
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

  /**
   * Warm up cache for frequently accessed data
   * This can be called during off-peak hours to pre-populate cache
   */
  async warmUpCache(userIds: string[]): Promise<void> {
    console.log(`Warming up cache for ${userIds.length} users...`);
    
    const startTime = Date.now();
    let operationsCompleted = 0;

    // Pre-calculate trust scores for all users
    for (const userId of userIds) {
      if (this.hasUser(userId)) {
        await this.calculateTrustScoreCached(userId);
        operationsCompleted++;
      }
    }

    // Pre-calculate degrees of separation for user pairs (sample)
    const sampleSize = Math.min(100, userIds.length * (userIds.length - 1) / 2);
    const pairs: Array<[string, string]> = [];
    
    for (let i = 0; i < userIds.length && pairs.length < sampleSize; i++) {
      for (let j = i + 1; j < userIds.length && pairs.length < sampleSize; j++) {
        const user1 = userIds[i];
        const user2 = userIds[j];
        if (user1 && user2) {
          pairs.push([user1, user2]);
        }
      }
    }

    for (const [userId1, userId2] of pairs) {
      await this.getDegreesOfSeparationCached(userId1, userId2);
      await this.getMutualFriendsCached(userId1, userId2);
      operationsCompleted += 2;
    }

    const totalTime = Date.now() - startTime;
    console.log(`Cache warm-up completed: ${operationsCompleted} operations in ${totalTime}ms`);
  }
}