/**
 * Property-based tests for UserProfile functionality
 * **Feature: vibecycle-core**
 */

import { fc } from '../test-setup';
import { UserService } from '../services/UserService';
import { MockDatabaseConnection } from '../repositories/DatabaseConnection';

describe('UserProfile Property Tests', () => {

  /**
   * **Feature: vibecycle-core, Property 1: Profile data round-trip consistency**
   * **Validates: Requirements 1.1, 1.5**
   * 
   * For any valid user profile data, storing it to the system and then retrieving it 
   * should return equivalent data with all fields preserved
   */
  test('Property 1: Profile data round-trip consistency', async () => {
    const mockDb = new MockDatabaseConnection();
    await mockDb.connect();
    const userService = new UserService(mockDb);
    // Generator for valid user profiles
    const validUserProfileGen = fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      age: fc.integer({ min: 18, max: 100 }),
      location: fc.record({
        latitude: fc.double({ min: -90, max: 90 }),
        longitude: fc.double({ min: -180, max: 180 })
      }),
      interests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { minLength: 0, maxLength: 20 }),
      preferences: fc.record({
        ageRange: fc.tuple(
          fc.integer({ min: 18, max: 99 }),
          fc.integer({ min: 19, max: 100 })
        ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
        maxDistance: fc.double({ min: 0, max: 10000 }),
        maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
        requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 }),
        dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 })
      })
    });

    fc.assert(
      fc.asyncProperty(validUserProfileGen, async (profileData) => {
        // Store the profile
        const createdProfile = await userService.createUserProfile(profileData);
        
        // Retrieve the profile
        const retrievedProfile = await userService.getUserProfile(createdProfile.id);
        
        // Verify round-trip consistency
        expect(retrievedProfile).not.toBeNull();
        expect(retrievedProfile!.name).toBe(profileData.name);
        expect(retrievedProfile!.age).toBe(profileData.age);
        expect(retrievedProfile!.location.latitude).toBeCloseTo(profileData.location.latitude, 6);
        expect(retrievedProfile!.location.longitude).toBeCloseTo(profileData.location.longitude, 6);
        expect(retrievedProfile!.interests).toEqual(profileData.interests);
        expect(retrievedProfile!.preferences).toEqual(profileData.preferences);
        
        // Verify system-generated fields are present
        expect(retrievedProfile!.id).toBeDefined();
        expect(retrievedProfile!.createdAt).toBeInstanceOf(Date);
        expect(retrievedProfile!.updatedAt).toBeInstanceOf(Date);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 2: Input validation correctness**
   * **Validates: Requirements 1.2**
   * 
   * For any profile update data, the system should accept it if and only if 
   * all required fields are present and properly formatted
   */
  test('Property 2: Input validation correctness', async () => {
    const mockDb = new MockDatabaseConnection();
    await mockDb.connect();
    const userService = new UserService(mockDb);
    // Generator for invalid user profiles (missing required fields or invalid values)
    const invalidUserProfileGen = fc.oneof(
      // Missing name
      fc.record({
        name: fc.constant(''),
        age: fc.integer({ min: 18, max: 100 }),
        location: fc.record({
          latitude: fc.double({ min: -90, max: 90 }),
          longitude: fc.double({ min: -180, max: 180 })
        }),
        interests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
        preferences: fc.record({
          ageRange: fc.tuple(
            fc.integer({ min: 18, max: 99 }),
            fc.integer({ min: 19, max: 100 })
          ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
          maxDistance: fc.double({ min: 0, max: 10000 }),
          maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
          requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
          dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }))
        })
      }),
      // Invalid age (too young)
      fc.record({
        name: fc.string({ minLength: 1, maxLength: 100 }),
        age: fc.integer({ min: 1, max: 17 }),
        location: fc.record({
          latitude: fc.double({ min: -90, max: 90 }),
          longitude: fc.double({ min: -180, max: 180 })
        }),
        interests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
        preferences: fc.record({
          ageRange: fc.tuple(
            fc.integer({ min: 18, max: 99 }),
            fc.integer({ min: 19, max: 100 })
          ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
          maxDistance: fc.double({ min: 0, max: 10000 }),
          maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
          requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
          dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }))
        })
      }),
      // Invalid age (too old)
      fc.record({
        name: fc.string({ minLength: 1, maxLength: 100 }),
        age: fc.integer({ min: 101, max: 150 }),
        location: fc.record({
          latitude: fc.double({ min: -90, max: 90 }),
          longitude: fc.double({ min: -180, max: 180 })
        }),
        interests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
        preferences: fc.record({
          ageRange: fc.tuple(
            fc.integer({ min: 18, max: 99 }),
            fc.integer({ min: 19, max: 100 })
          ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
          maxDistance: fc.double({ min: 0, max: 10000 }),
          maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
          requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
          dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }))
        })
      }),
      // Invalid latitude
      fc.record({
        name: fc.string({ minLength: 1, maxLength: 100 }),
        age: fc.integer({ min: 18, max: 100 }),
        location: fc.record({
          latitude: fc.double({ min: -180, max: -91 }),
          longitude: fc.double({ min: -180, max: 180 })
        }),
        interests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
        preferences: fc.record({
          ageRange: fc.tuple(
            fc.integer({ min: 18, max: 99 }),
            fc.integer({ min: 19, max: 100 })
          ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
          maxDistance: fc.double({ min: 0, max: 10000 }),
          maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
          requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 })),
          dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }))
        })
      })
    );

    fc.assert(
      fc.asyncProperty(invalidUserProfileGen, async (invalidProfileData) => {
        // Attempt to create profile with invalid data
        try {
          await userService.createUserProfile(invalidProfileData);
          // If we reach here, the validation failed to catch invalid data
          return false;
        } catch (error) {
          // Validation should reject invalid data
          expect(error).toBeInstanceOf(Error);
          return true;
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 3: Geographic data acceptance**
   * **Validates: Requirements 1.3**
   * 
   * For any valid geographic coordinates and radius values, the system should 
   * store and retrieve them accurately
   */
  test('Property 3: Geographic data acceptance', async () => {
    const mockDb = new MockDatabaseConnection();
    await mockDb.connect();
    const userService = new UserService(mockDb);

    // Generator for valid geographic coordinates
    const validGeoDataGen = fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      age: fc.integer({ min: 18, max: 100 }),
      location: fc.record({
        latitude: fc.double({ min: -90, max: 90 }),
        longitude: fc.double({ min: -180, max: 180 })
      }),
      interests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { minLength: 0, maxLength: 20 }),
      preferences: fc.record({
        ageRange: fc.tuple(
          fc.integer({ min: 18, max: 99 }),
          fc.integer({ min: 19, max: 100 })
        ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
        maxDistance: fc.double({ min: 0, max: 10000 }), // This is the radius parameter
        maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
        requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 }),
        dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 })
      })
    });

    fc.assert(
      fc.asyncProperty(validGeoDataGen, async (profileData) => {
        // Store the profile with geographic data
        const createdProfile = await userService.createUserProfile(profileData);
        
        // Retrieve the profile
        const retrievedProfile = await userService.getUserProfile(createdProfile.id);
        
        // Verify geographic data is stored and retrieved accurately
        expect(retrievedProfile).not.toBeNull();
        expect(retrievedProfile!.location.latitude).toBeCloseTo(profileData.location.latitude, 6);
        expect(retrievedProfile!.location.longitude).toBeCloseTo(profileData.location.longitude, 6);
        
        // Verify radius parameter (maxDistance) is also preserved
        expect(retrievedProfile!.preferences.maxDistance).toBeCloseTo(profileData.preferences.maxDistance, 6);
        
        // Verify coordinates are within valid ranges
        expect(retrievedProfile!.location.latitude).toBeGreaterThanOrEqual(-90);
        expect(retrievedProfile!.location.latitude).toBeLessThanOrEqual(90);
        expect(retrievedProfile!.location.longitude).toBeGreaterThanOrEqual(-180);
        expect(retrievedProfile!.location.longitude).toBeLessThanOrEqual(180);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: vibecycle-core, Property 4: Interest storage structure preservation**
   * **Validates: Requirements 1.4**
   * 
   * For any list of user interests, storing them should preserve the list structure 
   * and enable set operations for matching
   */
  test('Property 4: Interest storage structure preservation', async () => {
    const mockDb = new MockDatabaseConnection();
    await mockDb.connect();
    const userService = new UserService(mockDb);

    // Generator for profiles with various interest configurations
    const interestProfileGen = fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      age: fc.integer({ min: 18, max: 100 }),
      location: fc.record({
        latitude: fc.double({ min: -90, max: 90 }),
        longitude: fc.double({ min: -180, max: 180 })
      }),
      interests: fc.array(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        { minLength: 0, maxLength: 20 }
      ),
      preferences: fc.record({
        ageRange: fc.tuple(
          fc.integer({ min: 18, max: 99 }),
          fc.integer({ min: 19, max: 100 })
        ).filter(([min, max]) => min <= max) as fc.Arbitrary<[number, number]>,
        maxDistance: fc.double({ min: 0, max: 10000 }),
        maxDegreesSeparation: fc.integer({ min: 1, max: 3 }),
        requiredInterests: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 }),
        dealBreakers: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 })
      })
    });

    fc.assert(
      fc.asyncProperty(interestProfileGen, async (profileData) => {
        // Store the profile with interests
        const createdProfile = await userService.createUserProfile(profileData);
        
        // Retrieve the profile
        const retrievedProfile = await userService.getUserProfile(createdProfile.id);
        
        // Verify interest list structure is preserved
        expect(retrievedProfile).not.toBeNull();
        expect(Array.isArray(retrievedProfile!.interests)).toBe(true);
        expect(retrievedProfile!.interests).toEqual(profileData.interests);
        
        // Verify set operations can be performed (no duplicates if original had none)
        const originalSet = new Set(profileData.interests);
        const retrievedSet = new Set(retrievedProfile!.interests);
        expect(retrievedSet.size).toBe(originalSet.size);
        
        // Verify all original interests are preserved
        for (const interest of profileData.interests) {
          expect(retrievedProfile!.interests).toContain(interest);
        }
        
        // Verify order is preserved (important for list structure)
        expect(retrievedProfile!.interests).toEqual(profileData.interests);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });
});