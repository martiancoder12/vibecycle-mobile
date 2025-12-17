/**
 * Friendship Repository for managing friendship relationships
 * Requirements: 2.1, 2.2, 2.3, 2.5
 */

import { DatabaseConnection, DatabaseError } from './DatabaseConnection';

export interface FriendshipRecord {
  id: string;
  user1Id: string;
  user2Id: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

export class FriendshipRepository {
  private friendships: Map<string, FriendshipRecord>;
  private friendRequests: Map<string, FriendRequest>;
  private userFriendships: Map<string, Set<string>>; // userId -> friendshipIds
  private userFriendRequests: Map<string, Set<string>>; // userId -> requestIds

  constructor(private db: DatabaseConnection) {
    this.friendships = new Map();
    this.friendRequests = new Map();
    this.userFriendships = new Map();
    this.userFriendRequests = new Map();
  }

  /**
   * Send a friend request
   * Requirements: 2.1 - create pending connection between users
   */
  async sendFriendRequest(fromUserId: string, toUserId: string): Promise<FriendRequest> {
    if (fromUserId === toUserId) {
      throw new DatabaseError('Cannot send friend request to yourself');
    }

    // Check if request already exists
    const existingRequest = await this.getFriendRequest(fromUserId, toUserId);
    if (existingRequest) {
      throw new DatabaseError('Friend request already exists');
    }

    // Check if they're already friends
    const existingFriendship = await this.getFriendship(fromUserId, toUserId);
    if (existingFriendship && existingFriendship.status === 'accepted') {
      throw new DatabaseError('Users are already friends');
    }

    const requestId = this.generateId();
    const friendRequest: FriendRequest = {
      id: requestId,
      fromUserId,
      toUserId,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.friendRequests.set(requestId, friendRequest);
    
    // Update user mappings
    if (!this.userFriendRequests.has(fromUserId)) {
      this.userFriendRequests.set(fromUserId, new Set());
    }
    if (!this.userFriendRequests.has(toUserId)) {
      this.userFriendRequests.set(toUserId, new Set());
    }
    
    this.userFriendRequests.get(fromUserId)!.add(requestId);
    this.userFriendRequests.get(toUserId)!.add(requestId);

    return friendRequest;
  }

  /**
   * Accept a friend request
   * Requirements: 2.2 - create bidirectional edge in social graph
   */
  async acceptFriendRequest(requestId: string): Promise<FriendshipRecord> {
    const request = this.friendRequests.get(requestId);
    if (!request) {
      throw new DatabaseError('Friend request not found');
    }

    if (request.status !== 'pending') {
      throw new DatabaseError('Friend request is not pending');
    }

    // Update request status
    request.status = 'accepted';
    request.updatedAt = new Date();

    // Create friendship
    const friendshipId = this.generateId();
    const friendship: FriendshipRecord = {
      id: friendshipId,
      user1Id: request.fromUserId,
      user2Id: request.toUserId,
      status: 'accepted',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.friendships.set(friendshipId, friendship);

    // Update user mappings
    if (!this.userFriendships.has(request.fromUserId)) {
      this.userFriendships.set(request.fromUserId, new Set());
    }
    if (!this.userFriendships.has(request.toUserId)) {
      this.userFriendships.set(request.toUserId, new Set());
    }

    this.userFriendships.get(request.fromUserId)!.add(friendshipId);
    this.userFriendships.get(request.toUserId)!.add(friendshipId);

    return friendship;
  }

  /**
   * Reject a friend request
   * Requirements: 2.3 - remove pending connection and prevent duplicates
   */
  async rejectFriendRequest(requestId: string): Promise<FriendRequest> {
    const request = this.friendRequests.get(requestId);
    if (!request) {
      throw new DatabaseError('Friend request not found');
    }

    if (request.status !== 'pending') {
      throw new DatabaseError('Friend request is not pending');
    }

    // Update request status
    request.status = 'rejected';
    request.updatedAt = new Date();

    return request;
  }

  /**
   * Remove a friendship
   * Requirements: 2.5 - delete bidirectional edge and recalculate metrics
   */
  async removeFriendship(friendshipId: string): Promise<boolean> {
    const friendship = this.friendships.get(friendshipId);
    if (!friendship) {
      throw new DatabaseError('Friendship not found');
    }

    // Remove from user mappings
    const user1Friendships = this.userFriendships.get(friendship.user1Id);
    const user2Friendships = this.userFriendships.get(friendship.user2Id);

    if (user1Friendships) {
      user1Friendships.delete(friendshipId);
    }
    if (user2Friendships) {
      user2Friendships.delete(friendshipId);
    }

    // Remove friendship
    this.friendships.delete(friendshipId);

    return true;
  }

  /**
   * Get friendship between two users
   */
  async getFriendship(userId1: string, userId2: string): Promise<FriendshipRecord | null> {
    for (const friendship of this.friendships.values()) {
      if ((friendship.user1Id === userId1 && friendship.user2Id === userId2) ||
          (friendship.user1Id === userId2 && friendship.user2Id === userId1)) {
        return friendship;
      }
    }
    return null;
  }

  /**
   * Get friend request between two users
   */
  async getFriendRequest(fromUserId: string, toUserId: string): Promise<FriendRequest | null> {
    for (const request of this.friendRequests.values()) {
      if ((request.fromUserId === fromUserId && request.toUserId === toUserId) ||
          (request.fromUserId === toUserId && request.toUserId === fromUserId)) {
        return request;
      }
    }
    return null;
  }

  /**
   * Get friend request by ID
   */
  async getFriendRequestById(requestId: string): Promise<FriendRequest | null> {
    return this.friendRequests.get(requestId) || null;
  }

  /**
   * Get friendship by ID
   */
  async getFriendshipById(friendshipId: string): Promise<FriendshipRecord | null> {
    return this.friendships.get(friendshipId) || null;
  }

  /**
   * Get all friend requests for a user (sent and received)
   */
  async getUserFriendRequests(userId: string): Promise<FriendRequest[]> {
    const requestIds = this.userFriendRequests.get(userId) || new Set();
    const requests: FriendRequest[] = [];

    for (const requestId of requestIds) {
      const request = this.friendRequests.get(requestId);
      if (request) {
        requests.push(request);
      }
    }

    return requests;
  }

  /**
   * Get all friendships for a user
   */
  async getUserFriendships(userId: string): Promise<FriendshipRecord[]> {
    const friendshipIds = this.userFriendships.get(userId) || new Set();
    const friendships: FriendshipRecord[] = [];

    for (const friendshipId of friendshipIds) {
      const friendship = this.friendships.get(friendshipId);
      if (friendship && friendship.status === 'accepted') {
        friendships.push(friendship);
      }
    }

    return friendships;
  }

  /**
   * Get all friends of a user (user IDs only)
   */
  async getUserFriends(userId: string): Promise<string[]> {
    const friendships = await this.getUserFriendships(userId);
    const friends: string[] = [];

    for (const friendship of friendships) {
      if (friendship.user1Id === userId) {
        friends.push(friendship.user2Id);
      } else {
        friends.push(friendship.user1Id);
      }
    }

    return friends;
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}