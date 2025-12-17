import { InterestCommunity, CommunityMatch, CommunityFilters } from '../models/types';
import { UserProfile } from '../models/UserProfile';
import { SocialGraph } from '../models/SocialGraph';
import { MatchingEngine } from '../models/MatchingEngine';

/**
 * Community Service for interest-based community detection and management
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */
export class CommunityService {
  private communities: Map<string, InterestCommunity>;
  private userCommunities: Map<string, Set<string>>; // userId -> communityIds
  private interestToCommunity: Map<string, string>; // interest -> communityId
  private socialGraph: SocialGraph;
  private matchingEngine: MatchingEngine;

  constructor(socialGraph: SocialGraph, matchingEngine: MatchingEngine) {
    this.communities = new Map();
    this.userCommunities = new Map();
    this.interestToCommunity = new Map();
    this.socialGraph = socialGraph;
    this.matchingEngine = matchingEngine;
  }

  /**
   * Automatically group users into interest-based communities
   * Requirements: 5.1 - group users sharing interests into communities
   */
  createInterestCommunities(userProfiles: UserProfile[]): void {
    // Clear existing communities
    this.communities.clear();
    this.userCommunities.clear();
    this.interestToCommunity.clear();

    // Group users by interests
    const interestGroups = new Map<string, Set<string>>();

    for (const profile of userProfiles) {
      for (const interest of profile.interests) {
        if (!interestGroups.has(interest)) {
          interestGroups.set(interest, new Set());
        }
        interestGroups.get(interest)!.add(profile.id);
      }
    }

    // Create communities for interests with multiple users
    for (const [interest, userIds] of interestGroups) {
      if (userIds.size > 1) { // Only create communities with multiple members
        const communityId = this.generateCommunityId();
        const community: InterestCommunity = {
          id: communityId,
          name: interest,
          description: `Community for users interested in ${interest}`,
          memberCount: userIds.size,
          members: new Set(userIds),
          createdAt: new Date(),
          updatedAt: new Date()
        };

        this.communities.set(communityId, community);
        this.interestToCommunity.set(interest, communityId);

        // Update user-community mappings
        for (const userId of userIds) {
          if (!this.userCommunities.has(userId)) {
            this.userCommunities.set(userId, new Set());
          }
          this.userCommunities.get(userId)!.add(communityId);
        }
      }
    }
  }

  /**
   * Browse matches within a specific interest community with compatibility filtering
   * Requirements: 5.2 - display users in community who meet compatibility criteria
   */
  browseCommunityMatches(userId: string, filters: CommunityFilters): CommunityMatch[] {
    let targetCommunityId: string | undefined;

    // Determine target community
    if (filters.communityId) {
      targetCommunityId = filters.communityId;
    } else if (filters.interestName) {
      targetCommunityId = this.interestToCommunity.get(filters.interestName);
    }

    if (!targetCommunityId) {
      return [];
    }

    const community = this.communities.get(targetCommunityId);
    if (!community) {
      return [];
    }

    const matches: CommunityMatch[] = [];

    // Get all community members except the requesting user
    for (const memberId of community.members) {
      if (memberId === userId) {
        continue;
      }

      // Generate regular match first
      const regularMatches = this.matchingEngine.generateMatches(userId, filters);
      const regularMatch = regularMatches.find(m => m.userId === memberId);

      if (regularMatch) {
        // Calculate social proximity within the community
        const socialProximityInCommunity = this.calculateSocialProximityInCommunity(
          userId, 
          memberId, 
          targetCommunityId
        );

        const communityMatch: CommunityMatch = {
          ...regularMatch,
          communityId: targetCommunityId,
          communityName: community.name,
          socialProximityInCommunity
        };

        matches.push(communityMatch);
      }
    }

    // Sort by compatibility score
    return matches.sort((a, b) => b.compatibilityScore.total - a.compatibilityScore.total);
  }

