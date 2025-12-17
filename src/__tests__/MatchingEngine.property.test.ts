/**
 * Property-based tests for MatchingEngine
 * **Feature: vibecycle-core, Property tests for compatibility scoring and matching**
 */

import { fc } from '../test-setup';
import { AdjacencyListGraph } from '../models/SocialGraph';
import { VibeCycleMatchingEngine } from '../models/MatchingEngine';
import { UserProfile } from '../models/UserProfile';
import { MatchFilters, CompatibilityScore } from '../models/types';

describe('MatchingEngine Property Tests', () => {
  let graph: AdjacencyListGraph;
  let engine: VibeCycleMatchingEngine;

  beforeEach(() => {
    graph = new AdjacencyListGraph();
    engine = new VibeCycleMatchingEngine(graph);
  });

  // Generator for valid user profiles
  const userProfileArb = fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }),
    name: fc.string({ minLength: 1, maxLength: 50 }),
    age: fc.integer({ min: 18, max: 80 }),
    location: fc.record({
      latitude: fc.float({ min: -90, max: 90 }),
      longitude: fc.float({ min: -180, max: 180 })
    }),
    interests: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 10 }),
    preferences: fc.record({
      ageRange: fc.tuple(fc.integer({ min: 18, max: 40 }), fc.integer({ min: 41, max: 80 })),
      maxDistance: fc.integer({ min: 1, max: 1000 }),
      maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
      requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }),
      dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 })
    }),
    createdAt: fc.date(),
    updatedAt: fc.date()
  });

  // Generator for match filters
  const matchFiltersArb = fc.record({
    ageRange: fc.option(fc.tuple(fc.integer({ min: 18, max: 40 }), fc.integer({ min: 41, max: 80 })), { nil: undefined }),
    maxDistance: fc.option(fc.integer({ min: 1, max: 1000 }), { nil: undefined }),
    maxDegreesSeparation: fc.option(fc.integer({ min: 1, max: 3 }), { nil: undefined }),
    requiredInterests: fc.option(fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }), { nil: undefined })
  });

  /**
   * **Feature: vibecycle-core, Property 12: Compatibility score calculation completeness**
   * **Validates: Requirements 4.1**
   */
  test('Property 12: Compatibility score calculation completeness', () => {
    fc.assert(
      fc.property(userProfileArb, userProfileArb, (user1, user2) => {
        // Ensure different users
        if (user1.id === user2.id) {
          user2.id = user1.id + '_different';
        }

        engine.addUserProfile(user1);
        engine.addUserProfile(user2);

        const score = engine.calculateCompatibilityScore(user1.id, user2.id);

        // Score should be a valid CompatibilityScore object
        expect(score).toBeDefined();
        expect(typeof score.total).toBe('number');
        expect(score.total).toBeGreaterThanOrEqual(0);
        expect(score.total).toBeLessThanOrEqual(100);

        // Breakdown should contain all required components
        expect(score.breakdown).toBeDefined();
        expect(typeof score.breakdown.socialProximity).toBe('number');
        expect(typeof score.breakdown.interestOverlap).toBe('number');
        expect(typeof score.breakdown.locationProximity).toBe('number');
        expect(typeof score.breakdown.preferenceAlignment).toBe('number');
        expect(typeof score.breakdown.trustScore).toBe('number');

        // All breakdown scores should be in valid range
        Object.values(score.breakdown).forEach(componentScore => {
          expect(componentScore).toBeGreaterThanOrEqual(0);
          expect(componentScore).toBeLessThanOrEqual(100);
        });

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 13: Match ranking by compatibility**
   * **Validates: Requirements 4.2**
   */
  test('Property 13: Match ranking by compatibility', () => {
    fc.assert(
      fc.property(
        fc.array(userProfileArb, { minLength: 3, maxLength: 10 }),
        (users) => {
          // Ensure unique user IDs
          users.forEach((user, index) => {
            user.id = `user_${index}`;
            engine.addUserProfile(user);
          });

          const targetUserId = users[0]!.id;
          const matches = engine.generateMatches(targetUserId, {});
          const rankedMatches = engine.rankMatches(matches);

          // Matches should be sorted by compatibility score in descending order
          for (let i = 0; i < rankedMatches.length - 1; i++) {
            expect(rankedMatches[i]!.compatibilityScore.total)
              .toBeGreaterThanOrEqual(rankedMatches[i + 1]!.compatibilityScore.total);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 14: Filter criteria enforcement**
   * **Validates: Requirements 4.3**
   */
  test('Property 14: Filter criteria enforcement', () => {
    fc.assert(
      fc.property(
        fc.array(userProfileArb, { minLength: 5, maxLength: 15 }),
        matchFiltersArb,
        (users, filtersRaw) => {
          // Ensure unique user IDs
          users.forEach((user, index) => {
            user.id = `user_${index}`;
            engine.addUserProfile(user);
          });

          const targetUserId = users[0]!.id;
          const targetUser = users[0]!;
          
          // Clean up filters to remove undefined values
          const filters: MatchFilters = {};
          if (filtersRaw.ageRange !== undefined) filters.ageRange = filtersRaw.ageRange;
          if (filtersRaw.maxDistance !== undefined) filters.maxDistance = filtersRaw.maxDistance;
          if (filtersRaw.maxDegreesSeparation !== undefined) filters.maxDegreesSeparation = filtersRaw.maxDegreesSeparation;
          if (filtersRaw.requiredInterests !== undefined) filters.requiredInterests = filtersRaw.requiredInterests;
          
          try {
            const matches = engine.generateMatches(targetUserId, filters);

            // All matches should satisfy the filter criteria
            matches.forEach(match => {
              const matchedUser = engine.getUserProfile(match.userId);
              expect(matchedUser).toBeDefined();

              if (matchedUser) {
                // Age range filter
                if (filters.ageRange) {
                  const [minAge, maxAge] = filters.ageRange;
                  expect(matchedUser.age).toBeGreaterThanOrEqual(minAge);
                  expect(matchedUser.age).toBeLessThanOrEqual(maxAge);
                }

                // Distance filter
                if (filters.maxDistance !== undefined) {
                  const distance = calculateDistance(targetUser.location, matchedUser.location);
                  expect(distance).toBeLessThanOrEqual(filters.maxDistance);
                }

                // Degrees of separation filter
                if (filters.maxDegreesSeparation !== undefined) {
                  expect(match.degreesOfSeparation).toBeLessThanOrEqual(filters.maxDegreesSeparation);
                }

                // Required interests filter
                if (filters.requiredInterests && filters.requiredInterests.length > 0) {
                  const hasRequiredInterest = filters.requiredInterests.some(interest =>
                    matchedUser.interests.includes(interest)
                  );
                  expect(hasRequiredInterest).toBe(true);
                }
              }
            });

            return true;
          } catch (error) {
            // If filters are invalid, should throw validation error
            expect(error).toBeInstanceOf(Error);
            expect((error as Error).message).toContain('Invalid filters');
            return true;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 15: Match display completeness**
   * **Validates: Requirements 4.4**
   */
  test('Property 15: Match display completeness', () => {
    fc.assert(
      fc.property(
        fc.array(userProfileArb, { minLength: 3, maxLength: 8 }),
        (users) => {
          // Ensure unique user IDs and add some friendships
          users.forEach((user, index) => {
            user.id = `user_${index}`;
            engine.addUserProfile(user);
          });

          // Add some friendships to create social connections
          if (users.length >= 3) {
            graph.addFriendship(users[0]!.id, users[1]!.id);
            graph.addFriendship(users[1]!.id, users[2]!.id);
          }

          const targetUserId = users[0]!.id;
          const matches = engine.generateMatches(targetUserId, {});

          // Each match should contain all required display information
          matches.forEach(match => {
            // Should have compatibility score with breakdown
            expect(match.compatibilityScore).toBeDefined();
            expect(match.compatibilityScore.total).toBeGreaterThanOrEqual(0);
            expect(match.compatibilityScore.breakdown).toBeDefined();

            // Should have degrees of separation
            expect(typeof match.degreesOfSeparation).toBe('number');
            expect(match.degreesOfSeparation).toBeGreaterThanOrEqual(0);

            // Should have mutual friends array (may be empty)
            expect(Array.isArray(match.mutualFriends)).toBe(true);

            // Should have shared interests array (may be empty)
            expect(Array.isArray(match.sharedInterests)).toBe(true);

            // Should have valid user ID
            expect(typeof match.userId).toBe('string');
            expect(match.userId.length).toBeGreaterThan(0);
          });

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 23: Separation filter validation**
   * **Validates: Requirements 7.1**
   */
  test('Property 23: Separation filter validation', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -10, max: 10 }),
        (degreeValue) => {
          const filters: MatchFilters = {
            maxDegreesSeparation: degreeValue
          };

          const validation = engine.validateFilters(filters);

          if (degreeValue >= 1 && degreeValue <= 3) {
            // Valid range should pass validation
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
          } else {
            // Invalid range should fail validation
            expect(validation.isValid).toBe(false);
            expect(validation.errors.length).toBeGreaterThan(0);
            expect(validation.errors[0]).toContain('maxDegreesSeparation must be between 1 and 3');
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 24: Separation filter application**
   * **Validates: Requirements 7.2**
   */
  test('Property 24: Separation filter application', () => {
    fc.assert(
      fc.property(
        fc.array(userProfileArb, { minLength: 5, maxLength: 10 }),
        fc.integer({ min: 1, max: 3 }),
        (users, maxDegrees) => {
          // Ensure unique user IDs
          users.forEach((user, index) => {
            user.id = `user_${index}`;
            engine.addUserProfile(user);
          });

          // Create a chain of friendships to test degrees
          for (let i = 0; i < users.length - 1; i++) {
            graph.addFriendship(users[i]!.id, users[i + 1]!.id);
          }

          const targetUserId = users[0]!.id;
          const filters: MatchFilters = {
            maxDegreesSeparation: maxDegrees
          };

          const matches = engine.generateMatches(targetUserId, filters);

          // All matches should be within the specified degree range
          matches.forEach(match => {
            expect(match.degreesOfSeparation).toBeLessThanOrEqual(maxDegrees);
            expect(match.degreesOfSeparation).toBeGreaterThan(0);
          });

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Helper function for distance calculation
function calculateDistance(point1: { latitude: number; longitude: number }, 
                          point2: { latitude: number; longitude: number }): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(point2.latitude - point1.latitude);
  const dLon = toRadians(point2.longitude - point1.longitude);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRadians(point1.latitude)) * Math.cos(toRadians(point2.latitude)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}