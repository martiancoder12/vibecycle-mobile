/**
 * Friendship Service for managing friendship relationships
 * Requirements: 2.1, 2.2, 2.3, 2.5
 */

import { FriendshipRepository, FriendshipRecord, FriendRequest } from '../repositories/FriendshipRepository';
import { SocialGraph } from '../models/SocialGraph';
import { DatabaseConnection } from '../repositories/DatabaseConnection';

export class FriendshipService {
  private friendshipRepository: FriendshipRepository;

  constructor(db: DatabaseConnection, private socialGraph: SocialGraph) {
    this.friendshipRepository = new FriendshipRepository(db);
  }

  /**
   * Send a friend request
   * Requirements: 2.1 - create pending connection between users
   */
  async sendFriendRequest(fromUserId: string, toUserId: string): Promise<FriendRequest> {
    const request = await this.friendshipRepository.sendFriendRequest(fromUserId, toUserId);
    return request;
  }

  /**
   * Accept a friend request and update social graph
   * Requirements: 2.2 - create bidirectional edge in social graph
   */
  async acceptFriendRequest(requestId: string): Promise<FriendshipRecord> {
    const friendship = await this.friendshipRepository.acceptFriendRequest(requestId);
    
    // Update social graph
    this.socialGraph.addFriendship(friendship.user1Id, friendship.user2Id);
    
    return friendship;
  }

  /**
   * Reject a friend request
   * Requirements: 2.3 - remove pending connection and prevent duplicates
   */
  async rejectFriendRequest(requestId: string): Promise<FriendRequest> {
    return await this.friendshipRepository.rejectFriendRequest(requestId);
  }

  /**
   * Remove a friendship and update social graph
   * Requirements: 2.5 - delete bidirectional edge and recalculate metrics
   */
  async removeFriendship(friendshipId: string): Promise<boolean> {
    const friendship = await this.friendshipRepository.getFriendshipById(friendshipId);
    if (!friendship) {
      throw new Error('Friendship not found');
    }

    const success = await this.friendshipRepository.removeFriendship(friendshipId);
    
    if (success) {
      // Update social graph
      this.socialGraph.removeFriendship(friendship.user1Id, friendship.user2Id);
    }
    
    return success;
  }

  /**
   * Get friendship between two users
   */
  async getFriendship(userId1: string, userId2: string): Promise<FriendshipRecord | null> {
    return await this.friendshipRepository.getFriendship(userId1, userId2);
  }

  /**
   * Get friend request by ID
   */
  async getFriendRequestById(requestId: string): Promise<FriendRequest | null> {
    return await this.friendshipRepository.getFriendRequestById(requestId);
  }

  /**
   * Get friendship by ID
   */
  async getFriendshipById(friendshipId: string): Promise<FriendshipRecord | null> {
    return await this.friendshipRepository.getFriendshipById(friendshipId);
  }

  /**
   * Get all friend requests for a user
   */
  async getUserFriendRequests(userId: string): Promise<FriendRequest[]> {
    return await this.friendshipRepository.getUserFriendRequests(userId);
  }

  /**
   * Get all friendships for a user
   */
  async getUserFriendships(userId: string): Promise<FriendshipRecord[]> {
    return await this.friendshipRepository.getUserFriendships(userId);
  }

  /**
   * Get all friends of a user
   */
  async getUserFriends(userId: string): Promise<string[]> {
    return await this.friendshipRepository.getUserFriends(userId);
  }
}