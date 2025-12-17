/**
 * Basic setup verification tests
 */

import { AdjacencyListGraph } from '../models/SocialGraph';
import { UserProfileValidator } from '../models/UserProfile';
import { VibeCycleMatchingEngine } from '../models/MatchingEngine';
import { fc } from '../test-setup';

describe('VibeCycle Core Setup', () => {
  test('should create social graph instance', () => {
    const graph = new AdjacencyListGraph();
    expect(graph).toBeDefined();
    expect(graph.getUserCount()).toBe(0);
  });

  test('should validate user profile correctly', () => {
    const validProfile = {
      id: 'user1',
      name: 'John Doe',
      age: 25,
      location: { latitude: 40.7128, longitude: -74.0060 },
      interests: ['hiking', 'reading'],
      preferences: {
        ageRange: [22, 30] as [number, number],
        maxDistance: 50,
        maxDegreesSeparation: 2,
        requiredInterests: [],
        dealBreakers: []
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = UserProfileValidator.validateProfile(validProfile);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('should create matching engine instance', () => {
    const graph = new AdjacencyListGraph();
    const engine = new VibeCycleMatchingEngine(graph);
    expect(engine).toBeDefined();
  });

  test('fast-check integration works', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100 }), (num) => {
        return num > 0 && num <= 100;
      })
    );
  });
});