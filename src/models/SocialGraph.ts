/**
 * Social Graph interface and implementation for VibeCycle
 * Requirements: 2.1, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 6.1
 */

export interface SocialGraph {
  /**
   * Add a user to the social graph
   * Requirements: 2.1 - support user connections
   */
  addUser(userId: string): void;

  /**
   * Create a bidirectional friendship between two users
   * Requirements: 2.2 - create bidirectional edge in Social_Graph
   */
  addFriendship(userId1: string, userId2: string): void;

  /**
   * Remove a friendship between two users
   * Requirements: 2.5 - delete bidirectional edge and recalculate affected graph metrics
   */
  removeFriendship(userId1: string, userId2: string): void;

  /**
   * Calculate degrees of separation between two users using BFS
   * Requirements: 3.1 - use BFS_Algorithm to find shortest path
   */
  getDegreesOfSeparation(userId1: string, userId2: string): number;

  /**
   * Get mutual friends between two users
   * Requirements: 3.4 - count all Mutual_Friends
   */
  getMutualFriends(userId1: string, userId2: string): string[];

  /**
   * Get direct neighbors (friends) of a user
   * Requirements: 2.4 - support graph structure queries
   */
  getNeighbors(userId: string): string[];

  /**
   * Calculate trust score based on centrality metrics
   * Requirements: 6.1 - use graph centrality metrics including degree and betweenness centrality
   */
  calculateTrustScore(userId: string): number;

  /**
   * Calculate baseline trust score for disconnected users based on profile completeness
   * Requirements: 6.4 - assign baseline Trust_Score based on profile completeness
   */
  calculateBaselineTrustScore(profileCompleteness: number): number;

  /**
   * Check if a user exists in the graph
   */
  hasUser(userId: string): boolean;

  /**
   * Get total number of users in the graph
   */
  getUserCount(): number;
}

/**
 * Adjacency list implementation of the social graph
 * Optimized for sparse graphs typical in social networks
 */
export class AdjacencyListGraph implements SocialGraph {
  private adjacencyList: Map<string, Set<string>>;
  private userCount: number;

  constructor() {
    this.adjacencyList = new Map();
    this.userCount = 0;
  }

  addUser(userId: string): void {
    if (!this.adjacencyList.has(userId)) {
      this.adjacencyList.set(userId, new Set());
      this.userCount++;
    }
  }

  addFriendship(userId1: string, userId2: string): void {
    // Prevent self-friendship
    if (userId1 === userId2) {
      return;
    }

    // Ensure both users exist
    this.addUser(userId1);
    this.addUser(userId2);

    // Add bidirectional edges
    this.adjacencyList.get(userId1)?.add(userId2);
    this.adjacencyList.get(userId2)?.add(userId1);
  }

  removeFriendship(userId1: string, userId2: string): void {
    this.adjacencyList.get(userId1)?.delete(userId2);
    this.adjacencyList.get(userId2)?.delete(userId1);
  }

  getDegreesOfSeparation(userId1: string, userId2: string): number {
    if (!this.hasUser(userId1) || !this.hasUser(userId2)) {
      return -1; // User not found
    }

    if (userId1 === userId2) {
      return 0;
    }

    // BFS to find shortest path
    const visited = new Set<string>();
    const queue: Array<{ userId: string; distance: number }> = [{ userId: userId1, distance: 0 }];
    visited.add(userId1);

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) break;

      const neighbors = this.adjacencyList.get(current.userId);
      if (!neighbors) continue;