  /**
   * Calculate social proximity between users within a specific community
   * Requirements: 5.3 - indicate social proximity within interest groups
   */
  calculateSocialProximityInCommunity(userId1: string, userId2: string, communityId: string): number {
    const community = this.communities.get(communityId);
    if (!community) {
      return 0;
    }

    // Get mutual friends within the community
    const mutualFriends = this.socialGraph.getMutualFriends(userId1, userId2);
    const mutualFriendsInCommunity = mutualFriends.filter(friendId => 
      community.members.has(friendId)
    );

    // Calculate proximity based on mutual friends in community and overall connection
    const degrees = this.socialGraph.getDegreesOfSeparation(userId1, userId2);
    const mutualFriendsScore = mutualFriendsInCommunity.length * 10;
    const degreesScore = degrees === -1 ? 0 : Math.max(0, 100 - (degrees - 1) * 20);

    return Math.min(100, mutualFriendsScore + degreesScore);
  }

  /**
   * Get all communities a user belongs to
   * Requirements: 5.4 - show users in multiple relevant communities
   */
  getUserCommunities(userId: string): InterestCommunity[] {
    const communityIds = this.userCommunities.get(userId) || new Set();
    const communities: InterestCommunity[] = [];

    for (const communityId of communityIds) {
      const community = this.communities.get(communityId);
      if (community) {
        communities.push(community);
      }
    }

    return communities;
  }

  /**
   * Update user's community memberships when interests change
   * Requirements: 5.5 - update community memberships when interests change
   */
  updateUserCommunities(userId: string, newInterests: string[]): void {
    // Remove user from all current communities
    const currentCommunityIds = this.userCommunities.get(userId) || new Set();
    for (const communityId of currentCommunityIds) {
      this.removeUserFromCommunity(userId, communityId);
    }

    // Add user to communities for new interests
    for (const interest of newInterests) {
      const communityId = this.interestToCommunity.get(interest);
      if (communityId) {
        this.addUserToCommunity(userId, communityId);
      }
    }
  }

  /**
   * Get community by interest name
   */
  getCommunityByInterest(interest: string): InterestCommunity | null {
    const communityId = this.interestToCommunity.get(interest);
    return communityId ? this.communities.get(communityId) || null : null;
  }

  /**
   * Get community by ID
   */
  getCommunity(communityId: string): InterestCommunity | undefined {
    return this.communities.get(communityId);
  }

  /**
   * Get all communities
   */
  getAllCommunities(): InterestCommunity[] {
    return Array.from(this.communities.values());
  }

  /**
   * Add user to a community
   */
  private addUserToCommunity(userId: string, communityId: string): void {
    const community = this.communities.get(communityId);
    if (!community) {
      return;
    }

    community.members.add(userId);
    community.memberCount = community.members.size;
    community.updatedAt = new Date();

    if (!this.userCommunities.has(userId)) {
      this.userCommunities.set(userId, new Set());
    }
    this.userCommunities.get(userId)!.add(communityId);
  }

  /**
   * Remove user from a community
   */
  private removeUserFromCommunity(userId: string, communityId: string): void {
    const community = this.communities.get(communityId);
    if (!community) {
      return;
    }

    community.members.delete(userId);
    community.memberCount = community.members.size;
    community.updatedAt = new Date();

    const userCommunities = this.userCommunities.get(userId);
    if (userCommunities) {
      userCommunities.delete(communityId);
      if (userCommunities.size === 0) {
        this.userCommunities.delete(userId);
      }
    }

    // Remove community if it has no members
    if (community.memberCount === 0) {
      this.communities.delete(communityId);
      // Remove from interest mapping
      for (const [interest, cId] of this.interestToCommunity) {
        if (cId === communityId) {
          this.interestToCommunity.delete(interest);
          break;
        }
      }
    }
  }

  /**
   * Generate a unique community ID
   */
  private generateCommunityId(): string {
    return `community_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}