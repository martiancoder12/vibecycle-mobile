import { createClient, RedisClientType } from 'redis';
import { CompatibilityScore } from '../models/types';

/**
 * Cache Service for Redis operations
 * Requirements: 8.1, 8.2, 8.3, 8.4 - performance optimization and caching
 */
export class CacheService {
  private client: RedisClientType;
  private isConnected: boolean = false;
  private performanceMetrics: Map<string, { count: number; totalTime: number }> = new Map();

  constructor(redisUrl?: string) {
    this.client = createClient({
      url: redisUrl || process.env.REDIS_URL || 'redis://localhost:6379'
    });

    this.client.on('error', (err) => {
      console.error('Redis Client Error:', err);
      this.isConnected = false;
    });

    this.client.on('connect', () => {
      console.log('Redis Client Connected');
      this.isConnected = true;
    });

    this.client.on('disconnect', () => {
      console.log('Redis Client Disconnected');
      this.isConnected = false;
    });
  }

  /**
   * Connect to Redis
   */
  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.client.connect();
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.disconnect();
    }
  }

  /**
   * Check if cache is available
   */
  isAvailable(): boolean {
    return this.isConnected;
  }

  /**
   * Cache user data with TTL
   * Requirements: 8.3 - cache frequently accessed user data
   */
  async cacheUserData(userId: string, userData: any, ttlSeconds: number = 3600): Promise<void> {
    if (!this.isAvailable()) return;

    const key = this.getUserDataKey(userId);
    try {
      await this.client.setEx(key, ttlSeconds, JSON.stringify(userData));
    } catch (error) {
      console.error('Error caching user data:', error);
    }
  }

  /**
   * Get cached user data
   */
  async getCachedUserData(userId: string): Promise<any | null> {
    if (!this.isAvailable()) return null;

    const key = this.getUserDataKey(userId);
    try {
      const data = await this.client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting cached user data:', error);
      return null;
    }
  }

  /**
   * Cache trust score with TTL
   * Requirements: 8.3 - cache computed trust scores
   */
  async cacheTrustScore(userId: string, trustScore: number, ttlSeconds: number = 1800): Promise<void> {
    if (!this.isAvailable()) return;

    const key = this.getTrustScoreKey(userId);
    try {
      await this.client.setEx(key, ttlSeconds, trustScore.toString());
    } catch (error) {
      console.error('Error caching trust score:', error);
    }
  }

  /**
   * Get cached trust score
   */
  async getCachedTrustScore(userId: string): Promise<number | null> {
    if (!this.isAvailable()) return null;

    const key = this.getTrustScoreKey(userId);
    try {
      const score = await this.client.get(key);
      return score ? parseFloat(score) : null;
    } catch (error) {
      console.error('Error getting cached trust score:', error);
      return null;
    }
  }

  /**
   * Cache compatibility score between two users
   * Requirements: 8.3 - cache computed compatibility scores
   */
  async cacheCompatibilityScore(userId1: string, userId2: string, score: CompatibilityScore, ttlSeconds: number = 1800): Promise<void> {
    if (!this.isAvailable()) return;

    const key = this.getCompatibilityScoreKey(userId1, userId2);
    try {
      await this.client.setEx(key, ttlSeconds, JSON.stringify(score));
    } catch (error) {
      console.error('Error caching compatibility score:', error);
    }
  }

  /**
   * Get cached compatibility score
   */
  async getCachedCompatibilityScore(userId1: string, userId2: string): Promise<CompatibilityScore | null> {
    if (!this.isAvailable()) return null;

    const key = this.getCompatibilityScoreKey(userId1, userId2);
    try {
      const score = await this.client.get(key);
      return score ? JSON.parse(score) : null;
    } catch (error) {
      console.error('Error getting cached compatibility score:', error);
      return null;
    }
  }

  /**
   * Cache degrees of separation between users
   */
  async cacheDegreesOfSeparation(userId1: string, userId2: string, degrees: number, ttlSeconds: number = 3600): Promise<void> {
    if (!this.isAvailable()) return;

    const key = this.getDegreesKey(userId1, userId2);
    try {
      await this.client.setEx(key, ttlSeconds, degrees.toString());
    } catch (error) {
      console.error('Error caching degrees of separation:', error);
    }
  }

  /**
   * Get cached degrees of separation
   */
  async getCachedDegreesOfSeparation(userId1: string, userId2: string): Promise<number | null> {
    if (!this.isAvailable()) return null;

    const key = this.getDegreesKey(userId1, userId2);
    try {
      const degrees = await this.client.get(key);
      return degrees ? parseInt(degrees) : null;
    } catch (error) {
      console.error('Error getting cached degrees of separation:', error);
      return null;
    }
  }

  /**
   * Cache mutual friends list
   */
  async cacheMutualFriends(userId1: string, userId2: string, mutualFriends: string[], ttlSeconds: number = 3600): Promise<void> {
    if (!this.isAvailable()) return;

    const key = this.getMutualFriendsKey(userId1, userId2);
    try {
      await this.client.setEx(key, ttlSeconds, JSON.stringify(mutualFriends));
    } catch (error) {
      console.error('Error caching mutual friends:', error);
    }
  }

  /**
   * Get cached mutual friends
   */
  async getCachedMutualFriends(userId1: string, userId2: string): Promise<string[] | null> {
    if (!this.isAvailable()) return null;

    const key = this.getMutualFriendsKey(userId1, userId2);
    try {
      const friends = await this.client.get(key);
      return friends ? JSON.parse(friends) : null;
    } catch (error) {
      console.error('Error getting cached mutual friends:', error);
      return null;
    }
  }

  /**
   * Invalidate cache entries related to a user when graph structure changes
   * Requirements: 8.3 - implement cache invalidation on graph structure changes
   */
  async invalidateUserCache(userId: string): Promise<void> {
    if (!this.isAvailable()) return;

    try {
      // Get all keys related to this user
      const patterns = [
        this.getUserDataKey(userId),
        this.getTrustScoreKey(userId),
        `${this.getKeyPrefix()}:compatibility:${userId}:*`,
        `${this.getKeyPrefix()}:compatibility:*:${userId}`,
        `${this.getKeyPrefix()}:degrees:${userId}:*`,
        `${this.getKeyPrefix()}:degrees:*:${userId}`,
        `${this.getKeyPrefix()}:mutual:${userId}:*`,
        `${this.getKeyPrefix()}:mutual:*:${userId}`
      ];

      // Delete direct keys
      await this.client.del([
        this.getUserDataKey(userId),
        this.getTrustScoreKey(userId)
      ]);

      // Delete pattern-based keys
      for (const pattern of patterns.slice(2)) {
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(keys);
        }
      }
    } catch (error) {
      console.error('Error invalidating user cache:', error);
    }
  }

  /**
   * Invalidate all graph-related caches (use when major graph changes occur)
   */
  async invalidateGraphCache(): Promise<void> {
    if (!this.isAvailable()) return;

    try {
      const patterns = [
        `${this.getKeyPrefix()}:trust:*`,
        `${this.getKeyPrefix()}:compatibility:*`,
        `${this.getKeyPrefix()}:degrees:*`,
        `${this.getKeyPrefix()}:mutual:*`
      ];

      for (const pattern of patterns) {
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(keys);
        }
      }
    } catch (error) {
      console.error('Error invalidating graph cache:', error);
    }
  }

  /**
   * Record performance metrics for BFS operations
   * Requirements: 8.4 - add performance monitoring for BFS operations
   */
  recordBFSPerformance(operation: string, executionTimeMs: number): void {
    const key = `bfs_${operation}`;
    const existing = this.performanceMetrics.get(key) || { count: 0, totalTime: 0 };
    
    existing.count++;
    existing.totalTime += executionTimeMs;
    
    this.performanceMetrics.set(key, existing);
  }

  /**
   * Get BFS performance metrics
   */
  getBFSPerformanceMetrics(): { [operation: string]: { count: number; averageTimeMs: number; totalTimeMs: number } } {
    const metrics: any = {};
    
    for (const [key, value] of this.performanceMetrics.entries()) {
      if (key.startsWith('bfs_')) {
        const operation = key.substring(4);
        metrics[operation] = {
          count: value.count,
          averageTimeMs: value.count > 0 ? value.totalTime / value.count : 0,
          totalTimeMs: value.totalTime
        };
      }
    }
    
    return metrics;
  }

  /**
   * Clear performance metrics
   */
  clearPerformanceMetrics(): void {
    this.performanceMetrics.clear();
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<any> {
    if (!this.isAvailable()) return null;

    try {
      const info = await this.client.info('memory');
      return {
        connected: this.isConnected,
        memoryInfo: info,
        performanceMetrics: this.getBFSPerformanceMetrics()
      };
    } catch (error) {
      console.error('Error getting cache stats:', error);
      return null;
    }
  }

  // Private helper methods for generating cache keys
  private getKeyPrefix(): string {
    return 'vibecycle';
  }

  private getUserDataKey(userId: string): string {
    return `${this.getKeyPrefix()}:user:${userId}`;
  }

  private getTrustScoreKey(userId: string): string {
    return `${this.getKeyPrefix()}:trust:${userId}`;
  }

  private getCompatibilityScoreKey(userId1: string, userId2: string): string {
    // Ensure consistent ordering for bidirectional relationships
    const [first, second] = [userId1, userId2].sort();
    return `${this.getKeyPrefix()}:compatibility:${first}:${second}`;
  }

  private getDegreesKey(userId1: string, userId2: string): string {
    // Ensure consistent ordering for bidirectional relationships
    const [first, second] = [userId1, userId2].sort();
    return `${this.getKeyPrefix()}:degrees:${first}:${second}`;
  }

  private getMutualFriendsKey(userId1: string, userId2: string): string {
    // Ensure consistent ordering for bidirectional relationships
    const [first, second] = [userId1, userId2].sort();
    return `${this.getKeyPrefix()}:mutual:${first}:${second}`;
  }
}