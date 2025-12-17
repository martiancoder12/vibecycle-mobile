/**
 * Common types used across the VibeCycle system
 */

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface MatchingPreferences {
  ageRange: [number, number];
  maxDistance: number; // kilometers
  maxDegreesSeparation: number; // 1-3
  requiredInterests: string[];
  dealBreakers: string[];
}

export interface CompatibilityScore {
  total: number; // 0-100
  breakdown: {
    socialProximity: number; // 25%
    interestOverlap: number; // 25%
    locationProximity: number; // 20%
    preferenceAlignment: number; // 20%
    trustScore: number; // 10%
  };
}

export interface Match {
  userId: string;
  compatibilityScore: CompatibilityScore;
  degreesOfSeparation: number;
  mutualFriends: string[];
  sharedInterests: string[];
}

export interface MatchFilters {
  ageRange?: [number, number];
  maxDistance?: number;
  maxDegreesSeparation?: number;
  requiredInterests?: string[];
}

export enum FriendshipStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected'
}

export interface Friendship {
  id: string;
  user1Id: string;
  user2Id: string;
  status: FriendshipStatus;
  createdAt: Date;
}

export interface InterestCommunity {
  id: string;
  name: string;
  description?: string;
  memberCount: number;
  members: Set<string>; // User IDs
  createdAt: Date;
  updatedAt: Date;
}

export interface CommunityMatch extends Match {
  communityId: string;
  communityName: string;
  socialProximityInCommunity: number;
}

export interface CommunityFilters extends MatchFilters {
  communityId?: string;
  interestName?: string;
}