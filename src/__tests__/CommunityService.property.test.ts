/**
 * Property-based tests for CommunityService functionality
 * **Feature: vibecycle-core**
 */

import { fc } from '../test-setup';
import { CommunityService } from '../services/CommunityService';
import { AdjacencyListGraph } from '../models/SocialGraph';
import { VibeCycleMatchingEngine } from '../models/MatchingEngine';
import { UserProfile } from '../models/UserProfile';

describe('CommunityService Property Tests', () => {

  /**
   * **Feature: vibecycle-core, Property 16: Interest-based community grouping**
   * **Validates: Requirements 5.1**
   * 
   * For any users sharing interests, they should be automatically grouped into 
   * the same interest-based communities
   */
  test('Property 16: Interest-based community grouping', () => {
    // Generator for user profiles with shared interests
    const userProfilesGen = fc.array(
      fc.record({
        id: fc.string({ minLength: 1, maxLength: 20 }),
        name: fc.string({ minLength: 1, maxLength: 100 }),
        age: fc.integer({ min: 18, max: 100 }),
        location: fc.record({
          latitude: fc.double({ min: -90, max: 90 }),
          longitude: fc.double({ min: -180, max: 180 })
        }),
        interests: fc.array(
          fc.constantFrom('music', 'sports', 'travel', 'cooking', 'reading', 'gaming', 'art', 'fitness'),
          { minLength: 1, maxLength: 5 }
        ),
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
        createdAt: fc.constant(new Date()),
        updatedAt: fc.constant(new Date())
      }),
      { minLength: 2, maxLength: 20 }
    ).map(profiles => {
      // Ensure unique IDs
      const uniqueProfiles = profiles.map((profile, index) => ({
        ...profile,
        id: `user_${index}`
      }));
      return uniqueProfiles;
    });

    fc.assert(
      fc.property(userProfilesGen, (userProfiles) => {
        const socialGraph = new AdjacencyListGraph();
        const matchingEngine = new VibeCycleMatchingEngine(socialGraph);
        const communityService = new CommunityService(socialGraph, matchingEngine);

        // Add user profiles to matching engine
        for (const profile of userProfiles) {
          matchingEngine.addUserProfile(profile);
        }

        // Create interest communities
        communityService.createInterestCommunities(userProfiles);

        // Verify that users sharing interests are in the same communities
        const interestGroups = new Map<string, Set<string>>();
        
        // Group users by interests
        for (const profile of userProfiles) {
          for (const interest of profile.interests) {
            if (!interestGroups.has(interest)) {
              interestGroups.set(interest, new Set());
            }
            interestGroups.get(interest)!.add(profile.id);
          }
        }

        // Check each interest group
        for (const [interest, expectedUserIds] of interestGroups) {
          if (expectedUserIds.size > 1) { // Only interests with multiple users should have communities
            const community = communityService.getCommunityByInterest(interest);
            
            // Community should exist
            expect(community).toBeDefined();
            
            if (community) {
              // All users with this interest should be in the community
              for (const userId of expectedUserIds) {
                expect(community.members.has(userId)).toBe(true);
              }
              
              // Community member count should match
              expect(community.memberCount).toBe(expectedUserIds.size);
              expect(community.members.size).toBe(expectedUserIds.size);
              
              // Community name should match interest
              expect(community.name).toBe(interest);
            }
          }
        }

        // Verify multi-community membership
        for (const profile of userProfiles) {
          const userCommunities = communityService.getUserCommunities(profile.id);
          // Use Set to remove duplicates from interests
          const uniqueInterests = [...new Set(profile.interests)];
          const expectedCommunityCount = uniqueInterests.filter(interest => {
            const group = interestGroups.get(interest);
            return group && group.size > 1;
          }).length;
          
          expect(userCommunities.length).toBe(expectedCommunityCount);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 17: Community-based match filtering**
   * **Validates: Requirements 5.2**
   * 
   * For any interest community and compatibility criteria, browsing should return 
   * all and only users in that community who meet the criteria
   */
  test('Property 17: Community-based match filtering', () => {
    // Generator for test scenario with users and filters
    const testScenarioGen = fc.record({
      userProfiles: fc.array(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }),
          name: fc.string({ minLength: 1, maxLength: 100 }),
          age: fc.integer({ min: 18, max: 100 }),
          location: fc.record({
            latitude: fc.double({ min: -90, max: 90 }),
            longitude: fc.double({ min: -180, max: 180 })
          }),
          interests: fc.array(
            fc.constantFrom('music', 'sports', 'travel', 'cooking', 'reading'),
            { minLength: 1, maxLength: 3 }
          ),
          preferences: fc.record({
            ageRange: fc.tuple(
              fc.integer({ min: 18, max: 99 }),
              fc.integer({ min: 19, max: 100 })
            ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
            maxDistance: fc.double({ min: 0, max: 10000 }),
            maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
            requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 3 }),
            dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 3 })
          }),
          createdAt: fc.constant(new Date()),
          updatedAt: fc.constant(new Date())
        }),
        { minLength: 3, maxLength: 15 }
      ).map(profiles => {
        // Ensure unique IDs
        return profiles.map((profile, index) => ({
          ...profile,
          id: `user_${index}`
        }));
      }),
      targetInterest: fc.constantFrom('music', 'sports', 'travel', 'cooking', 'reading'),
      filters: fc.record({
        ageRange: fc.option(fc.tuple(
          fc.integer({ min: 18, max: 99 }),
          fc.integer({ min: 19, max: 100 })
        ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>, { nil: undefined }),
        maxDistance: fc.option(fc.double({ min: 0, max: 10000 }), { nil: undefined }),
        maxDegreesSeparation: fc.option(fc.integer({ min: 1, max: 3 }), { nil: undefined })
      })
    });

    fc.assert(
      fc.property(testScenarioGen, ({ userProfiles, targetInterest, filters }) => {
        const socialGraph = new AdjacencyListGraph();
        const matchingEngine = new VibeCycleMatchingEngine(socialGraph);
        const communityService = new CommunityService(socialGraph, matchingEngine);

        // Add user profiles to matching engine
        for (const profile of userProfiles) {
          matchingEngine.addUserProfile(profile);
        }

        // Create some friendships to make the graph connected
        for (let i = 0; i < userProfiles.length - 1; i++) {
          const currentUser = userProfiles[i];
          const nextUser = userProfiles[i + 1];
          if (currentUser && nextUser) {
            socialGraph.addFriendship(currentUser.id, nextUser.id);
          }
        }

        // Create interest communities
        communityService.createInterestCommunities(userProfiles);

        // Find users who should be in the target interest community
        const usersWithTargetInterest = userProfiles.filter(profile => 
          profile.interests.includes(targetInterest)
        );

        if (usersWithTargetInterest.length < 2) {
          // Skip if not enough users for community
          return true;
        }

        // Pick a user to browse from (must have the target interest)
        const browsingUser = usersWithTargetInterest[0];
        if (!browsingUser) {
          return true; // Skip if no browsing user
        }
        
        // Browse community matches
        const communityFilters: any = {
          interestName: targetInterest
        };
        
        if (filters.ageRange) {
          communityFilters.ageRange = filters.ageRange;
        }
        if (filters.maxDistance !== undefined) {
          communityFilters.maxDistance = filters.maxDistance;
        }
        if (filters.maxDegreesSeparation !== undefined) {
          communityFilters.maxDegreesSeparation = filters.maxDegreesSeparation;
        }
        
        const matches = communityService.browseCommunityMatches(browsingUser.id, communityFilters);

        // Verify all matches are from the target community
        for (const match of matches) {
          const matchedUser = userProfiles.find(p => p.id === match.userId);
          expect(matchedUser).toBeDefined();
          expect(matchedUser!.interests).toContain(targetInterest);
          expect(match.communityName).toBe(targetInterest);
        }

        // Verify matches meet filter criteria
        for (const match of matches) {
          const matchedUser = userProfiles.find(p => p.id === match.userId);
          expect(matchedUser).toBeDefined();

          // Age filter
          if (filters.ageRange) {
            const [minAge, maxAge] = filters.ageRange;
            expect(matchedUser!.age).toBeGreaterThanOrEqual(minAge);
            expect(matchedUser!.age).toBeLessThanOrEqual(maxAge);
          }

          // Degrees of separation filter
          if (filters.maxDegreesSeparation !== undefined) {
            expect(match.degreesOfSeparation).toBeLessThanOrEqual(filters.maxDegreesSeparation);
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 18: Community social proximity accuracy**
   * **Validates: Requirements 5.3**
   * 
   * For any users within an interest community, the displayed social proximity should 
   * accurately reflect their connections within that group
   */
  test('Property 18: Community social proximity accuracy', () => {
    // Generator for connected users in a community
    const communityScenarioGen = fc.record({
      userProfiles: fc.array(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }),
          name: fc.string({ minLength: 1, maxLength: 100 }),
          age: fc.integer({ min: 18, max: 100 }),
          location: fc.record({
            latitude: fc.double({ min: -90, max: 90 }),
            longitude: fc.double({ min: -180, max: 180 })
          }),
          interests: fc.constant(['music']), // All users share 'music' interest
          preferences: fc.record({
            ageRange: fc.tuple(
              fc.integer({ min: 18, max: 99 }),
              fc.integer({ min: 19, max: 100 })
            ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
            maxDistance: fc.double({ min: 0, max: 10000 }),
            maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
            requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 3 }),
            dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 3 })
          }),
          createdAt: fc.constant(new Date()),
          updatedAt: fc.constant(new Date())
        }),
        { minLength: 3, maxLength: 8 }
      ).map(profiles => {
        // Ensure unique IDs
        return profiles.map((profile, index) => ({
          ...profile,
          id: `user_${index}`
        }));
      }),
      friendshipPairs: fc.array(
        fc.tuple(fc.nat(), fc.nat()).filter(([a, b]) => a !== b),
        { minLength: 1, maxLength: 10 }
      )
    });

    fc.assert(
      fc.property(communityScenarioGen, ({ userProfiles, friendshipPairs }) => {
        const socialGraph = new AdjacencyListGraph();
        const matchingEngine = new VibeCycleMatchingEngine(socialGraph);
        const communityService = new CommunityService(socialGraph, matchingEngine);

        // Add user profiles to matching engine
        for (const profile of userProfiles) {
          matchingEngine.addUserProfile(profile);
        }

        // Add friendships based on generated pairs
        for (const [indexA, indexB] of friendshipPairs) {
          const userA = userProfiles[indexA % userProfiles.length];
          const userB = userProfiles[indexB % userProfiles.length];
          if (userA && userB && userA.id !== userB.id) {
            socialGraph.addFriendship(userA.id, userB.id);
          }
        }

        // Create interest communities
        communityService.createInterestCommunities(userProfiles);

        const musicCommunity = communityService.getCommunityByInterest('music');
        expect(musicCommunity).toBeDefined();

        if (musicCommunity && userProfiles.length >= 2) {
          // Test social proximity calculation between pairs of users
          for (let i = 0; i < userProfiles.length - 1; i++) {
            for (let j = i + 1; j < userProfiles.length; j++) {
              const user1 = userProfiles[i];
              const user2 = userProfiles[j];

              if (!user1 || !user2) {
                continue;
              }

              const socialProximity = communityService.calculateSocialProximityInCommunity(
                user1.id, 
                user2.id, 
                musicCommunity.id
              );

              // Verify proximity is a valid score (0-100)
              expect(socialProximity).toBeGreaterThanOrEqual(0);
              expect(socialProximity).toBeLessThanOrEqual(100);

              // Get actual graph metrics for comparison
              const degrees = socialGraph.getDegreesOfSeparation(user1.id, user2.id);
              const mutualFriends = socialGraph.getMutualFriends(user1.id, user2.id);

              // If users are connected, proximity should be > 0
              if (degrees !== -1 && degrees <= 3) {
                expect(socialProximity).toBeGreaterThan(0);
              }

              // If users have mutual friends in the community, proximity should reflect this
              const mutualFriendsInCommunity = mutualFriends.filter(friendId => 
                musicCommunity.members.has(friendId)
              );

              if (mutualFriendsInCommunity.length > 0) {
                expect(socialProximity).toBeGreaterThan(0);
              }

              // Direct friends should have higher proximity than indirect connections
              if (degrees === 1) {
                expect(socialProximity).toBeGreaterThanOrEqual(80); // Should be high for direct connections
              }
            }
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 19: Multi-community membership**
   * **Validates: Requirements 5.4**
   * 
   * For any user with multiple interests, they should appear in all relevant 
   * communities they belong to
   */
  test('Property 19: Multi-community membership', () => {
    // Generator for users with multiple interests
    const multiInterestUsersGen = fc.array(
      fc.record({
        id: fc.string({ minLength: 1, maxLength: 20 }),
        name: fc.string({ minLength: 1, maxLength: 100 }),
        age: fc.integer({ min: 18, max: 100 }),
        location: fc.record({
          latitude: fc.double({ min: -90, max: 90 }),
          longitude: fc.double({ min: -180, max: 180 })
        }),
        interests: fc.array(
          fc.constantFrom('music', 'sports', 'travel', 'cooking', 'reading', 'gaming', 'art'),
          { minLength: 2, maxLength: 5 } // Ensure multiple interests
        ),
        preferences: fc.record({
          ageRange: fc.tuple(
            fc.integer({ min: 18, max: 99 }),
            fc.integer({ min: 19, max: 100 })
          ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
          maxDistance: fc.double({ min: 0, max: 10000 }),
          maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
          requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 3 }),
          dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 3 })
        }),
        createdAt: fc.constant(new Date()),
        updatedAt: fc.constant(new Date())
      }),
      { minLength: 3, maxLength: 12 }
    ).map(profiles => {
      // Ensure unique IDs and that interests are shared across users
      return profiles.map((profile, index) => ({
        ...profile,
        id: `user_${index}`,
        // Ensure some overlap in interests to create communities
        interests: index === 0 ? ['music', 'sports'] : 
                  index === 1 ? ['music', 'travel'] :
                  index === 2 ? ['sports', 'cooking'] :
                  profile.interests
      }));
    });

    fc.assert(
      fc.property(multiInterestUsersGen, (userProfiles) => {
        const socialGraph = new AdjacencyListGraph();
        const matchingEngine = new VibeCycleMatchingEngine(socialGraph);
        const communityService = new CommunityService(socialGraph, matchingEngine);

        // Add user profiles to matching engine
        for (const profile of userProfiles) {
          matchingEngine.addUserProfile(profile);
        }

        // Create interest communities
        communityService.createInterestCommunities(userProfiles);

        // For each user, verify they appear in all relevant communities
        for (const profile of userProfiles) {
          const userCommunities = communityService.getUserCommunities(profile.id);
          
          // Count how many users have each interest (need to count unique users per interest)
          const interestCounts = new Map<string, Set<string>>();
          for (const otherProfile of userProfiles) {
            const uniqueInterests = [...new Set(otherProfile.interests)];
            for (const interest of uniqueInterests) {
              if (!interestCounts.has(interest)) {
                interestCounts.set(interest, new Set());
              }
              interestCounts.get(interest)!.add(otherProfile.id);
            }
          }

          // Use Set to remove duplicates from interests
          const uniqueInterests = [...new Set(profile.interests)];
          const expectedCommunityInterests = uniqueInterests.filter(interest => {
            const usersWithInterest = interestCounts.get(interest);
            return usersWithInterest && usersWithInterest.size > 1;
          });

          // User should be in communities for all their interests that have communities
          expect(userCommunities.length).toBe(expectedCommunityInterests.length);

          // Verify user is actually in each expected community
          for (const interest of expectedCommunityInterests) {
            const community = communityService.getCommunityByInterest(interest);
            expect(community).toBeDefined();
            expect(community!.members.has(profile.id)).toBe(true);
            
            // Verify this community is in the user's community list
            const userHasCommunity = userCommunities.some(uc => uc.id === community!.id);
            expect(userHasCommunity).toBe(true);
          }

          // Verify each community the user is in corresponds to one of their interests
          for (const community of userCommunities) {
            expect(uniqueInterests).toContain(community.name);
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });
});