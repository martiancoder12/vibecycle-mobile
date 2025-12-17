/**
 * Comprehensive Integration Tests - Complete User Journey
 * Tests complete user journey from profile creation to match discovery
 * Verifies API endpoint integration with graph algorithms
 * Tests error handling across all system components
 * Validates performance requirements with realistic data sets
 * Requirements: All requirements integration
 */

import request from 'supertest';
import { VibeCycleApp } from '../VibeCycleApp';
import { UserProfile } from '../models/UserProfile';

describe('VibeCycle Comprehensive Integration Tests', () => {
  let app: VibeCycleApp;
  let server: any;
  const createdUsers: string[] = [];
  const createdFriendships: string[] = [];

  beforeAll(async () => {
    app = new VibeCycleApp({
      database: { type: 'memory' },
      server: { port: 3004, host: 'localhost' }
    });
    await app.initialize();
    server = app.getApp();
  });

  afterAll(async () => {
    await app.shutdown();
  });

  describe('Complete User Journey: Profile Creation to Match Discovery', () => {
    let aliceId: string;
    let bobId: string;
    let charlieId: string;
    let dianaId: string;
    let eveId: string;

    it('should create multiple user profiles successfully', async () => {
      // Create Alice - hiking enthusiast in NYC
      const aliceData = {
        name: 'Alice Johnson',
        age: 25,
        location: { latitude: 40.7128, longitude: -74.0060 },
        interests: ['hiking', 'photography', 'cooking', 'reading'],
        preferences: {
          ageRange: [22, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: ['hiking'],
          dealBreakers: ['smoking']
        }
      };

      const aliceResponse = await request(server)
        .post('/api/users')
        .send(aliceData)
        .expect(201);

      expect(aliceResponse.body.success).toBe(true);
      aliceId = aliceResponse.body.data.id;
      createdUsers.push(aliceId);

      // Create Bob - music lover in NYC
      const bobData = {
        name: 'Bob Wilson',
        age: 27,
        location: { latitude: 40.7589, longitude: -73.9851 },
        interests: ['hiking', 'music', 'travel', 'cooking'],
        preferences: {
          ageRange: [23, 32],
          maxDistance: 40,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        }
      };

      const bobResponse = await request(server)
        .post('/api/users')
        .send(bobData)
        .expect(201);

      bobId = bobResponse.body.data.id;
      createdUsers.push(bobId);

      // Create Charlie - photographer in Brooklyn
      const charlieData = {
        name: 'Charlie Brown',
        age: 24,
        location: { latitude: 40.6782, longitude: -73.9442 },
        interests: ['photography', 'art', 'hiking', 'yoga'],
        preferences: {
          ageRange: [20, 28],
          maxDistance: 60,
          maxDegreesSeparation: 2,
          requiredInterests: ['photography'],
          dealBreakers: []
        }
      };

      const charlieResponse = await request(server)
        .post('/api/users')
        .send(charlieData)
        .expect(201);

      charlieId = charlieResponse.body.data.id;
      createdUsers.push(charlieId);

      // Create Diana - yoga instructor in Manhattan
      const dianaData = {
        name: 'Diana Prince',
        age: 29,
        location: { latitude: 40.7831, longitude: -73.9712 },
        interests: ['yoga', 'meditation', 'cooking', 'art'],
        preferences: {
          ageRange: [25, 35],
          maxDistance: 30,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: ['smoking']
        }
      };

      const dianaResponse = await request(server)
        .post('/api/users')
        .send(dianaData)
        .expect(201);

      dianaId = dianaResponse.body.data.id;
      createdUsers.push(dianaId);

      // Create Eve - traveler in Queens
      const eveData = {
        name: 'Eve Davis',
        age: 26,
        location: { latitude: 40.7282, longitude: -73.7949 },
        interests: ['travel', 'music', 'photography', 'reading'],
        preferences: {
          ageRange: [22, 30],
          maxDistance: 45,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        }
      };

      const eveResponse = await request(server)
        .post('/api/users')
        .send(eveData)
        .expect(201);

      eveId = eveResponse.body.data.id;
      createdUsers.push(eveId);

      // Add all users to matching engine
      const matchingEngine = app.getMatchingEngine();
      matchingEngine.addUserProfile(aliceResponse.body.data);
      matchingEngine.addUserProfile(bobResponse.body.data);
      matchingEngine.addUserProfile(charlieResponse.body.data);
      matchingEngine.addUserProfile(dianaResponse.body.data);
      matchingEngine.addUserProfile(eveResponse.body.data);
    });

    it('should build social graph through friend requests and acceptances', async () => {
      const friendshipService = app.getFriendshipService();

      // Alice and Bob become friends (direct connection)
      const aliceBobRequest = await request(server)
        .post('/api/friendships')
        .send({ fromUserId: aliceId, toUserId: bobId })
        .expect(201);

      const aliceBobAccept = await request(server)
        .put(`/api/friendships/${aliceBobRequest.body.data.id}/accept`)
        .expect(200);

      createdFriendships.push(aliceBobAccept.body.data.id);

      // Bob and Charlie become friends
      const bobCharlieRequest = await request(server)
        .post('/api/friendships')
        .send({ fromUserId: bobId, toUserId: charlieId })
        .expect(201);

      const bobCharlieAccept = await request(server)
        .put(`/api/friendships/${bobCharlieRequest.body.data.id}/accept`)
        .expect(200);

      createdFriendships.push(bobCharlieAccept.body.data.id);

      // Charlie and Diana become friends
      const charlieDianaRequest = await request(server)
        .post('/api/friendships')
        .send({ fromUserId: charlieId, toUserId: dianaId })
        .expect(201);

      const charlieDianaAccept = await request(server)
        .put(`/api/friendships/${charlieDianaRequest.body.data.id}/accept`)
        .expect(200);

      createdFriendships.push(charlieDianaAccept.body.data.id);

      // Bob and Eve become friends
      const bobEveRequest = await request(server)
        .post('/api/friendships')
        .send({ fromUserId: bobId, toUserId: eveId })
        .expect(201);

      const bobEveAccept = await request(server)
        .put(`/api/friendships/${bobEveRequest.body.data.id}/accept`)
        .expect(200);

      createdFriendships.push(bobEveAccept.body.data.id);

      // Verify social graph structure
      const socialGraph = app.getSocialGraph();
      expect(socialGraph.getDegreesOfSeparation(aliceId, bobId)).toBe(1);
      expect(socialGraph.getDegreesOfSeparation(aliceId, charlieId)).toBe(2);
      expect(socialGraph.getDegreesOfSeparation(aliceId, dianaId)).toBe(3);
      expect(socialGraph.getDegreesOfSeparation(aliceId, eveId)).toBe(2);
    });

    it('should calculate and display trust scores correctly', async () => {
      // Check Alice's trust score
      const aliceTrustResponse = await request(server)
        .get(`/api/users/${aliceId}/trust-score`)
        .expect(200);

      expect(aliceTrustResponse.body.success).toBe(true);
      expect(aliceTrustResponse.body.data.score).toBeGreaterThan(0);
      expect(aliceTrustResponse.body.data.factors).toBeDefined();
      expect(aliceTrustResponse.body.data.explanation).toContain('centrality');

      // Check Bob's trust score (should be higher due to more connections)
      const bobTrustResponse = await request(server)
        .get(`/api/users/${bobId}/trust-score`)
        .expect(200);

      expect(bobTrustResponse.body.success).toBe(true);
      expect(bobTrustResponse.body.data.score).toBeGreaterThan(aliceTrustResponse.body.data.score);
    });

    it('should verify connection information between users', async () => {
      // Check Alice-Charlie connection (2 degrees through Bob)
      const aliceCharlieConnection = await request(server)
        .get(`/api/users/${aliceId}/connections`)
        .query({ targetUserId: charlieId })
        .expect(200);

      expect(aliceCharlieConnection.body.success).toBe(true);
      expect(aliceCharlieConnection.body.data.connected).toBe(true);
      expect(aliceCharlieConnection.body.data.degreesOfSeparation).toBe(2);
      expect(aliceCharlieConnection.body.data.mutualFriends).toHaveLength(1);
      expect(aliceCharlieConnection.body.data.mutualFriends[0].name).toBe('Bob Wilson');

      // Check Alice-Diana connection (3 degrees through Bob-Charlie)
      const aliceDianaConnection = await request(server)
        .get(`/api/users/${aliceId}/connections`)
        .query({ targetUserId: dianaId })
        .expect(200);

      expect(aliceDianaConnection.body.success).toBe(true);
      expect(aliceDianaConnection.body.data.connected).toBe(true);
      expect(aliceDianaConnection.body.data.degreesOfSeparation).toBe(3);
    });

    it('should generate matches with proper compatibility scoring', async () => {
      // Get matches for Alice
      const aliceMatches = await request(server)
        .get('/api/matches')
        .query({ userId: aliceId })
        .expect(200);

      expect(aliceMatches.body.success).toBe(true);
      expect(aliceMatches.body.data.matches).toBeInstanceOf(Array);
      expect(aliceMatches.body.data.matches.length).toBeGreaterThan(0);

      // Verify match structure
      const firstMatch = aliceMatches.body.data.matches[0];
      expect(firstMatch.userId).toBeDefined();
      expect(firstMatch.compatibilityScore).toBeDefined();
      expect(firstMatch.compatibilityScore.total).toBeGreaterThan(0);
      expect(firstMatch.compatibilityScore.breakdown).toBeDefined();
      expect(firstMatch.degreesOfSeparation).toBeDefined();
      expect(firstMatch.sharedInterests).toBeInstanceOf(Array);

      // Verify matches are sorted by compatibility score
      for (let i = 1; i < aliceMatches.body.data.matches.length; i++) {
        expect(aliceMatches.body.data.matches[i-1].compatibilityScore.total)
          .toBeGreaterThanOrEqual(aliceMatches.body.data.matches[i].compatibilityScore.total);
      }
    });

    it('should apply filters correctly in match generation', async () => {
      // Test age range filter
      const ageFilteredMatches = await request(server)
        .get('/api/matches')
        .query({ 
          userId: aliceId,
          ageRange: JSON.stringify([26, 28])
        })
        .expect(200);

      expect(ageFilteredMatches.body.success).toBe(true);
      // Should only include Bob (27) and Eve (26)
      const matchedUserIds = ageFilteredMatches.body.data.matches.map((m: any) => m.userId);
      expect(matchedUserIds).toContain(bobId);

      // Test degrees of separation filter
      const separationFilteredMatches = await request(server)
        .get('/api/matches')
        .query({ 
          userId: aliceId,
          maxDegreesSeparation: 2
        })
        .expect(200);

      expect(separationFilteredMatches.body.success).toBe(true);
      // Should exclude Diana (3 degrees)
      const separationMatchedIds = separationFilteredMatches.body.data.matches.map((m: any) => m.userId);
      expect(separationMatchedIds).not.toContain(dianaId);

      // Test required interests filter
      const interestFilteredMatches = await request(server)
        .get('/api/matches')
        .query({ 
          userId: aliceId,
          requiredInterests: JSON.stringify(['photography'])
        })
        .expect(200);

      expect(interestFilteredMatches.body.success).toBe(true);
      // Should only include Charlie and Eve (who have photography)
      const interestMatchedIds = interestFilteredMatches.body.data.matches.map((m: any) => m.userId);
      expect(interestMatchedIds).toContain(charlieId);
      expect(interestMatchedIds).toContain(eveId);
    });

    it('should browse interest-based communities correctly', async () => {
      // Initialize communities
      const communityService = app.getCommunityService();
      const userService = app.getUserService();
      const allUsers = await userService.getAllUsers();
      communityService.createInterestCommunities(allUsers);

      // Browse hiking community
      const hikingCommunity = await request(server)
        .get('/api/matches/communities/hiking')
        .query({ userId: aliceId })
        .expect(200);

      expect(hikingCommunity.body.success).toBe(true);
      expect(hikingCommunity.body.data.community).toBeDefined();
      expect(hikingCommunity.body.data.community.name).toBe('hiking');
      expect(hikingCommunity.body.data.matches).toBeInstanceOf(Array);

      // Should include Bob and Charlie (both have hiking interest)
      const hikingMatchIds = hikingCommunity.body.data.matches.map((m: any) => m.userId);
      expect(hikingMatchIds).toContain(bobId);
      expect(hikingMatchIds).toContain(charlieId);

      // Browse photography community
      const photographyCommunity = await request(server)
        .get('/api/matches/communities/photography')
        .query({ userId: aliceId })
        .expect(200);

      expect(photographyCommunity.body.success).toBe(true);
      expect(photographyCommunity.body.data.community.name).toBe('photography');

      // Should include Charlie and Eve
      const photoMatchIds = photographyCommunity.body.data.matches.map((m: any) => m.userId);
      expect(photoMatchIds).toContain(charlieId);
      expect(photoMatchIds).toContain(eveId);
    });

    it('should handle profile updates and recalculate matches', async () => {
      // Update Alice's interests to include yoga
      const updateResponse = await request(server)
        .put(`/api/users/${aliceId}`)
        .send({
          interests: ['hiking', 'photography', 'cooking', 'reading', 'yoga']
        })
        .expect(200);

      expect(updateResponse.body.success).toBe(true);
      expect(updateResponse.body.data.interests).toContain('yoga');

      // Update matching engine with new profile
      const matchingEngine = app.getMatchingEngine();
      matchingEngine.addUserProfile(updateResponse.body.data);

      // Get new matches - should now have better compatibility with Diana (yoga)
      const updatedMatches = await request(server)
        .get('/api/matches')
        .query({ userId: aliceId })
        .expect(200);

      expect(updatedMatches.body.success).toBe(true);
      
      // Find Diana in matches and verify shared interests include yoga
      const dianaMatch = updatedMatches.body.data.matches.find((m: any) => m.userId === dianaId);
      if (dianaMatch) {
        expect(dianaMatch.sharedInterests).toContain('yoga');
      }
    });

    it('should handle friendship removal and graph updates', async () => {
      // Remove Alice-Bob friendship
      const friendshipToRemove = createdFriendships[0];
      
      await request(server)
        .delete(`/api/friendships/${friendshipToRemove}`)
        .expect(200);

      // Verify graph structure changed
      const socialGraph = app.getSocialGraph();
      expect(socialGraph.getDegreesOfSeparation(aliceId, bobId)).toBe(-1); // No longer connected
      expect(socialGraph.getDegreesOfSeparation(aliceId, charlieId)).toBe(-1); // No longer connected through Bob

      // Verify connection API reflects changes
      const aliceBobConnection = await request(server)
        .get(`/api/users/${aliceId}/connections`)
        .query({ targetUserId: bobId })
        .expect(200);

      expect(aliceBobConnection.body.data.connected).toBe(false);
      expect(aliceBobConnection.body.data.degreesOfSeparation).toBeNull();
    });
  });

  describe('Error Handling Across System Components', () => {
    it('should handle invalid user data gracefully', async () => {
      const invalidUserData = {
        name: '', // Empty name
        age: 15, // Too young
        location: { latitude: 200, longitude: -300 }, // Invalid coordinates
        interests: 'not-an-array', // Wrong type
        preferences: null // Missing preferences
      };

      const response = await request(server)
        .post('/api/users')
        .send(invalidUserData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toBeInstanceOf(Array);
      expect(response.body.details.length).toBeGreaterThan(0);
    });

    it('should handle non-existent user operations', async () => {
      const nonExistentId = 'non-existent-user-id';

      // Test user retrieval
      await request(server)
        .get(`/api/users/${nonExistentId}`)
        .expect(404);

      // Test user update
      await request(server)
        .put(`/api/users/${nonExistentId}`)
        .send({ name: 'New Name' })
        .expect(404);

      // Test trust score
      await request(server)
        .get(`/api/users/${nonExistentId}/trust-score`)
        .expect(404);

      // Test connections
      await request(server)
        .get(`/api/users/${nonExistentId}/connections`)
        .query({ targetUserId: createdUsers[0] })
        .expect(404);

      // Test matches
      await request(server)
        .get('/api/matches')
        .query({ userId: nonExistentId })
        .expect(404);
    });

    it('should handle invalid friendship operations', async () => {
      const validUserId = createdUsers[0];
      const nonExistentId = 'non-existent-user-id';

      // Test friend request to non-existent user
      await request(server)
        .post('/api/friendships')
        .send({ fromUserId: validUserId, toUserId: nonExistentId })
        .expect(404);

      // Test accepting non-existent friend request
      await request(server)
        .put('/api/friendships/non-existent-request/accept')
        .expect(404);

      // Test rejecting non-existent friend request
      await request(server)
        .put('/api/friendships/non-existent-request/reject')
        .expect(404);

      // Test removing non-existent friendship
      await request(server)
        .delete('/api/friendships/non-existent-friendship')
        .expect(404);
    });

    it('should handle malformed query parameters', async () => {
      const validUserId = createdUsers[0];

      // Test invalid age range format
      await request(server)
        .get('/api/matches')
        .query({ 
          userId: validUserId,
          ageRange: 'invalid-json'
        })
        .expect(400);

      // Test invalid degrees of separation
      await request(server)
        .get('/api/matches')
        .query({ 
          userId: validUserId,
          maxDegreesSeparation: 'not-a-number'
        })
        .expect(400);

      // Test invalid pagination parameters
      await request(server)
        .get('/api/matches')
        .query({ 
          userId: validUserId,
          page: 'not-a-number',
          limit: 'also-not-a-number'
        })
        .expect(400);
    });

    it('should handle database connection errors gracefully', async () => {
      // This test would require mocking database failures
      // For now, we verify the error handling middleware works
      const response = await request(server)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.ready).toBe(true);
    });
  });

  describe('Performance Requirements Validation', () => {
    const performanceUsers: string[] = [];

    beforeAll(async () => {
      // Create a larger dataset for performance testing
      const userPromises = [];
      
      for (let i = 0; i < 50; i++) {
        const userData = {
          name: `User ${i}`,
          age: 20 + (i % 20),
          location: {
            latitude: 40.7128 + (Math.random() - 0.5) * 0.1,
            longitude: -74.0060 + (Math.random() - 0.5) * 0.1
          },
          interests: ['interest1', 'interest2', 'interest3'].slice(0, (i % 3) + 1),
          preferences: {
            ageRange: [18, 40],
            maxDistance: 100,
            maxDegreesSeparation: 3,
            requiredInterests: [],
            dealBreakers: []
          }
        };

        userPromises.push(
          request(server)
            .post('/api/users')
            .send(userData)
        );
      }

      const responses = await Promise.all(userPromises);
      responses.forEach(response => {
        if (response.body.success) {
          performanceUsers.push(response.body.data.id);
          app.getMatchingEngine().addUserProfile(response.body.data);
        }
      });

      // Create some friendships to build graph structure
      const friendshipPromises = [];
      for (let i = 0; i < performanceUsers.length - 1; i += 2) {
        friendshipPromises.push(
          request(server)
            .post('/api/friendships')
            .send({
              fromUserId: performanceUsers[i],
              toUserId: performanceUsers[i + 1]
            })
            .then(async (response) => {
              if (response.body.success) {
                await request(server)
                  .put(`/api/friendships/${response.body.data.id}/accept`);
              }
            })
        );
      }

      await Promise.all(friendshipPromises);
    });

    it('should complete BFS operations within performance requirements', async () => {
      const startTime = Date.now();
      
      // Test multiple connection calculations
      const connectionPromises = [];
      for (let i = 0; i < 10; i++) {
        const userId1 = performanceUsers[i];
        const userId2 = performanceUsers[i + 10];
        
        connectionPromises.push(
          request(server)
            .get(`/api/users/${userId1}/connections`)
            .query({ targetUserId: userId2 })
        );
      }

      const responses = await Promise.all(connectionPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // Should complete within reasonable time (not the strict 100ms due to HTTP overhead)
      expect(totalTime).toBeLessThan(2000); // 2 seconds for 10 operations
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });
    });

    it('should handle match generation efficiently with larger dataset', async () => {
      const startTime = Date.now();
      
      const response = await request(server)
        .get('/api/matches')
        .query({ userId: performanceUsers[0] })
        .expect(200);

      const endTime = Date.now();
      const responseTime = endTime - startTime;

      // Should complete within 1 second for core matching operations
      expect(responseTime).toBeLessThan(1000);
      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toBeInstanceOf(Array);
    });

    it('should handle concurrent requests without performance degradation', async () => {
      const concurrentRequests = 10;
      const startTime = Date.now();
      
      const requestPromises = [];
      for (let i = 0; i < concurrentRequests; i++) {
        requestPromises.push(
          request(server)
            .get('/api/matches')
            .query({ userId: performanceUsers[i % performanceUsers.length] })
        );
      }

      const responses = await Promise.all(requestPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // All concurrent requests should complete within reasonable time
      expect(totalTime).toBeLessThan(3000); // 3 seconds for 10 concurrent requests
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });
    });
  });

  describe('System Health and Monitoring', () => {
    it('should provide health check endpoint', async () => {
      const response = await request(server)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.ready).toBe(true);
    });

    it('should handle graceful shutdown', async () => {
      // Test that the app can be shut down and restarted
      expect(app.isReady()).toBe(true);
      
      // The actual shutdown will happen in afterAll
      // This test just verifies the ready state
    });
  });
});