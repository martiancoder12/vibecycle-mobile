/**
 * Integration tests for API endpoints
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5
 */

import request from 'supertest';
import { VibeCycleApp } from '../VibeCycleApp';
import { UserProfile } from '../models/UserProfile';

describe('User Management API Integration Tests', () => {
  let app: VibeCycleApp;
  let server: any;

  beforeAll(async () => {
    app = new VibeCycleApp({
      database: { type: 'memory' },
      server: { port: 3001, host: 'localhost' }
    });
    await app.initialize();
    server = app.getApp();
  });

  afterAll(async () => {
    await app.shutdown();
  });

  describe('POST /api/users', () => {
    it('should create a new user profile with valid data', async () => {
      const validUserData = {
        name: 'John Doe',
        age: 25,
        location: {
          latitude: 40.7128,
          longitude: -74.0060
        },
        interests: ['hiking', 'reading', 'cooking'],
        preferences: {
          ageRange: [22, 30],
          maxDistance: 50,
          maxDegreesSeparation: 2,
          requiredInterests: ['hiking'],
          dealBreakers: ['smoking']
        }
      };

      const response = await request(server)
        .post('/api/users')
        .send(validUserData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        name: validUserData.name,
        age: validUserData.age,
        location: validUserData.location,
        interests: validUserData.interests
      });
      expect(response.body.data.id).toBeDefined();
      expect(response.body.data.createdAt).toBeDefined();
      expect(response.body.data.updatedAt).toBeDefined();
    });

    it('should reject user creation with invalid data', async () => {
      const invalidUserData = {
        name: '',
        age: 15, // Too young
        location: {
          latitude: 200, // Invalid latitude
          longitude: -74.0060
        },
        interests: 'not-an-array', // Should be array
        preferences: null // Should be object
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
  });

  describe('GET /api/users/:id', () => {
    let createdUserId: string;

    beforeAll(async () => {
      const validUserData = {
        name: 'Jane Smith',
        age: 28,
        location: {
          latitude: 40.7589,
          longitude: -73.9851
        },
        interests: ['yoga', 'photography'],
        preferences: {
          ageRange: [25, 35],
          maxDistance: 30,
          maxDegreesSeparation: 3,
          requiredInterests: [],
          dealBreakers: []
        }
      };

      const response = await request(server)
        .post('/api/users')
        .send(validUserData);

      createdUserId = response.body.data.id;
    });

    it('should retrieve user profile by ID', async () => {
      const response = await request(server)
        .get(`/api/users/${createdUserId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(createdUserId);
      expect(response.body.data.name).toBe('Jane Smith');
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(server)
        .get('/api/users/non-existent-id')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });
  });

  describe('PUT /api/users/:id', () => {
    let createdUserId: string;

    beforeAll(async () => {
      const validUserData = {
        name: 'Bob Johnson',
        age: 30,
        location: {
          latitude: 34.0522,
          longitude: -118.2437
        },
        interests: ['music', 'travel'],
        preferences: {
          ageRange: [25, 35],
          maxDistance: 25,
          maxDegreesSeparation: 2,
          requiredInterests: ['music'],
          dealBreakers: []
        }
      };

      const response = await request(server)
        .post('/api/users')
        .send(validUserData);

      createdUserId = response.body.data.id;
    });

    it('should update user profile with valid data', async () => {
      const updateData = {
        name: 'Robert Johnson',
        interests: ['music', 'travel', 'cooking']
      };

      const response = await request(server)
        .put(`/api/users/${createdUserId}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Robert Johnson');
      expect(response.body.data.interests).toEqual(['music', 'travel', 'cooking']);
    });

    it('should return 404 for non-existent user update', async () => {
      const updateData = { name: 'New Name' };

      const response = await request(server)
        .put('/api/users/non-existent-id')
        .send(updateData)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('User not found');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(server)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.ready).toBe(true);
    });
  });
});