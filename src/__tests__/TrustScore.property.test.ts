/**
 * Property-based tests for Trust Score functionality
 * **Feature: vibecycle-core**
 */

import { fc } from '../test-setup';
import { AdjacencyListGraph } from '../models/SocialGraph';
import { TrustScoreService } from '../services/TrustScoreService';
import { UserProfile } from '../models/UserProfile';

describe('Trust Score Property Tests', () => {

  /**
   * **Feature: vibecycle-core, Property 20: Trust score centrality calculation**
   * **Validates: Requirements 6.1**
   * 
   * For any user in the social graph, their trust score should be calculated using 
   * degree and betweenness centrality metrics
   */
  test('Property 20: Trust score centrality calculation', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0), { minLength: 3, maxLength: 10 }),
        fc.array(fc.tuple(fc.nat(), fc.nat()), { minLength: 1, maxLength: 20 }),
        (userIds, friendshipPairs) => {
          // Ensure we have unique user IDs
          const uniqueUserIds = [...new Set(userIds)];
          fc.pre(uniqueUserIds.length >= 3);
          
          const graph = new AdjacencyListGraph();
          const trustScoreService = new TrustScoreService(graph);
          
          // Add all users to the graph
          uniqueUserIds.forEach(userId => graph.addUser(userId));
          
          // Add friendships based on the generated pairs
          const validPairs: [string, string][] = [];
          for (const [i, j] of friendshipPairs) {
            const idx1 = i % uniqueUserIds.length;
            const idx2 = j % uniqueUserIds.length;
            if (idx1 !== idx2 && uniqueUserIds[idx1] && uniqueUserIds[idx2]) {
              const user1 = uniqueUserIds[idx1];
              const user2 = uniqueUserIds[idx2];
              // Avoid duplicate friendships
              const pairKey = [user1, user2].sort().join('-');
              if (!validPairs.some(([u1, u2]) => [u1, u2].sort().join('-') === pairKey)) {
                validPairs.push([user1, user2]);
                graph.addFriendship(user1, user2);
              }
            }
          }
          
          // Test trust score calculation for each user
          for (const userId of uniqueUserIds) {
            const trustScore = trustScoreService.calculateUserTrustScore(userId);
            
            // Trust score should be a valid number between 0 and 1
            expect(typeof trustScore).toBe('number');
            expect(trustScore).toBeGreaterThanOrEqual(0);
            expect(trustScore).toBeLessThanOrEqual(1);
            expect(Number.isFinite(trustScore)).toBe(true);
            
            const neighbors = graph.getNeighbors(userId);
            
            if (neighbors.length === 0) {
              // User with no connections should have 0 trust score from centrality
              expect(trustScore).toBe(0);
            } else {
              // User with connections should have positive trust score
              expect(trustScore).toBeGreaterThan(0);
              
              // Trust score should correlate with degree centrality
              // Users with more connections should generally have higher trust scores
              const degree = neighbors.length;
              const maxPossibleDegree = uniqueUserIds.length - 1;
              
              if (maxPossibleDegree > 0) {
                const degreeCentrality = degree / maxPossibleDegree;
                const expectedMinScore = degreeCentrality * 0.6; // 60% weight for degree centrality
                // Trust score should be at least the degree centrality component (allowing some tolerance)
                expect(trustScore).toBeGreaterThanOrEqual(expectedMinScore * 0.9);
                // Trust score should not exceed 1.0 (maximum possible)
                expect(trustScore).toBeLessThanOrEqual(1.0);
              }
            }
            
            // Test that trust score is deterministic
            const trustScore2 = trustScoreService.calculateUserTrustScore(userId);
            expect(trustScore2).toBe(trustScore);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 21: Trust score display completeness**
   * **Validates: Requirements 6.2**
   * 
   * For any user trust score, the display should include both the numerical rating 
   * and explanation of contributing factors
   */
  test('Property 21: Trust score display completeness', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0), { minLength: 2, maxLength: 8 }),
        fc.array(fc.tuple(fc.nat(), fc.nat()), { minLength: 0, maxLength: 15 }),
        fc.option(fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }),
          name: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          age: fc.integer({ min: 18, max: 100 }),
          location: fc.record({
            latitude: fc.double({ min: -90, max: 90 }),
            longitude: fc.double({ min: -180, max: 180 })
          }),
          interests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { minLength: 0, maxLength: 10 }),
          preferences: fc.record({
            ageRange: fc.tuple(
              fc.integer({ min: 18, max: 99 }),
              fc.integer({ min: 19, max: 100 })
            ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
            maxDistance: fc.double({ min: 0, max: 10000 }),
            maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
            requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 5 }),
            dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 5 })
          }),
          createdAt: fc.date(),
          updatedAt: fc.date()
        }), { nil: undefined }),
        (userIds, friendshipPairs, userProfile) => {
          // Ensure we have unique user IDs
          const uniqueUserIds = [...new Set(userIds)];
          fc.pre(uniqueUserIds.length >= 2);
          
          const graph = new AdjacencyListGraph();
          const trustScoreService = new TrustScoreService(graph);
          
          // Add users to the graph
          uniqueUserIds.forEach(userId => graph.addUser(userId));
          
          // Add some friendships
          for (const [i, j] of friendshipPairs) {
            const idx1 = i % uniqueUserIds.length;
            const idx2 = j % uniqueUserIds.length;
            if (idx1 !== idx2 && uniqueUserIds[idx1] && uniqueUserIds[idx2]) {
              graph.addFriendship(uniqueUserIds[idx1], uniqueUserIds[idx2]);
            }
          }
          
          const testUserId = uniqueUserIds[0];
          if (!testUserId) return true;
          
          // Get trust score display information
          const displayInfo = trustScoreService.getTrustScoreDisplay(testUserId, userProfile);
          
          // Verify display completeness
          expect(displayInfo).toBeDefined();
          expect(typeof displayInfo.score).toBe('number');
          expect(displayInfo.score).toBeGreaterThanOrEqual(0);
          expect(displayInfo.score).toBeLessThanOrEqual(100);
          
          // Verify factors object exists
          expect(displayInfo.factors).toBeDefined();
          expect(typeof displayInfo.factors).toBe('object');
          
          // Verify explanation exists and is meaningful
          expect(displayInfo.explanation).toBeDefined();
          expect(typeof displayInfo.explanation).toBe('string');
          expect(displayInfo.explanation.length).toBeGreaterThan(10); // Should be a meaningful explanation
          
          const neighbors = graph.getNeighbors(testUserId);
          
          if (neighbors.length === 0) {
            // User with no connections
            if (userProfile) {
              // Should have profile completeness factor
              expect(displayInfo.factors.profileCompleteness).toBeDefined();
              expect(typeof displayInfo.factors.profileCompleteness).toBe('number');
              expect(displayInfo.factors.profileCompleteness).toBeGreaterThanOrEqual(0);
              expect(displayInfo.factors.profileCompleteness).toBeLessThanOrEqual(1);
              
              // Explanation should mention profile completeness
              expect(displayInfo.explanation.toLowerCase()).toContain('profile');
              expect(displayInfo.explanation.toLowerCase()).toContain('completeness');
            }
            
            // Should mention no connections
            expect(displayInfo.explanation.toLowerCase()).toContain('no');
            expect(displayInfo.explanation.toLowerCase()).toContain('connection');
          } else {
            // User with connections
            expect(displayInfo.factors.connectionCount).toBeDefined();
            expect(displayInfo.factors.connectionCount).toBe(neighbors.length);
            
            // Should have centrality factors
            expect(displayInfo.factors.degreeCentrality).toBeDefined();
            expect(displayInfo.factors.betweennessCentrality).toBeDefined();
            
            // Explanation should mention social network
            expect(displayInfo.explanation.toLowerCase()).toContain('social');
            expect(displayInfo.explanation.toLowerCase()).toContain('network');
            expect(displayInfo.explanation.toLowerCase()).toContain('connection');
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 22: Baseline trust score for disconnected users**
   * **Validates: Requirements 6.4**
   * 
   * For any user with no mutual connections, the trust score should be calculated 
   * based on profile completeness metrics
   */
  test('Property 22: Baseline trust score for disconnected users', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }),
          name: fc.string({ minLength: 0, maxLength: 100 }), // Can be empty to test incomplete profiles
          age: fc.integer({ min: 0, max: 150 }), // Can be invalid to test incomplete profiles
          location: fc.record({
            latitude: fc.double({ min: -180, max: 180 }), // Can be invalid to test incomplete profiles
            longitude: fc.double({ min: -360, max: 360 }) // Can be invalid to test incomplete profiles
          }),
          interests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { minLength: 0, maxLength: 10 }),
          preferences: fc.record({
            ageRange: fc.tuple(
              fc.integer({ min: 18, max: 99 }),
              fc.integer({ min: 19, max: 100 })
            ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
            maxDistance: fc.double({ min: 0, max: 10000 }),
            maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
            requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 5 }),
            dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 5 })
          }),
          createdAt: fc.date(),
          updatedAt: fc.date()
        }),
        (userId, userProfile) => {
          const graph = new AdjacencyListGraph();
          const trustScoreService = new TrustScoreService(graph);
          
          // Test 1: User not in graph at all
          const trustScoreNotInGraph = trustScoreService.calculateUserTrustScore(userId, userProfile);
          
          // Trust score should always be a valid number
          expect(typeof trustScoreNotInGraph).toBe('number');
          expect(Number.isFinite(trustScoreNotInGraph)).toBe(true);
          expect(trustScoreNotInGraph).toBeGreaterThanOrEqual(0);
          
          // Test 2: User in graph but no connections
          graph.addUser(userId);
          const trustScoreNoConnections = trustScoreService.calculateUserTrustScore(userId, userProfile);
          
          // Should be same as not in graph case when profile is provided
          expect(trustScoreNoConnections).toBe(trustScoreNotInGraph);
          expect(trustScoreNoConnections).toBeGreaterThanOrEqual(0);
          
          // Test 3: Profile completeness correlation
          const profileCompleteness = trustScoreService.calculateProfileCompleteness(userProfile);
          expect(profileCompleteness).toBeGreaterThanOrEqual(0);
          expect(profileCompleteness).toBeLessThanOrEqual(1);
          
          // Baseline trust score should correlate with profile completeness
          const baselineScore = graph.calculateBaselineTrustScore(profileCompleteness);
          expect(baselineScore).toBeGreaterThanOrEqual(10);
          expect(baselineScore).toBeLessThanOrEqual(40);
          
          // Higher completeness should yield higher baseline score
          const higherCompleteness = Math.min(1, profileCompleteness + 0.1);
          const higherBaselineScore = graph.calculateBaselineTrustScore(higherCompleteness);
          expect(higherBaselineScore).toBeGreaterThanOrEqual(baselineScore);
          
          // Test 4: Verify baseline is used for disconnected users
          // Trust score should be based on profile completeness for disconnected users
          if (profileCompleteness > 0) {
            expect(trustScoreNoConnections).toBeCloseTo(baselineScore, 2);
            expect(trustScoreNoConnections).toBeGreaterThan(0);
          } else {
            // Empty profile should result in minimum baseline score
            expect(trustScoreNoConnections).toBe(10); // Minimum baseline
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

});