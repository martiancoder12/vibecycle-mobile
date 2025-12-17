/**
 * Test setup configuration for Jest and fast-check
 */

// Configure fast-check for property-based testing
import fc from 'fast-check';

// Global test configuration
beforeEach(() => {
  // Reset any global state before each test
});

afterEach(() => {
  // Clean up after each test
});

// Configure fast-check to run minimum 100 iterations as specified in design
fc.configureGlobal({
  numRuns: 100,
  verbose: false,
  seed: 42, // Fixed seed for reproducible tests in CI
});

// Export test utilities
export { fc };

// Custom matchers for testing
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeValidUserProfile(): R;
      toBeValidCompatibilityScore(): R;
    }
  }
}

// Add custom Jest matchers
expect.extend({
  toBeValidUserProfile(received) {
    const pass = received &&
      typeof received.id === 'string' &&
      typeof received.name === 'string' &&
      typeof received.age === 'number' &&
      received.age >= 18 &&
      received.age <= 100 &&
      received.location &&
      typeof received.location.latitude === 'number' &&
      typeof received.location.longitude === 'number' &&
      Array.isArray(received.interests) &&
      received.preferences &&
      Array.isArray(received.preferences.ageRange) &&
      received.preferences.ageRange.length === 2;

    return {
      message: () => `expected ${JSON.stringify(received)} to be a valid user profile`,
      pass,
    };
  },

  toBeValidCompatibilityScore(received) {
    const pass = received &&
      typeof received.total === 'number' &&
      received.total >= 0 &&
      received.total <= 100 &&
      received.breakdown &&
      typeof received.breakdown.socialProximity === 'number' &&
      typeof received.breakdown.interestOverlap === 'number' &&
      typeof received.breakdown.locationProximity === 'number' &&
      typeof received.breakdown.preferenceAlignment === 'number' &&
      typeof received.breakdown.trustScore === 'number';

    return {
      message: () => `expected ${JSON.stringify(received)} to be a valid compatibility score`,
      pass,
    };
  },
});