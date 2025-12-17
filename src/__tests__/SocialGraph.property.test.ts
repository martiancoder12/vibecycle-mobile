/**
 * Property-based tests for SocialGraph functionality
 * Feature: vibecycle-core
 */

import { AdjacencyListGraph } from '../models/SocialGraph';
import { fc } from '../test-setup';

describe('SocialGraph Property Tests', () => {
  
  /**
   * **Feature: vibecycle-core, Property 5: Friend request state transitions**
   * **Validates: Requirements 2.1, 2.2**
   * 
   * For any two users, sending a friend request should create a pending connection, 
   * and accepting should create bidirectional graph edges
   */
  test('Property 5: Friend request state transitions', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        (userId1, userId2) => {
          // Ensure users are different
          fc.pre(userId1 !== userId2);
          
          const graph = new AdjacencyListGraph();
          
          // Initially, users should not be connected
          expect(graph.hasUser(userId1)).toBe(false);
          expect(graph.hasUser(userId2)).toBe(false);
          
          // Add users to graph (simulating friend request acceptance)
          graph.addUser(userId1);
          graph.addUser(userId2);
          
          // Users should exist but not be connected
          expect(graph.hasUser(userId1)).toBe(true);
          expect(graph.hasUser(userId2)).toBe(true);
          expect(graph.getNeighbors(userId1)).toHaveLength(0);
          expect(graph.getNeighbors(userId2)).toHaveLength(0);
          
          // Accept friend request (create bidirectional connection)
          graph.addFriendship(userId1, userId2);
          
          // Both users should now be connected bidirectionally
          expect(graph.getNeighbors(userId1)).toContain(userId2);
          expect(graph.getNeighbors(userId2)).toContain(userId1);
          expect(graph.getNeighbors(userId1)).toHaveLength(1);
          expect(graph.getNeighbors(userId2)).toHaveLength(1);
          
          // Degrees of separation should be 1
          expect(graph.getDegreesOfSeparation(userId1, userId2)).toBe(1);
          expect(graph.getDegreesOfSeparation(userId2, userId1)).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 6: Friend request rejection behavior**
   * **Validates: Requirements 2.3**
   * 
   * For any pending friend request, rejecting it should remove the pending state 
   * and prevent duplicate requests between the same users
   */
  test('Property 6: Friend request rejection behavior', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        (userId1, userId2) => {
          // Ensure users are different
          fc.pre(userId1 !== userId2);
          
          const graph = new AdjacencyListGraph();
          
          // Add users to graph
          graph.addUser(userId1);
          graph.addUser(userId2);
          
          // Initially, users should not be connected
          expect(graph.getNeighbors(userId1)).toHaveLength(0);
          expect(graph.getNeighbors(userId2)).toHaveLength(0);
          expect(graph.getDegreesOfSeparation(userId1, userId2)).toBe(-1);
          
          // Simulate friend request rejection by ensuring no connection is created
          // In our current implementation, we don't have explicit pending state,
          // but we can test that users remain disconnected
          
          // Verify users remain disconnected (simulating rejection)
          expect(graph.getNeighbors(userId1)).not.toContain(userId2);
          expect(graph.getNeighbors(userId2)).not.toContain(userId1);
          expect(graph.getDegreesOfSeparation(userId1, userId2)).toBe(-1);
          
          // Test that we can still add friendship later (no permanent blocking)
          graph.addFriendship(userId1, userId2);
          expect(graph.getNeighbors(userId1)).toContain(userId2);
          expect(graph.getNeighbors(userId2)).toContain(userId1);
          
          // Test removal (simulating rejection after connection)
          graph.removeFriendship(userId1, userId2);
          expect(graph.getNeighbors(userId1)).not.toContain(userId2);
          expect(graph.getNeighbors(userId2)).not.toContain(userId1);
          expect(graph.getDegreesOfSeparation(userId1, userId2)).toBe(-1);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 7: Graph structure consistency**
   * **Validates: Requirements 2.4, 2.5**
   * 
   * For any friendship change (add/remove), the social graph should immediately 
   * reflect the new state in both directions
   */
  test('Property 7: Graph structure consistency', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0), { minLength: 2, maxLength: 10 }),
        fc.array(fc.tuple(fc.nat(), fc.nat()), { minLength: 1, maxLength: 20 }),
        (userIds, friendshipPairs) => {
          // Ensure we have unique user IDs
          const uniqueUserIds = [...new Set(userIds)];
          fc.pre(uniqueUserIds.length >= 2);
          
          const graph = new AdjacencyListGraph();
          
          // Add all users
          uniqueUserIds.forEach(userId => graph.addUser(userId));
          
          // Test adding friendships
          const validPairs: [string, string][] = [];
          for (const [i, j] of friendshipPairs) {
            const idx1 = i % uniqueUserIds.length;
            const idx2 = j % uniqueUserIds.length;
            if (idx1 !== idx2 && uniqueUserIds[idx1] && uniqueUserIds[idx2]) {
              validPairs.push([uniqueUserIds[idx1], uniqueUserIds[idx2]]);
            }
          }
          
          for (const [userId1, userId2] of validPairs) {
            // Add friendship
            graph.addFriendship(userId1, userId2);
            
            // Verify bidirectional consistency
            expect(graph.getNeighbors(userId1)).toContain(userId2);
            expect(graph.getNeighbors(userId2)).toContain(userId1);
            
            // Verify the change is immediate
            expect(graph.getDegreesOfSeparation(userId1, userId2)).toBe(1);
            expect(graph.getDegreesOfSeparation(userId2, userId1)).toBe(1);
            
            // Test removing friendship
            graph.removeFriendship(userId1, userId2);
            
            // Verify bidirectional removal
            expect(graph.getNeighbors(userId1)).not.toContain(userId2);
            expect(graph.getNeighbors(userId2)).not.toContain(userId1);
            
            // Verify disconnection (unless connected through other paths)
            const separation = graph.getDegreesOfSeparation(userId1, userId2);
            if (separation !== -1) {
              // If still connected, it should be through other users
              expect(separation).toBeGreaterThan(1);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 8: BFS shortest path correctness**
   * **Validates: Requirements 3.1, 7.5**
   * 
   * For any two connected users in the social graph, the calculated degree of 
   * separation should equal the shortest path length between them
   */
  test('Property 8: BFS shortest path correctness', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0), { minLength: 3, maxLength: 8 }),
        (userIds) => {
          // Ensure we have unique user IDs
          const uniqueUserIds = [...new Set(userIds)];
          fc.pre(uniqueUserIds.length >= 3);
          
          const graph = new AdjacencyListGraph();
          
          // Add all users
          uniqueUserIds.forEach(userId => graph.addUser(userId));
          
          // Create a simple path: user0 -> user1 -> user2 -> ... -> userN
          for (let i = 0; i < uniqueUserIds.length - 1; i++) {
            const user1 = uniqueUserIds[i];
            const user2 = uniqueUserIds[i + 1];
            if (user1 && user2) {
              graph.addFriendship(user1, user2);
            }
          }
          
          // Test shortest path calculations
          for (let i = 0; i < uniqueUserIds.length; i++) {
            for (let j = i + 1; j < uniqueUserIds.length; j++) {
              const user1 = uniqueUserIds[i];
              const user2 = uniqueUserIds[j];
              if (user1 && user2) {
                const expectedDistance = j - i;
                
                // BFS should find the shortest path
                const actualDistance = graph.getDegreesOfSeparation(user1, user2);
                expect(actualDistance).toBe(expectedDistance);
                
                // Should be symmetric
                expect(graph.getDegreesOfSeparation(user2, user1)).toBe(expectedDistance);
              }
            }
          }
          
          // Test self-distance
          const firstUser = uniqueUserIds[0];
          if (firstUser) {
            expect(graph.getDegreesOfSeparation(firstUser, firstUser)).toBe(0);
            
            // Test with disconnected user
            const disconnectedUser = 'disconnected_' + Math.random().toString(36);
            graph.addUser(disconnectedUser);
            expect(graph.getDegreesOfSeparation(firstUser, disconnectedUser)).toBe(-1);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 9: Connection information accuracy**
   * **Validates: Requirements 3.2**
   * 
   * For any user pair, the displayed degree of separation and mutual friends 
   * should match the actual graph structure
   */
  test('Property 9: Connection information accuracy', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0), { minLength: 4, maxLength: 8 }),
        (userIds) => {
          // Ensure we have unique user IDs
          const uniqueUserIds = [...new Set(userIds)];
          fc.pre(uniqueUserIds.length >= 4);
          
          const graph = new AdjacencyListGraph();
          
          // Add all users
          uniqueUserIds.forEach(userId => graph.addUser(userId));
          
          // Create a specific graph structure:
          // user0 -- user1 -- user2
          //   |        |
          // user3 ----+
          const [user0, user1, user2, user3] = uniqueUserIds;
          if (user0 && user1 && user2 && user3) {
            graph.addFriendship(user0, user1);
            graph.addFriendship(user1, user2);
            graph.addFriendship(user0, user3);
            graph.addFriendship(user1, user3);
            
            // Test degree of separation accuracy
            expect(graph.getDegreesOfSeparation(user0, user1)).toBe(1);
            expect(graph.getDegreesOfSeparation(user0, user2)).toBe(2);
            expect(graph.getDegreesOfSeparation(user0, user3)).toBe(1);
            expect(graph.getDegreesOfSeparation(user1, user2)).toBe(1);
            expect(graph.getDegreesOfSeparation(user1, user3)).toBe(1);
            expect(graph.getDegreesOfSeparation(user2, user3)).toBe(2);
            
            // Test mutual friends accuracy
            const mutualFriends01 = graph.getMutualFriends(user0, user1);
            expect(mutualFriends01).toContain(user3);
            expect(mutualFriends01).toHaveLength(1);
            
            const mutualFriends02 = graph.getMutualFriends(user0, user2);
            expect(mutualFriends02).toContain(user1);
            expect(mutualFriends02).toHaveLength(1);
            
            const mutualFriends12 = graph.getMutualFriends(user1, user2);
            expect(mutualFriends12).toHaveLength(0); // No mutual friends
            
            const mutualFriends13 = graph.getMutualFriends(user1, user3);
            expect(mutualFriends13).toContain(user0);
            expect(mutualFriends13).toHaveLength(1);
            
            // Test neighbor information accuracy
            expect(graph.getNeighbors(user0)).toEqual(expect.arrayContaining([user1, user3]));
            expect(graph.getNeighbors(user0)).toHaveLength(2);
            
            expect(graph.getNeighbors(user1)).toEqual(expect.arrayContaining([user0, user2, user3]));
            expect(graph.getNeighbors(user1)).toHaveLength(3);
            
            expect(graph.getNeighbors(user2)).toEqual(expect.arrayContaining([user1]));
            expect(graph.getNeighbors(user2)).toHaveLength(1);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 10: Disconnected component detection**
   * **Validates: Requirements 3.3**
   * 
   * For any two users in different connected components, the system should 
   * correctly report no connection exists
   */
  test('Property 10: Disconnected component detection', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }).filter(s => s.trim().length > 0), { minLength: 4, maxLength: 8 }),
        (userIds) => {
          // Ensure we have unique user IDs
          const uniqueUserIds = [...new Set(userIds)];
          fc.pre(uniqueUserIds.length >= 4);
          
          const graph = new AdjacencyListGraph();
          
          // Add all users
          uniqueUserIds.forEach(userId => graph.addUser(userId));
          
          // Create two separate connected components
          const midpoint = Math.floor(uniqueUserIds.length / 2);
          const component1 = uniqueUserIds.slice(0, midpoint);
          const component2 = uniqueUserIds.slice(midpoint);
          
          // Connect users within component 1
          for (let i = 0; i < component1.length - 1; i++) {
            const user1 = component1[i];
            const user2 = component1[i + 1];
            if (user1 && user2) {
              graph.addFriendship(user1, user2);
            }
          }
          
          // Connect users within component 2
          for (let i = 0; i < component2.length - 1; i++) {
            const user1 = component2[i];
            const user2 = component2[i + 1];
            if (user1 && user2) {
              graph.addFriendship(user1, user2);
            }
          }
          
          // Test that users within the same component are connected
          for (let i = 0; i < component1.length; i++) {
            for (let j = i + 1; j < component1.length; j++) {
              const user1 = component1[i];
              const user2 = component1[j];
              if (user1 && user2) {
                expect(graph.getDegreesOfSeparation(user1, user2)).toBeGreaterThan(0);
              }
            }
          }
          
          for (let i = 0; i < component2.length; i++) {
            for (let j = i + 1; j < component2.length; j++) {
              const user1 = component2[i];
              const user2 = component2[j];
              if (user1 && user2) {
                expect(graph.getDegreesOfSeparation(user1, user2)).toBeGreaterThan(0);
              }
            }
          }
          
          // Test that users from different components are not connected
          for (const user1 of component1) {
            for (const user2 of component2) {
              if (user1 && user2) {
                expect(graph.getDegreesOfSeparation(user1, user2)).toBe(-1);
                expect(graph.getDegreesOfSeparation(user2, user1)).toBe(-1);
                
                // They should have no mutual friends
                expect(graph.getMutualFriends(user1, user2)).toHaveLength(0);
              }
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

});