      for (const neighbor of neighbors) {
        if (neighbor === userId2) {
          return current.distance + 1;
        }

        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push({ userId: neighbor, distance: current.distance + 1 });
        }
      }
    }

    return -1; // No connection found
  }

  getMutualFriends(userId1: string, userId2: string): string[] {
    const friends1 = this.adjacencyList.get(userId1);
    const friends2 = this.adjacencyList.get(userId2);

    if (!friends1 || !friends2) {
      return [];
    }

    const mutualFriends: string[] = [];
    for (const friend of friends1) {
      if (friends2.has(friend)) {
        mutualFriends.push(friend);
      }
    }

    return mutualFriends;
  }

  getNeighbors(userId: string): string[] {
    const neighbors = this.adjacencyList.get(userId);
    return neighbors ? Array.from(neighbors) : [];
  }

  calculateTrustScore(userId: string): number {
    if (!this.hasUser(userId)) {
      return 0;
    }

    // Calculate degree centrality (normalized)
    const degreeCentrality = this.calculateDegreeCentrality(userId);
    
    // Calculate betweenness centrality (normalized)
    const betweennessCentrality = this.calculateBetweennessCentrality(userId);
    
    // Combine centrality metrics with weights
    // 60% degree centrality, 40% betweenness centrality
    const trustScore = (degreeCentrality * 0.6) + (betweennessCentrality * 0.4);
    
    return Math.round(trustScore * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Calculate degree centrality for a user
   * Requirements: 6.1 - use graph centrality metrics including degree centrality
   */
  private calculateDegreeCentrality(userId: string): number {
    if (!this.hasUser(userId)) {
      return 0;
    }

    const degree = this.getNeighbors(userId).length;
    const maxPossibleDegree = this.userCount - 1;

    if (maxPossibleDegree === 0) {
      return 0;
    }

    // Normalize to 0-1 scale
    return degree / maxPossibleDegree;
  }

  /**
   * Calculate betweenness centrality for a user using BFS-based algorithm
   * Requirements: 6.1 - use betweenness centrality calculation using BFS-based algorithm
   */
  private calculateBetweennessCentrality(userId: string): number {
    if (!this.hasUser(userId) || this.userCount <= 2) {
      return 0;
    }

    let betweenness = 0;
    const allUsers = this.getAllUsers();
    
    // For each pair of users (excluding the target user)
    for (let i = 0; i < allUsers.length; i++) {
      for (let j = i + 1; j < allUsers.length; j++) {
        const source = allUsers[i];
        const target = allUsers[j];
        
        // Skip if either source or target is the user we're calculating for
        if (source === userId || target === userId) {
          continue;
        }

        // Ensure source and target are defined
        if (!source || !target) {
          continue;
        }

        // Find all shortest paths between source and target
        const pathInfo = this.findAllShortestPaths(source, target);
        
        if (pathInfo.totalPaths > 0) {
          // Count how many of these paths go through userId
          const pathsThroughUser = this.countPathsThroughUser(source, target, userId, pathInfo.distance);
          
          // Add to betweenness score
          betweenness += pathsThroughUser / pathInfo.totalPaths;
        }
      }
    }

    // Normalize by the maximum possible betweenness centrality
    const maxPossibleBetweenness = ((this.userCount - 1) * (this.userCount - 2)) / 2;
    
    if (maxPossibleBetweenness === 0) {
      return 0;
    }

    return betweenness / maxPossibleBetweenness;
  }

  /**
   * Find all shortest paths between two users and return path information
   */
  private findAllShortestPaths(source: string, target: string): { distance: number; totalPaths: number } {
    if (source === target) {
      return { distance: 0, totalPaths: 1 };
    }

    const distances = new Map<string, number>();
    const pathCounts = new Map<string, number>();
    const queue: string[] = [];

    // Initialize
    distances.set(source, 0);
    pathCounts.set(source, 1);
    queue.push(source);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const currentDistance = distances.get(current)!;
      const neighbors = this.adjacencyList.get(current);

      if (!neighbors) continue;

      for (const neighbor of neighbors) {
        const neighborDistance = distances.get(neighbor);

        if (neighborDistance === undefined) {
          // First time visiting this neighbor
          distances.set(neighbor, currentDistance + 1);
          pathCounts.set(neighbor, pathCounts.get(current)!);
          queue.push(neighbor);
        } else if (neighborDistance === currentDistance + 1) {
          // Found another shortest path to this neighbor
          pathCounts.set(neighbor, pathCounts.get(neighbor)! + pathCounts.get(current)!);
        }
      }
    }

    const targetDistance = distances.get(target);
    const targetPaths = pathCounts.get(target);

    if (targetDistance === undefined || targetPaths === undefined) {
      return { distance: -1, totalPaths: 0 };
    }

    return { distance: targetDistance, totalPaths: targetPaths };
  }

  /**
   * Count how many shortest paths between source and target go through a specific user
   */
  private countPathsThroughUser(source: string, target: string, throughUser: string, shortestDistance: number): number {
    if (shortestDistance <= 1) {
      return 0; // No intermediate nodes possible
    }

    // Check if throughUser is on any shortest path
    const sourceToUser = this.getDegreesOfSeparation(source, throughUser);
    const userToTarget = this.getDegreesOfSeparation(throughUser, target);

    if (sourceToUser === -1 || userToTarget === -1) {
      return 0; // No connection through this user
    }

    if (sourceToUser + userToTarget === shortestDistance) {
      // This user is on a shortest path, now count how many paths go through them
      const pathsToUser = this.findAllShortestPaths(source, throughUser).totalPaths;
      const pathsFromUser = this.findAllShortestPaths(throughUser, target).totalPaths;
      return pathsToUser * pathsFromUser;
    }

    return 0;
  }

  hasUser(userId: string): boolean {
    return this.adjacencyList.has(userId);
  }

  getUserCount(): number {
    return this.userCount;
  }

  /**
   * Get all users in the graph
   */
  getAllUsers(): string[] {
    return Array.from(this.adjacencyList.keys());
  }

  /**
   * Calculate baseline trust score for disconnected users based on profile completeness
   * Requirements: 6.4 - assign baseline Trust_Score based on profile completeness
   */
  calculateBaselineTrustScore(profileCompleteness: number): number {
    // Profile completeness should be between 0 and 1
    const normalizedCompleteness = Math.max(0, Math.min(1, profileCompleteness));
    
    // Baseline trust score ranges from 10 to 40 based on profile completeness
    // This ensures disconnected users have lower trust than well-connected users
    const baselineScore = 10 + (normalizedCompleteness * 30);
    
    return Math.round(baselineScore * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Clear all data from the graph
   */
  clear(): void {
    this.adjacencyList.clear();
    this.userCount = 0;
  }
}