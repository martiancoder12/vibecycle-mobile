/**
 * Unit Tests for Edge Cases
 * Tests boundary conditions for all algorithms
 * Verifies error handling for invalid inputs
 * Tests concurrent access scenarios
 * Validates memory usage under different graph sizes
 */

import { AdjacencyListGraph } from '../models/SocialGraph';
import { VibeCycleMatchingEngine } from '../models/MatchingEngine';
import { UserProfileValidator, UserProfile } from '../models/UserProfile';
import { TrustScoreService } from '../services/TrustScoreService';
import { CommunityService } from '../services/CommunityService';
import { DatabaseConnectionFactory } from '../repositories/DatabaseConnection';

describe('Edge Cases Unit Tests', () => {
  describe('Social Graph Boundary Conditions', () => {
    let graph: AdjacencyListGraph;

    beforeEach(() => {
      graph = new AdjacencyListGraph();
    });

    it('should handle empty graph operations', () => {
      expect(graph.getUserCount()).toBe(0);
      expect(graph.getNeighbors('non-existent')).toEqual([]);
      expect(graph.getDegreesOfSeparation('user1', 'user2')).toBe(-1);
      expect(graph.getMutualFriends('user1', 'user2')).toEqual([]);
    });

    it('should handle single user graph', () => {
      graph.addUser('user1');
      
      expect(graph.getUserCount()).toBe(1);
      expect(graph.getNeighbors('user1')).toEqual([]);
      expect(graph.getDegreesOfSeparation('user1', 'user1')).toBe(0);
      expect(graph.getMutualFriends('user1', 'user1')).toEqual([]);
    });

    it('should handle self-friendship attempts', () => {
      graph.addUser('user1');
      
      // Should not create self-friendship
      graph.addFriendship('user1', 'user1');
      expect(graph.getNeighbors('user1')).toEqual([]);
    });

    it('should handle duplicate user additions', () => {
      graph.addUser('user1');
      graph.addUser('user1'); // Duplicate
      
      expect(graph.getUserCount()).toBe(1);
    });

    it('should handle duplicate friendship additions', () => {
      graph.addUser('user1');
      graph.addUser('user2');
      
      graph.addFriendship('user1', 'user2');
      graph.addFriendship('user1', 'user2'); // Duplicate
      graph.addFriendship('user2', 'user1'); // Reverse duplicate
      
      expect(graph.getNeighbors('user1')).toEqual(['user2']);
      expect(graph.getNeighbors('user2')).toEqual(['user1']);
    });

    it('should handle friendship removal on non-existent friendship', () => {
      graph.addUser('user1');
      graph.addUser('user2');
      
      // Remove non-existent friendship
      graph.removeFriendship('user1', 'user2');
      
      expect(graph.getNeighbors('user1')).toEqual([]);
      expect(graph.getNeighbors('user2')).toEqual([]);
    });

    it('should handle very large graph operations', () => {
      const userCount = 1000;
      
      // Add many users
      for (let i = 0; i < userCount; i++) {
        graph.addUser(`user${i}`);
      }
      
      expect(graph.getUserCount()).toBe(userCount);
      
      // Create star topology (user0 connected to all others)
      for (let i = 1; i < userCount; i++) {
        graph.addFriendship('user0', `user${i}`);
      }
      
      expect(graph.getNeighbors('user0')).toHaveLength(userCount - 1);
      expect(graph.getDegreesOfSeparation('user0', 'user999')).toBe(1);
      expect(graph.getDegreesOfSeparation('user1', 'user999')).toBe(2);
    });

    it('should handle disconnected components correctly', () => {
      // Create two separate components
      graph.addUser('a1');
      graph.addUser('a2');
      graph.addUser('b1');
      graph.addUser('b2');
      
      graph.addFriendship('a1', 'a2');
      graph.addFriendship('b1', 'b2');
      
      expect(graph.getDegreesOfSeparation('a1', 'b1')).toBe(-1);
      expect(graph.getMutualFriends('a1', 'b1')).toEqual([]);
    });

    it('should handle circular graph topology', () => {
      const users = ['user1', 'user2', 'user3', 'user4', 'user5'];
      
      users.forEach(user => graph.addUser(user));
      
      // Create circular connections
      for (let i = 0; i < users.length; i++) {
        const currentUser = users[i];
        const nextUser = users[(i + 1) % users.length];
        if (currentUser && nextUser) {
          graph.addFriendship(currentUser, nextUser);
        }
      }
      
      expect(graph.getDegreesOfSeparation('user1', 'user3')).toBe(2);
      expect(graph.getDegreesOfSeparation('user1', 'user4')).toBe(2); // Shorter path backwards
    });
  });

  describe('User Profile Validation Edge Cases', () => {
    it('should handle boundary age values', () => {
      const minAgeProfile = {
        id: 'user1',
        name: 'Young User',
        age: 18, // Minimum age
        location: { latitude: 0, longitude: 0 },
        interests: ['test'],
        preferences: {
          ageRange: [18, 25] as [number, number],
          maxDistance: 10,
          maxDegreesSeparation: 1,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const maxAgeProfile = {
        ...minAgeProfile,
        id: 'user2',
        name: 'Older User',
        age: 100 // Maximum age
      };

      expect(UserProfileValidator.validateProfile(minAgeProfile).isValid).toBe(true);
      expect(UserProfileValidator.validateProfile(maxAgeProfile).isValid).toBe(true);

      // Test invalid ages
      const tooYoungProfile = { ...minAgeProfile, age: 17 };
      const tooOldProfile = { ...maxAgeProfile, age: 101 };

      expect(UserProfileValidator.validateProfile(tooYoungProfile).isValid).toBe(false);
      expect(UserProfileValidator.validateProfile(tooOldProfile).isValid).toBe(false);
    });

    it('should handle boundary coordinate values', () => {
      const baseProfile = {
        id: 'user1',
        name: 'Test User',
        age: 25,
        location: { latitude: 0, longitude: 0 },
        interests: ['test'],
        preferences: {
          ageRange: [20, 30] as [number, number],
          maxDistance: 10,
          maxDegreesSeparation: 1,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Test boundary coordinates
      const northPole = { ...baseProfile, location: { latitude: 90, longitude: 0 } };
      const southPole = { ...baseProfile, location: { latitude: -90, longitude: 0 } };
      const dateLine = { ...baseProfile, location: { latitude: 0, longitude: 180 } };
      const antiMeridian = { ...baseProfile, location: { latitude: 0, longitude: -180 } };

      expect(UserProfileValidator.validateProfile(northPole).isValid).toBe(true);
      expect(UserProfileValidator.validateProfile(southPole).isValid).toBe(true);
      expect(UserProfileValidator.validateProfile(dateLine).isValid).toBe(true);
      expect(UserProfileValidator.validateProfile(antiMeridian).isValid).toBe(true);

      // Test invalid coordinates
      const invalidLat = { ...baseProfile, location: { latitude: 91, longitude: 0 } };
      const invalidLng = { ...baseProfile, location: { latitude: 0, longitude: 181 } };

      expect(UserProfileValidator.validateProfile(invalidLat).isValid).toBe(false);
      expect(UserProfileValidator.validateProfile(invalidLng).isValid).toBe(false);
    });

    it('should handle empty and very large interest arrays', () => {
      const baseProfile = {
        id: 'user1',
        name: 'Test User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: [] as string[],
        preferences: {
          ageRange: [20, 30] as [number, number],
          maxDistance: 10,
          maxDegreesSeparation: 1,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Empty interests should be valid
      expect(UserProfileValidator.validateProfile(baseProfile).isValid).toBe(true);

      // Very large interest array
      const manyInterests = Array.from({ length: 100 }, (_, i) => `interest${i}`);
      const largeInterestsProfile = { ...baseProfile, interests: manyInterests };
      expect(UserProfileValidator.validateProfile(largeInterestsProfile).isValid).toBe(true);

      // Duplicate interests
      const duplicateInterests = ['hiking', 'hiking', 'reading'];
      const duplicateProfile = { ...baseProfile, interests: duplicateInterests };
      expect(UserProfileValidator.validateProfile(duplicateProfile).isValid).toBe(true);
    });

    it('should handle extreme preference values', () => {
      const baseProfile = {
        id: 'user1',
        name: 'Test User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['test'],
        preferences: {
          ageRange: [18, 100] as [number, number], // Full range
          maxDistance: 0, // Minimum distance
          maxDegreesSeparation: 1, // Minimum separation
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      expect(UserProfileValidator.validateProfile(baseProfile).isValid).toBe(true);

      // Maximum values
      const maxProfile = {
        ...baseProfile,
        preferences: {
          ageRange: [18, 100] as [number, number],
          maxDistance: 20000, // Half Earth circumference
          maxDegreesSeparation: 3, // Maximum separation
          requiredInterests: [],
          dealBreakers: []
        }
      };

      expect(UserProfileValidator.validateProfile(maxProfile).isValid).toBe(true);

      // Invalid age range (min > max)
      const invalidRangeProfile = {
        ...baseProfile,
        preferences: {
          ...baseProfile.preferences,
          ageRange: [30, 20] as [number, number]
        }
      };

      expect(UserProfileValidator.validateProfile(invalidRangeProfile).isValid).toBe(false);
    });

    it('should handle special characters in names and interests', () => {
      const baseProfile = {
        id: 'user1',
        name: 'José María O\'Connor-Smith',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['café-culture', 'rock\'n\'roll', 'sci-fi', 'Ñoño activities'],
        preferences: {
          ageRange: [20, 30] as [number, number],
          maxDistance: 10,
          maxDegreesSeparation: 1,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      expect(UserProfileValidator.validateProfile(baseProfile).isValid).toBe(true);

      // Very long name
      const longNameProfile = {
        ...baseProfile,
        name: 'A'.repeat(200)
      };

      const result = UserProfileValidator.validateProfile(longNameProfile);
      // Should have validation error for name length
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.includes('name'))).toBe(true);
    });
  });

  describe('Matching Engine Edge Cases', () => {
    let graph: AdjacencyListGraph;
    let matchingEngine: VibeCycleMatchingEngine;

    beforeEach(() => {
      graph = new AdjacencyListGraph();
      matchingEngine = new VibeCycleMatchingEngine(graph);
    });

    it('should handle matching with no users', () => {
      const matches = matchingEngine.generateMatches('non-existent-user', {});
      expect(matches).toEqual([]);
    });

    it('should handle matching with single user', () => {
      const userProfile: UserProfile = {
        id: 'user1',
        name: 'Solo User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking'],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      graph.addUser('user1');
      matchingEngine.addUserProfile(userProfile);

      const matches = matchingEngine.generateMatches('user1', {});
      expect(matches).toEqual([]);
    });

    it('should handle users with no shared interests', () => {
      const user1: UserProfile = {
        id: 'user1',
        name: 'User 1',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking', 'reading'],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const user2: UserProfile = {
        id: 'user2',
        name: 'User 2',
        age: 27,
        location: { latitude: 40.7589, longitude: -73.9851 },
        interests: ['cooking', 'dancing'],
        preferences: {
          ageRange: [23, 32],
          maxDistance: 40,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      graph.addUser('user1');
      graph.addUser('user2');
      graph.addFriendship('user1', 'user2');

      matchingEngine.addUserProfile(user1);
      matchingEngine.addUserProfile(user2);

      const matches = matchingEngine.generateMatches('user1', {});
      expect(matches).toHaveLength(1);
      if (matches.length > 0) {
        const firstMatch = matches[0]!;
        expect(firstMatch.sharedInterests).toEqual([]);
        expect(firstMatch.compatibilityScore.breakdown.interestOverlap).toBe(0);
      }
    });

    it('should handle users at maximum distance', () => {
      const user1: UserProfile = {
        id: 'user1',
        name: 'User 1',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 }, // NYC
        interests: ['hiking'],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 100, // 100km radius
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const user2: UserProfile = {
        id: 'user2',
        name: 'User 2',
        age: 27,
        location: { latitude: 41.8781, longitude: -87.6298 }, // Chicago (~1150km away)
        interests: ['hiking'],
        preferences: {
          ageRange: [23, 32],
          maxDistance: 100,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      graph.addUser('user1');
      graph.addUser('user2');
      graph.addFriendship('user1', 'user2');

      matchingEngine.addUserProfile(user1);
      matchingEngine.addUserProfile(user2);

      const matches = matchingEngine.generateMatches('user1', {});
      // Should be filtered out due to distance
      expect(matches).toHaveLength(0);
    });

    it('should handle identical user profiles', () => {
      const baseProfile = {
        name: 'Clone User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking', 'reading'],
        preferences: {
          ageRange: [20, 30] as [number, number],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const user1: UserProfile = { ...baseProfile, id: 'user1' };
      const user2: UserProfile = { ...baseProfile, id: 'user2' };

      graph.addUser('user1');
      graph.addUser('user2');
      graph.addFriendship('user1', 'user2');

      matchingEngine.addUserProfile(user1);
      matchingEngine.addUserProfile(user2);

      const matches = matchingEngine.generateMatches('user1', {});
      expect(matches).toHaveLength(1);
      if (matches.length > 0) {
        const firstMatch = matches[0]!;
        expect(firstMatch.compatibilityScore.total).toBeGreaterThan(90); // Very high compatibility
      }
    });

    it('should handle extreme filter combinations', () => {
      const users = Array.from({ length: 10 }, (_, i) => ({
        id: `user${i}`,
        name: `User ${i}`,
        age: 20 + i,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: [`interest${i % 3}`],
        preferences: {
          ageRange: [18, 40] as [number, number],
          maxDistance: 100,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      }));

      users.forEach(user => {
        graph.addUser(user.id);
        matchingEngine.addUserProfile(user);
      });

      // Create some connections
      for (let i = 0; i < users.length - 1; i++) {
        const currentUser = users[i];
        const nextUser = users[i + 1];
        if (currentUser && nextUser) {
          graph.addFriendship(currentUser.id, nextUser.id);
        }
      }

      // Very restrictive filters
      const matches = matchingEngine.generateMatches('user0', {
        ageRange: [21, 21], // Only user1 matches
        maxDegreesSeparation: 1, // Only direct friends
        requiredInterests: ['interest1'] // Only user1 has this
      });

      expect(matches).toHaveLength(1);
      if (matches.length > 0) {
        const firstMatch = matches[0]!;
        expect(firstMatch.userId).toBe('user1');
      }
    });
  });

  describe('Trust Score Edge Cases', () => {
    let graph: AdjacencyListGraph;
    let trustScoreService: TrustScoreService;

    beforeEach(() => {
      graph = new AdjacencyListGraph();
      trustScoreService = new TrustScoreService(graph);
    });

    it('should handle trust score for isolated user', () => {
      graph.addUser('user1');
      
      const userProfile: UserProfile = {
        id: 'user1',
        name: 'Isolated User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking', 'reading'],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const trustDisplay = trustScoreService.getTrustScoreDisplay('user1', userProfile);
      
      expect(trustDisplay.score).toBeGreaterThan(0);
      expect(trustDisplay.explanation).toContain('profile completeness');
      expect(trustDisplay.factors.profileCompleteness).toBeGreaterThan(0);
      expect(trustDisplay.factors.degreeCentrality).toBe(0);
      expect(trustDisplay.factors.betweennessCentrality).toBe(0);
    });

    it('should handle trust score for highly connected user', () => {
      const centralUser = 'central';
      graph.addUser(centralUser);
      
      // Create star topology with central user
      for (let i = 0; i < 20; i++) {
        const userId = `user${i}`;
        graph.addUser(userId);
        graph.addFriendship(centralUser, userId);
      }

      const score = trustScoreService.calculateUserTrustScore(centralUser);
      expect(score).toBeGreaterThan(0.8); // Should be very high (centrality score 0-1)
    });

    it('should handle trust score calculation with incomplete profile', () => {
      graph.addUser('user1');
      
      const incompleteProfile: UserProfile = {
        id: 'user1',
        name: 'Incomplete User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: [], // No interests
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const trustDisplay = trustScoreService.getTrustScoreDisplay('user1', incompleteProfile);
      
      expect(trustDisplay.score).toBeLessThan(50); // Should be lower due to incomplete profile
      expect(trustDisplay.factors.profileCompleteness).toBeLessThan(50);
    });

    it('should handle trust score for bridge user in network', () => {
      // Create two separate groups connected by one bridge user
      const bridgeUser = 'bridge';
      graph.addUser(bridgeUser);

      // Group 1
      for (let i = 0; i < 5; i++) {
        const userId = `group1_user${i}`;
        graph.addUser(userId);
        graph.addFriendship(bridgeUser, userId);
        
        // Connect within group
        if (i > 0) {
          graph.addFriendship(`group1_user${i-1}`, userId);
        }
      }

      // Group 2
      for (let i = 0; i < 5; i++) {
        const userId = `group2_user${i}`;
        graph.addUser(userId);
        graph.addFriendship(bridgeUser, userId);
        
        // Connect within group
        if (i > 0) {
          graph.addFriendship(`group2_user${i-1}`, userId);
        }
      }

      const bridgeScore = trustScoreService.calculateUserTrustScore(bridgeUser);
      const regularScore = trustScoreService.calculateUserTrustScore('group1_user0');
      
      // Bridge user should have higher trust score due to betweenness centrality
      expect(bridgeScore).toBeGreaterThan(regularScore);
    });
  });

  describe('Community Service Edge Cases', () => {
    let graph: AdjacencyListGraph;
    let matchingEngine: VibeCycleMatchingEngine;
    let communityService: CommunityService;

    beforeEach(() => {
      graph = new AdjacencyListGraph();
      matchingEngine = new VibeCycleMatchingEngine(graph);
      communityService = new CommunityService(graph, matchingEngine);
    });

    it('should handle community creation with no users', () => {
      communityService.createInterestCommunities([]);
      
      const community = communityService.getCommunityByInterest('hiking');
      expect(community).toBeNull();
    });

    it('should handle users with no interests', () => {
      const userWithoutInterests: UserProfile = {
        id: 'user1',
        name: 'No Interests User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: [],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      communityService.createInterestCommunities([userWithoutInterests]);
      
      // Should not create any communities
      const community = communityService.getCommunityByInterest('any-interest');
      expect(community).toBeNull();
    });

    it('should handle community browsing with no matches', () => {
      const user1: UserProfile = {
        id: 'user1',
        name: 'User 1',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking'],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      graph.addUser('user1');
      matchingEngine.addUserProfile(user1);
      communityService.createInterestCommunities([user1]);

      // Browse with very restrictive filters
      const matches = communityService.browseCommunityMatches('user1', {
        interestName: 'hiking',
        ageRange: [50, 60] // No users in this age range
      });

      expect(matches).toEqual([]);
    });

    it('should handle overlapping community memberships', () => {
      const user1: UserProfile = {
        id: 'user1',
        name: 'Multi-Interest User',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking', 'photography', 'cooking'],
        preferences: {
          ageRange: [20, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      communityService.createInterestCommunities([user1]);

      const hikingCommunity = communityService.getCommunityByInterest('hiking');
      const photographyCommunity = communityService.getCommunityByInterest('photography');
      const cookingCommunity = communityService.getCommunityByInterest('cooking');

      // Single user should not create communities (need multiple users per interest)
      expect(hikingCommunity).toBeNull();
      expect(photographyCommunity).toBeNull();
      expect(cookingCommunity).toBeNull();
    });
  });

  describe('Concurrent Access Scenarios', () => {
    let graph: AdjacencyListGraph;

    beforeEach(() => {
      graph = new AdjacencyListGraph();
    });

    it('should handle concurrent user additions', async () => {
      const userPromises = [];
      
      for (let i = 0; i < 100; i++) {
        userPromises.push(
          new Promise<void>((resolve) => {
            setTimeout(() => {
              graph.addUser(`user${i}`);
              resolve();
            }, Math.random() * 10);
          })
        );
      }

      await Promise.all(userPromises);
      expect(graph.getUserCount()).toBe(100);
    });

    it('should handle concurrent friendship operations', async () => {
      // Add users first
      for (let i = 0; i < 10; i++) {
        graph.addUser(`user${i}`);
      }

      const friendshipPromises = [];
      
      // Create concurrent friendship additions
      for (let i = 0; i < 9; i++) {
        friendshipPromises.push(
          new Promise<void>((resolve) => {
            setTimeout(() => {
              graph.addFriendship(`user${i}`, `user${i + 1}`);
              resolve();
            }, Math.random() * 10);
          })
        );
      }

      await Promise.all(friendshipPromises);

      // Verify graph structure
      expect(graph.getNeighbors('user0')).toContain('user1');
      expect(graph.getNeighbors('user9')).toContain('user8');
    });

    it('should handle concurrent BFS operations', async () => {
      // Create a connected graph
      for (let i = 0; i < 20; i++) {
        graph.addUser(`user${i}`);
      }

      // Create chain connections
      for (let i = 0; i < 19; i++) {
        graph.addFriendship(`user${i}`, `user${i + 1}`);
      }

      const bfsPromises = [];
      
      // Run concurrent BFS operations
      for (let i = 0; i < 50; i++) {
        bfsPromises.push(
          new Promise<number>((resolve) => {
            setTimeout(() => {
              const degrees = graph.getDegreesOfSeparation('user0', 'user19');
              resolve(degrees);
            }, Math.random() * 10);
          })
        );
      }

      const results = await Promise.all(bfsPromises);
      
      // All results should be consistent
      results.forEach(result => {
        expect(result).toBe(19);
      });
    });
  });

  describe('Memory Usage Validation', () => {
    it('should handle memory-efficient graph operations', () => {
      const graph = new AdjacencyListGraph();
      const initialMemory = process.memoryUsage().heapUsed;
      
      // Add many users and connections
      for (let i = 0; i < 1000; i++) {
        graph.addUser(`user${i}`);
      }

      // Create sparse connections (not fully connected)
      for (let i = 0; i < 999; i += 10) {
        graph.addFriendship(`user${i}`, `user${i + 1}`);
      }

      const afterMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = afterMemory - initialMemory;
      
      // Memory increase should be reasonable (less than 50MB for 1000 users)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
    });

    it('should handle graph cleanup efficiently', () => {
      const graph = new AdjacencyListGraph();
      
      // Add users and connections
      for (let i = 0; i < 100; i++) {
        graph.addUser(`user${i}`);
      }

      for (let i = 0; i < 99; i++) {
        graph.addFriendship(`user${i}`, `user${i + 1}`);
      }

      const beforeCleanup = graph.getUserCount();
      expect(beforeCleanup).toBe(100);

      // Remove all friendships
      for (let i = 0; i < 99; i++) {
        graph.removeFriendship(`user${i}`, `user${i + 1}`);
      }

      // Verify cleanup
      for (let i = 0; i < 100; i++) {
        expect(graph.getNeighbors(`user${i}`)).toEqual([]);
      }
    });
  });

  describe('Database Connection Edge Cases', () => {
    it('should handle memory database operations', () => {
      const memoryDb = DatabaseConnectionFactory.create({ type: 'memory' });
      
      expect(memoryDb).toBeDefined();
      expect(() => memoryDb.connect()).not.toThrow();
      expect(memoryDb.isConnected()).toBe(true);
      expect(() => memoryDb.disconnect()).not.toThrow();
    });

    it('should handle invalid database configuration', () => {
      expect(() => {
        DatabaseConnectionFactory.create({ type: 'invalid' as any });
      }).toThrow('Unsupported database type');
    });
  });
});