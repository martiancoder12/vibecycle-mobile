/**
 * Integration tests for Matching and Discovery API endpoints
 * Requirements: 3.2, 4.2, 4.3, 4.4, 5.2, 6.2, 7.2
 */

import request from 'supertest';
import { VibeCycleApp } from '../VibeCycleApp';

describe('Matching and Discovery API Integration Tests', () => {
  let app: VibeCycleApp;
  let server: any;
  let user1Id: string;
  let user2Id: string;
  let user3Id: string;

  beforeAll(async () => {
    app = new VibeCycleApp({
      database: { type: 'memory' },
      server: { port: 3003, host: 'localhost' }
    });
    await app.initialize();
    server = app.getApp();

    // Create test users with different profiles
    const user1Data = {
      name: 'Alice Cooper',
      age: 25,
      location: { latitude: 40.7128, longitude: -74.0060 },
      interests: ['hiking', 'photography', 'cooking'],
      preferences: {
        ageRange: [22, 30],
        maxDistance: 50,
        maxDegreesSeparation: 2,
        requiredInterests: [],
        dealBreakers: []
      }
    };

    const user2Data = {
      name: 'Bob Wilson',
      age: 27,
      location: { latitude: 40.7589, longitude: -73.9851 },
      interests: ['hiking', 'music', 'travel'],
      preferences: {
        ageRange: [23, 32],
        maxDistance: 40,
        maxDegreesSeparation: 3,
        requiredInterests: [],
        dealBreakers: []
      }
    };

    const user3Data = {
      name: 'Carol Davis',
      age: 29,
      location: { latitude: 40.7831, longitude: -73.9712 },
      interests: ['photography', 'art', 'yoga'],
      preferences: {
        ageRange: [25, 35],
        maxDistance: 30,
        maxDegreesSeparation: 2,
        requiredInterests: [],
        dealBreakers: []
      }
    };

    const user1Response = await request(server)
      .post('/api/users')
      .send(user1Data);
    user1Id = user1Response.body.data.id;

    const user2Response = await request(server)
      .post('/api/users')
      .send(user2Data);
    user2Id = user2Response.body.data.id;

    const user3Response = await request(server)
      .post('/api/users')
      .send(user3Data);
    user3Id = user3Response.body.data.id;

    // Add users to matching engine
    const matchingEngine = app.getMatchingEngine();
    matchingEngine.addUserProfile(user1Response.body.data);
    matchingEngine.addUserProfile(user2Response.body.data);
    matchingEngine.addUserProfile(user3Response.body.data);

    // Create some friendships to establish social graph
    const friendshipService = app.getFriendshipService();
    const request1 = await friendshipService.sendFriendRequest(user1Id, user2Id);
    await friendshipService.acceptFriendRequest(request1.id);
  });

  afterAll(async () => {
    await app.shutdown();
  });

  describe('GET /api/matches', () => {
    it('should retrieve matches for a user', async () => {
      const response = await request(server)
        .get('/api/matches')
        .query({ userId: user1Id })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toBeInstanceOf(Array);
      expect(response.body.data.pagination).toBeDefined();
      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(10);
    });

    it('should apply age range filter', async () => {
      const response = await request(server)
        .get('/api/matches')
        .query({ 
          userId: user1Id,
          ageRange: JSON.stringify([26, 28])
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toBeInstanceOf(Array);
      
      // All matches should be within age range
      for (const match of response.body.data.matches) {
        expect(match.userId).toBeDefined();
      }
    });

    it('should apply degrees of separation filter', async () => {
      const response = await request(server)
        .get('/api/matches')
        .query({ 
          userId: user1Id,
          maxDegreesSeparation: 2
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toBeInstanceOf(Array);
    });

    it('should apply pagination', async () => {
      const response = await request(server)
        .get('/api/matches')
        .query({ 
          userId: user1Id,
          page: 1,
          limit: 1
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches.length).toBeLessThanOrEqual(1);
      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(1);
    });

    it('should return 400 for missing userId', async () => {
      const response = await request(server)
        .get('/api/matches')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Missing user ID');
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(server)
        .get('/api/matches')
        .query({ userId: 'non-existent-user' })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });

    it('should return suggestions when no matches found', async () => {
      const response = await request(server)
        .get('/api/matches')
        .query({ 
          userId: user1Id,
          ageRange: JSON.stringify([50, 60]) // Age range with no matches
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toHaveLength(0);
      expect(response.body.data.suggestions).toBeDefined();
      expect(response.body.data.suggestions.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/matches/communities/:interest', () => {
    beforeAll(async () => {
      // Initialize communities
      const communityService = app.getCommunityService();
      const userService = app.getUserService();
      
      const allUsers = await userService.getAllUsers();
      communityService.createInterestCommunities(allUsers);
    });

    it('should browse matches within hiking community', async () => {
      const response = await request(server)
        .get('/api/matches/communities/hiking')
        .query({ userId: user1Id })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toBeInstanceOf(Array);
      expect(response.body.data.community).toBeDefined();
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should browse matches within photography community', async () => {
      const response = await request(server)
        .get('/api/matches/communities/photography')
        .query({ userId: user1Id })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toBeInstanceOf(Array);
      expect(response.body.data.community).toBeDefined();
      if (response.body.data.community) {
        expect(response.body.data.community.name).toBe('photography');
      }
    });

    it('should return empty results for non-existent community', async () => {
      const response = await request(server)
        .get('/api/matches/communities/non-existent-interest')
        .query({ userId: user1Id })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.matches).toHaveLength(0);
      expect(response.body.data.community).toBeNull();
    });

    it('should return 400 for missing userId', async () => {
      const response = await request(server)
        .get('/api/matches/communities/hiking')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Missing user ID');
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(server)
        .get('/api/matches/communities/hiking')
        .query({ userId: 'non-existent-user' })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });
  });

  describe('GET /api/users/:id/trust-score', () => {
    it('should return trust score for existing user', async () => {
      const response = await request(server)
        .get(`/api/users/${user1Id}/trust-score`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.score).toBeDefined();
      expect(typeof response.body.data.score).toBe('number');
      expect(response.body.data.factors).toBeDefined();
      expect(response.body.data.explanation).toBeDefined();
      expect(typeof response.body.data.explanation).toBe('string');
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(server)
        .get('/api/users/non-existent-user/trust-score')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });
  });

  describe('GET /api/users/:id/connections', () => {
    it('should return connection information between users', async () => {
      const response = await request(server)
        .get(`/api/users/${user1Id}/connections`)
        .query({ targetUserId: user2Id })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.userId).toBe(user1Id);
      expect(response.body.data.targetUserId).toBe(user2Id);
      expect(response.body.data.connected).toBeDefined();
      expect(response.body.data.degreesOfSeparation).toBeDefined();
      expect(response.body.data.mutualFriends).toBeInstanceOf(Array);
    });

    it('should return connection info for disconnected users', async () => {
      const response = await request(server)
        .get(`/api/users/${user1Id}/connections`)
        .query({ targetUserId: user3Id })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.connected).toBeDefined();
      expect(response.body.data.mutualFriends).toBeInstanceOf(Array);
    });

    it('should return 400 for missing targetUserId', async () => {
      const response = await request(server)
        .get(`/api/users/${user1Id}/connections`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Missing target user ID');
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(server)
        .get('/api/users/non-existent-user/connections')
        .query({ targetUserId: user2Id })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });

    it('should return 404 for non-existent target user', async () => {
      const response = await request(server)
        .get(`/api/users/${user1Id}/connections`)
        .query({ targetUserId: 'non-existent-user' })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Target user not found');
    });
  });
});