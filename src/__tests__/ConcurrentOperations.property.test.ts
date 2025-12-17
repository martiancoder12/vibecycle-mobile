import * as fc from 'fast-check';
import { AdjacencyListGraph } from '../models/SocialGraph';
import { VibeCycleMatchingEngine } from '../models/MatchingEngine';
import { UserProfile } from '../models/UserProfile';

/**
 * Property-based tests for concurrent operation safety
 * **Feature: vibecycle-core, Property 26: Concurrent operation safety**
 * **Validates: Requirements 8.5**
 */

describe('Concurrent Operations Properties', () => {
  /**
   * Property 26: Concurrent operation safety
   * For any set of concurrent operations on the social graph, the system should maintain 
   * data consistency without corruption
   * **Validates: Requirements 8.5**
   */
  test('Property 26: Concurrent graph operations maintain data consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 10, max: 50 }), // Number of users
        fc.integer({ min: 5, max: 20 }), // Number of concurrent operations
        async (userCount, operationCount) => {
          const graph = new AdjacencyListGraph();
          const userIds: string[] = [];

          // Create users
          for (let i = 0; i < userCount; i++) {
            const userId = `user_${i}`;
            userIds.push(userId);
            graph.addUser(userId);
          }

          // Create initial friendships to have some graph structure
          for (let i = 0; i < userCount - 1; i++) {
            const user1 = userIds[i];
            const user2 = userIds[i + 1];
            if (user1 && user2) {
              graph.addFriendship(user1, user2);
            }
          }

          // Record initial state
          const initialUserCount = graph.getUserCount();
          const initialConnections = new Map<string, string[]>();
          for (const userId of userIds) {
            initialConnections.set(userId, graph.getNeighbors(userId));
          }

          // Create concurrent operations
          const operations: Promise<void>[] = [];
          
          for (let i = 0; i < operationCount; i++) {
            const operationType = Math.floor(Math.random() * 4); // 4 types of operations
            
            switch (operationType) {
              case 0: // Add friendship
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2 && user1 !== user2) {
                        graph.addFriendship(user1, user2);
                      }
                      resolve();
                    }, Math.random() * 10); // Random delay up to 10ms
                  })
                );
                break;
                
              case 1: // Remove friendship
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2 && user1 !== user2) {
                        graph.removeFriendship(user1, user2);
                      }
                      resolve();
                    }, Math.random() * 10);
                  })
                );
                break;
                
              case 2: // Calculate degrees of separation
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2) {
                        const degrees = graph.getDegreesOfSeparation(user1, user2);
                        // Verify result is valid
                        expect(typeof degrees).toBe('number');
                      }
                      resolve();
                    }, Math.random() * 10);
                  })
                );
                break;
                
              case 3: // Calculate trust score
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const userIndex = Math.floor(Math.random() * userCount);
                      const userId = userIds[userIndex];
                      
                      if (userId) {
                        const trustScore = graph.calculateTrustScore(userId);
                        // Verify result is valid
                        expect(typeof trustScore).toBe('number');
                        expect(trustScore).toBeGreaterThanOrEqual(0);
                      }
                      resolve();
                    }, Math.random() * 10);
                  })
                );
                break;
            }
          }

          // Execute all operations concurrently
          await Promise.all(operations);

          // Verify data consistency after concurrent operations
          
          // 1. User count should remain the same (no users added/removed)
          expect(graph.getUserCount()).toBe(initialUserCount);
          
          // 2. All users should still exist
          for (const userId of userIds) {
            expect(graph.hasUser(userId)).toBe(true);
          }
          
          // 3. Graph structure should be consistent (bidirectional edges)
          for (const userId of userIds) {
            const neighbors = graph.getNeighbors(userId);
            for (const neighborId of neighbors) {
              const neighborNeighbors = graph.getNeighbors(neighborId);
              expect(neighborNeighbors).toContain(userId);
            }
          }
          
          // 4. No self-loops should exist
          for (const userId of userIds) {
            const neighbors = graph.getNeighbors(userId);
            expect(neighbors).not.toContain(userId);
          }
          
          // 5. Degrees of separation should be consistent
          for (let i = 0; i < Math.min(5, userCount); i++) {
            const user1 = userIds[i];
            const user2 = userIds[(i + 1) % userCount];
            
            if (user1 && user2) {
              const degrees1to2 = graph.getDegreesOfSeparation(user1, user2);
              const degrees2to1 = graph.getDegreesOfSeparation(user2, user1);
              
              // Degrees should be symmetric
              expect(degrees1to2).toBe(degrees2to1);
              
              // Should be valid values
              expect(degrees1to2).toBeGreaterThanOrEqual(-1);
            }
          }
        }
      ),
      { numRuns: 10, timeout: 15000 }
    );
  });

  test('Property 26: Concurrent matching engine operations maintain consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 10, max: 30 }), // Number of users
        fc.integer({ min: 3, max: 10 }), // Number of concurrent operations
        async (userCount, operationCount) => {
          const graph = new AdjacencyListGraph();
          const matchingEngine = new VibeCycleMatchingEngine(graph);
          const userIds: string[] = [];
          const profiles: UserProfile[] = [];

          // Create users and profiles
          for (let i = 0; i < userCount; i++) {
            const userId = `user_${i}`;
            userIds.push(userId);
            
            const profile: UserProfile = {
              id: userId,
              name: `User ${i}`,
              age: 20 + (i % 30),
              location: {
                latitude: 40.7128 + (Math.random() - 0.5) * 0.1,
                longitude: -74.0060 + (Math.random() - 0.5) * 0.1
              },
              interests: [`interest_${i % 5}`, `interest_${(i + 1) % 5}`],
              preferences: {
                ageRange: [18, 50],
                maxDistance: 50,
                maxDegreesSeparation: 3,
                requiredInterests: [],
                dealBreakers: []
              },
              createdAt: new Date(),
              updatedAt: new Date()
            };

            profiles.push(profile);
            matchingEngine.addUserProfile(profile);
          }

          // Add some initial friendships
          for (let i = 0; i < userCount - 1; i++) {
            const user1 = userIds[i];
            const user2 = userIds[i + 1];
            if (user1 && user2) {
              graph.addFriendship(user1, user2);
            }
          }

          // Create concurrent operations on the matching engine
          const operations: Promise<void>[] = [];
          
          for (let i = 0; i < operationCount; i++) {
            const operationType = Math.floor(Math.random() * 3); // 3 types of operations
            
            switch (operationType) {
              case 0: // Generate matches
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const userIndex = Math.floor(Math.random() * userCount);
                      const userId = userIds[userIndex];
                      
                      if (userId) {
                        const matches = matchingEngine.generateMatches(userId, {
                          ageRange: [18, 50],
                          maxDistance: 100,
                          maxDegreesSeparation: 3
                        });
                        
                        // Verify matches are valid
                        expect(Array.isArray(matches)).toBe(true);
                        for (const match of matches) {
                          expect(match.userId).toBeDefined();
                          expect(match.userId).not.toBe(userId); // Should not match with self
                          expect(typeof match.compatibilityScore.total).toBe('number');
                        }
                      }
                      resolve();
                    }, Math.random() * 10);
                  })
                );
                break;
                
              case 1: // Calculate compatibility score
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2 && user1 !== user2) {
                        const score = matchingEngine.calculateCompatibilityScore(user1, user2);
                        
                        // Verify score is valid
                        expect(typeof score.total).toBe('number');
                        expect(score.total).toBeGreaterThanOrEqual(0);
                        expect(score.total).toBeLessThanOrEqual(100);
                        expect(score.breakdown).toBeDefined();
                      }
                      resolve();
                    }, Math.random() * 10);
                  })
                );
                break;
                
              case 2: // Add friendship (affects matching)
                operations.push(
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2 && user1 !== user2) {
                        graph.addFriendship(user1, user2);
                      }
                      resolve();
                    }, Math.random() * 10);
                  })
                );
                break;
            }
          }

          // Execute all operations concurrently
          await Promise.all(operations);

          // Verify system consistency after concurrent operations
          
          // 1. All users should still be in the matching engine
          for (const userId of userIds) {
            expect(graph.hasUser(userId)).toBe(true);
          }
          
          // 2. Compatibility scores should be symmetric and consistent
          for (let i = 0; i < Math.min(3, userCount); i++) {
            const user1 = userIds[i];
            const user2 = userIds[(i + 1) % userCount];
            
            if (user1 && user2) {
              const score1to2 = matchingEngine.calculateCompatibilityScore(user1, user2);
              const score2to1 = matchingEngine.calculateCompatibilityScore(user2, user1);
              
              // Compatibility should be symmetric
              expect(score1to2.total).toBe(score2to1.total);
              
              // Scores should be valid
              expect(score1to2.total).toBeGreaterThanOrEqual(0);
              expect(score1to2.total).toBeLessThanOrEqual(100);
            }
          }
          
          // 3. Match generation should still work correctly
          const testUserId = userIds[0];
          if (testUserId) {
            const matches = matchingEngine.generateMatches(testUserId, {
              ageRange: [18, 50],
              maxDistance: 100,
              maxDegreesSeparation: 3
            });
            
            expect(Array.isArray(matches)).toBe(true);
            // Should not include the user themselves
            for (const match of matches) {
              expect(match.userId).not.toBe(testUserId);
            }
          }
        }
      ),
      { numRuns: 5, timeout: 10000 }
    );
  });

  test('Property 26: Concurrent read operations do not interfere with each other', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 20, max: 50 }), // Number of users
        fc.integer({ min: 10, max: 30 }), // Number of concurrent read operations
        async (userCount, readOperationCount) => {
          const graph = new AdjacencyListGraph();
          const userIds: string[] = [];

          // Create users and a connected graph
          for (let i = 0; i < userCount; i++) {
            const userId = `user_${i}`;
            userIds.push(userId);
            graph.addUser(userId);
          }

          // Create a ring topology for predictable results
          for (let i = 0; i < userCount; i++) {
            const user1 = userIds[i];
            const user2 = userIds[(i + 1) % userCount];
            if (user1 && user2) {
              graph.addFriendship(user1, user2);
            }
          }

          // Perform concurrent read operations
          const readOperations: Promise<any>[] = [];
          const results: any[] = [];
          
          for (let i = 0; i < readOperationCount; i++) {
            const operationType = Math.floor(Math.random() * 4);
            
            switch (operationType) {
              case 0: // Get degrees of separation
                readOperations.push(
                  new Promise<number>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2) {
                        const result = graph.getDegreesOfSeparation(user1, user2);
                        resolve(result);
                      } else {
                        resolve(-1);
                      }
                    }, Math.random() * 5);
                  }).then(result => {
                    results.push({ type: 'degrees', result });
                    return result;
                  })
                );
                break;
                
              case 1: // Get mutual friends
                readOperations.push(
                  new Promise<string[]>((resolve) => {
                    setTimeout(() => {
                      const user1Index = Math.floor(Math.random() * userCount);
                      const user2Index = Math.floor(Math.random() * userCount);
                      const user1 = userIds[user1Index];
                      const user2 = userIds[user2Index];
                      
                      if (user1 && user2) {
                        const result = graph.getMutualFriends(user1, user2);
                        resolve(result);
                      } else {
                        resolve([]);
                      }
                    }, Math.random() * 5);
                  }).then(result => {
                    results.push({ type: 'mutual', result });
                    return result;
                  })
                );
                break;
                
              case 2: // Get neighbors
                readOperations.push(
                  new Promise<string[]>((resolve) => {
                    setTimeout(() => {
                      const userIndex = Math.floor(Math.random() * userCount);
                      const userId = userIds[userIndex];
                      
                      if (userId) {
                        const result = graph.getNeighbors(userId);
                        resolve(result);
                      } else {
                        resolve([]);
                      }
                    }, Math.random() * 5);
                  }).then(result => {
                    results.push({ type: 'neighbors', result });
                    return result;
                  })
                );
                break;
                
              case 3: // Calculate trust score
                readOperations.push(
                  new Promise<number>((resolve) => {
                    setTimeout(() => {
                      const userIndex = Math.floor(Math.random() * userCount);
                      const userId = userIds[userIndex];
                      
                      if (userId) {
                        const result = graph.calculateTrustScore(userId);
                        resolve(result);
                      } else {
                        resolve(0);
                      }
                    }, Math.random() * 5);
                  }).then(result => {
                    results.push({ type: 'trust', result });
                    return result;
                  })
                );
                break;
            }
          }

          // Wait for all read operations to complete
          await Promise.all(readOperations);

          // Verify that all read operations completed successfully
          expect(results.length).toBe(readOperationCount);
          
          // Verify that results are valid
          for (const { type, result } of results) {
            switch (type) {
              case 'degrees':
                expect(typeof result).toBe('number');
                expect(result).toBeGreaterThanOrEqual(-1);
                break;
              case 'mutual':
              case 'neighbors':
                expect(Array.isArray(result)).toBe(true);
                break;
              case 'trust':
                expect(typeof result).toBe('number');
                expect(result).toBeGreaterThanOrEqual(0);
                break;
            }
          }
          
          // Verify graph state is still consistent after all reads
          expect(graph.getUserCount()).toBe(userCount);
          for (const userId of userIds) {
            expect(graph.hasUser(userId)).toBe(true);
          }
        }
      ),
      { numRuns: 5, timeout: 10000 }
    );
  });
});