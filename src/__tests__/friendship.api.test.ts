/**
 * Integration tests for Friendship API endpoints
 * Requirements: 2.1, 2.2, 2.3, 2.5
 */

import request from 'supertest';
import { VibeCycleApp } from '../VibeCycleApp';

describe('Friendship Management API Integration Tests', () => {
  let app: VibeCycleApp;
  let server: any;
  let user1Id: string;
  let user2Id: string;

  beforeAll(async () => {
    app = new VibeCycleApp({
      database: { type: 'memory' },
      server: { port: 3002, host: 'localhost' }
    });
    await app.initialize();
    server = app.getApp();

    // Create test users
    const user1Data = {
      name: 'Alice Johnson',
      age: 26,
      location: { latitude: 40.7128, longitude: -74.0060 },
      interests: ['hiking', 'reading'],
      preferences: {
        ageRange: [22, 30],
        maxDistance: 50,
        maxDegreesSeparation: 2,
        requiredInterests: [],
        dealBreakers: []
      }
    };

    const user2Data = {
      name: 'Bob Smith',
      age: 28,
      location: { latitude: 40.7589, longitude: -73.9851 },
      interests: ['music', 'travel'],
      preferences: {
        ageRange: [24, 32],
        maxDistance: 40,
        maxDegreesSeparation: 3,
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
  });

  afterAll(async () => {
    await app.shutdown();
  });

  describe('POST /api/friendships', () => {
    it('should send a friend request successfully', async () => {
      const requestData = {
        fromUserId: user1Id,
        toUserId: user2Id
      };

      const response = await request(server)
        .post('/api/friendships')
        .send(requestData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        fromUserId: user1Id,
        toUserId: user2Id,
        status: 'pending'
      });
      expect(response.body.data.id).toBeDefined();
      expect(response.body.data.createdAt).toBeDefined();
    });

    it('should reject friend request with missing data', async () => {
      const requestData = {
        fromUserId: user1Id
        // Missing toUserId
      };

      const response = await request(server)
        .post('/api/friendships')
        .send(requestData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Missing required fields');
    });

    it('should reject friend request to non-existent user', async () => {
      const requestData = {
        fromUserId: user1Id,
        toUserId: 'non-existent-user'
      };

      const response = await request(server)
        .post('/api/friendships')
        .send(requestData)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });

    it('should reject duplicate friend request', async () => {
      const requestData = {
        fromUserId: user2Id,
        toUserId: user1Id
      };

      const response = await request(server)
        .post('/api/friendships')
        .send(requestData)
        .expect(500); // This will be a database error

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/friendships/:id/accept', () => {
    let friendRequestId: string;

    beforeAll(async () => {
      // Create a new friend request for testing acceptance
      const user3Data = {
        name: 'Charlie Brown',
        age: 24,
        location: { latitude: 41.8781, longitude: -87.6298 },
        interests: ['sports', 'gaming'],
        preferences: {
          ageRange: [20, 28],
          maxDistance: 60,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        }
      };

      const user3Response = await request(server)
        .post('/api/users')
        .send(user3Data);
      const user3Id = user3Response.body.data.id;

      const requestResponse = await request(server)
        .post('/api/friendships')
        .send({
          fromUserId: user3Id,
          toUserId: user1Id
        });

      friendRequestId = requestResponse.body.data.id;
    });

    it('should accept a friend request successfully', async () => {
      const response = await request(server)
        .put(`/api/friendships/${friendRequestId}/accept`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('accepted');
      expect(response.body.message).toBe('Friend request accepted successfully');
    });

    it('should return 404 for non-existent friend request', async () => {
      const response = await request(server)
        .put('/api/friendships/non-existent-id/accept')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Friend request not found');
    });
  });

  describe('PUT /api/friendships/:id/reject', () => {
    let friendRequestId: string;

    beforeAll(async () => {
      // Create a new friend request for testing rejection
      const user4Data = {
        name: 'Diana Prince',
        age: 27,
        location: { latitude: 34.0522, longitude: -118.2437 },
        interests: ['art', 'dancing'],
        preferences: {
          ageRange: [23, 31],
          maxDistance: 45,
          maxDegreesSeparation: 2,
          requiredInterests: [],
          dealBreakers: []
        }
      };

      const user4Response = await request(server)
        .post('/api/users')
        .send(user4Data);
      const user4Id = user4Response.body.data.id;

      const requestResponse = await request(server)
        .post('/api/friendships')
        .send({
          fromUserId: user4Id,
          toUserId: user1Id
        });

      friendRequestId = requestResponse.body.data.id;
    });

    it('should reject a friend request successfully', async () => {
      const response = await request(server)
        .put(`/api/friendships/${friendRequestId}/reject`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('rejected');
      expect(response.body.message).toBe('Friend request rejected successfully');
    });

    it('should return 404 for non-existent friend request', async () => {
      const response = await request(server)
        .put('/api/friendships/non-existent-id/reject')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Friend request not found');
    });
  });

  describe('DELETE /api/friendships/:id', () => {
    let friendshipId: string;

    beforeAll(async () => {
      // Create and accept a friend request to get a friendship
      const user5Data = {
        name: 'Eve Wilson',
        age: 25,
        location: { latitude: 37.7749, longitude: -122.4194 },
        interests: ['cooking', 'yoga'],
        preferences: {
          ageRange: [22, 30],
          maxDistance: 35,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        }
      };

      const user5Response = await request(server)
        .post('/api/users')
        .send(user5Data);
      const user5Id = user5Response.body.data.id;

      const requestResponse = await request(server)
        .post('/api/friendships')
        .send({
          fromUserId: user5Id,
          toUserId: user1Id
        });

      const acceptResponse = await request(server)
        .put(`/api/friendships/${requestResponse.body.data.id}/accept`);

      friendshipId = acceptResponse.body.data.id;
    });

    it('should remove a friendship successfully', async () => {
      const response = await request(server)
        .delete(`/api/friendships/${friendshipId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Friendship removed successfully');
    });

    it('should return 404 for non-existent friendship', async () => {
      const response = await request(server)
        .delete('/api/friendships/non-existent-id')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Friendship not found');
    });
  });
});