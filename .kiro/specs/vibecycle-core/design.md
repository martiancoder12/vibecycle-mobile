# VibeCycle Core Design Document

## Overview

VibeCycle is a graph-based dating application that leverages social network algorithms to facilitate meaningful connections through mutual friends and shared communities. The system architecture centers around a social graph data structure where users are nodes and friendships are edges, enabling sophisticated matching algorithms that consider social proximity, mutual connections, and trust metrics.

The core innovation lies in applying graph theory algorithms (BFS for path finding, PageRank variants for trust scoring, community detection for interest clustering) to solve the cold-start problem in online dating. Every potential match comes with social context and proof, dramatically improving match quality over traditional stranger-to-stranger approaches.

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    UI[User Interface Layer]
    API[API Gateway]
    AUTH[Authentication Service]
    MATCH[Matching Engine]
    GRAPH[Graph Processing Service]
    PROFILE[Profile Service]
    DB[(Database Layer)]
    CACHE[(Redis Cache)]
    
    UI --> API
    API --> AUTH
    API --> MATCH
    API --> PROFILE
    MATCH --> GRAPH
    GRAPH --> DB
    PROFILE --> DB
    GRAPH --> CACHE
    MATCH --> CACHE
```

### Service Architecture

**API Gateway Layer**
- RESTful API endpoints for all client interactions
- Request validation and rate limiting
- Authentication middleware integration

**Core Services**
- **Profile Service**: User data management, preferences, interests
- **Graph Processing Service**: Social graph operations, BFS calculations, centrality metrics
- **Matching Engine**: Compatibility scoring, match ranking, filtering logic
- **Authentication Service**: User authentication, session management

**Data Layer**
- **Primary Database**: User profiles, friendships, match history
- **Cache Layer**: Frequently accessed graph data, computed scores
- **Graph Storage**: Optimized adjacency list representation

## Components and Interfaces

### User Profile Component

```typescript
interface UserProfile {
  id: string;
  name: string;
  age: number;
  location: GeoPoint;
  interests: string[];
  preferences: MatchingPreferences;
  createdAt: Date;
  updatedAt: Date;
}

interface MatchingPreferences {
  ageRange: [number, number];
  maxDistance: number; // kilometers
  maxDegreesSeparation: number; // 1-3
  requiredInterests: string[];
  dealBreakers: string[];
}

interface GeoPoint {
  latitude: number;
  longitude: number;
}
```

### Social Graph Component

```typescript
interface SocialGraph {
  addUser(userId: string): void;
  addFriendship(userId1: string, userId2: string): void;
  removeFriendship(userId1: string, userId2: string): void;
  getDegreesOfSeparation(userId1: string, userId2: string): number;
  getMutualFriends(userId1: string, userId2: string): string[];
  getNeighbors(userId: string): string[];
  calculateTrustScore(userId: string): number;
}

class AdjacencyListGraph implements SocialGraph {
  private adjacencyList: Map<string, Set<string>>;
  private userCount: number;
  
  // Implementation using adjacency list for sparse graph efficiency
}
```

### Matching Engine Component

```typescript
interface MatchingEngine {
  generateMatches(userId: string, filters: MatchFilters): Match[];
  calculateCompatibilityScore(userId1: string, userId2: string): CompatibilityScore;
  rankMatches(matches: Match[]): Match[];
}

interface Match {
  userId: string;
  compatibilityScore: CompatibilityScore;
  degreesOfSeparation: number;
  mutualFriends: string[];
  sharedInterests: string[];
}

interface CompatibilityScore {
  total: number; // 0-100
  breakdown: {
    socialProximity: number; // 25%
    interestOverlap: number; // 25%
    locationProximity: number; // 20%
    preferenceAlignment: number; // 20%
    trustScore: number; // 10%
  };
}
```

## Data Models

### Core Entities

**User Entity**
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 18 AND age <= 100),
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  interests TEXT[], -- Array of interest strings
  preferences JSONB, -- Matching preferences as JSON
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Friendship Entity**
```sql
CREATE TABLE friendships (
  id UUID PRIMARY KEY,
  user1_id UUID REFERENCES users(id),
  user2_id UUID REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'pending', -- pending, accepted, rejected
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user1_id, user2_id),
  CHECK(user1_id != user2_id)
);
```

**Interest Communities**
```sql
CREATE TABLE interest_communities (
  id UUID PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  member_count INTEGER DEFAULT 0
);

CREATE TABLE user_communities (
  user_id UUID REFERENCES users(id),
  community_id UUID REFERENCES interest_communities(id),
  joined_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY(user_id, community_id)
);
```

### Graph Representation

The social graph is stored as an adjacency list in memory for fast traversal operations:

```typescript
// In-memory representation for graph algorithms
class GraphStorage {
  private adjacencyList: Map<string, Set<string>>;
  private userMetadata: Map<string, UserGraphData>;
  
  // Cached computed values
  private trustScores: Map<string, number>;
  private communityMemberships: Map<string, Set<string>>;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property Reflection

After analyzing all acceptance criteria, several properties can be consolidated to eliminate redundancy:

- Profile persistence properties (1.1, 1.5) can be combined into a single round-trip property
- Graph update properties (2.4, 3.5, 5.5, 6.3, 7.4) share the same core behavior and can be unified
- BFS correctness properties (3.1, 7.5) test the same algorithm behavior
- Performance properties (8.1, 8.2, 8.4) can be combined into comprehensive performance testing

### Core Properties

**Property 1: Profile data round-trip consistency**
*For any* valid user profile data, storing it to the system and then retrieving it should return equivalent data with all fields preserved
**Validates: Requirements 1.1, 1.5**

**Property 2: Input validation correctness**
*For any* profile update data, the system should accept it if and only if all required fields are present and properly formatted
**Validates: Requirements 1.2**

**Property 3: Geographic data acceptance**
*For any* valid geographic coordinates and radius values, the system should store and retrieve them accurately
**Validates: Requirements 1.3**

**Property 4: Interest storage structure preservation**
*For any* list of user interests, storing them should preserve the list structure and enable set operations for matching
**Validates: Requirements 1.4**

**Property 5: Friend request state transitions**
*For any* two users, sending a friend request should create a pending connection, and accepting should create bidirectional graph edges
**Validates: Requirements 2.1, 2.2**

**Property 6: Friend request rejection behavior**
*For any* pending friend request, rejecting it should remove the pending state and prevent duplicate requests between the same users
**Validates: Requirements 2.3**

**Property 7: Graph structure consistency**
*For any* friendship change (add/remove), the social graph should immediately reflect the new state in both directions
**Validates: Requirements 2.4, 2.5**

**Property 8: BFS shortest path correctness**
*For any* two connected users in the social graph, the calculated degree of separation should equal the shortest path length between them
**Validates: Requirements 3.1, 7.5**

**Property 9: Connection information accuracy**
*For any* user pair, the displayed degree of separation and mutual friends should match the actual graph structure
**Validates: Requirements 3.2**

**Property 10: Disconnected component detection**
*For any* two users in different connected components, the system should correctly report no connection exists
**Validates: Requirements 3.3**

**Property 11: Shortest path selection with multiple paths**
*For any* user pair with multiple connection paths, the system should display the shortest path and count all mutual friends accurately
**Validates: Requirements 3.4**

**Property 12: Compatibility score calculation completeness**
*For any* two users, the compatibility score should include all specified factors (social proximity, interests, location, preferences, trust) with correct weightings
**Validates: Requirements 4.1**

**Property 13: Match ranking by compatibility**
*For any* set of potential matches, they should be ordered by compatibility score in descending order
**Validates: Requirements 4.2**

**Property 14: Filter criteria enforcement**
*For any* user preferences and match filters, all returned matches should satisfy the age range, location radius, and degree separation constraints
**Validates: Requirements 4.3**

**Property 15: Match display completeness**
*For any* match result, the display should include compatibility score breakdown and mutual connection information
**Validates: Requirements 4.4**

**Property 16: Interest-based community grouping**
*For any* users sharing interests, they should be automatically grouped into the same interest-based communities
**Validates: Requirements 5.1**

**Property 17: Community-based match filtering**
*For any* interest community and compatibility criteria, browsing should return all and only users in that community who meet the criteria
**Validates: Requirements 5.2**

**Property 18: Community social proximity accuracy**
*For any* users within an interest community, the displayed social proximity should accurately reflect their connections within that group
**Validates: Requirements 5.3**

**Property 19: Multi-community membership**
*For any* user with multiple interests, they should appear in all relevant communities they belong to
**Validates: Requirements 5.4**

**Property 20: Trust score centrality calculation**
*For any* user in the social graph, their trust score should be calculated using degree and betweenness centrality metrics
**Validates: Requirements 6.1**

**Property 21: Trust score display completeness**
*For any* user trust score, the display should include both the numerical rating and explanation of contributing factors
**Validates: Requirements 6.2**

**Property 22: Baseline trust score for disconnected users**
*For any* user with no mutual connections, the trust score should be calculated based on profile completeness metrics
**Validates: Requirements 6.4**

**Property 23: Separation filter validation**
*For any* degree separation filter value, the system should accept values from 1 to 3 and reject all others
**Validates: Requirements 7.1**

**Property 24: Separation filter application**
*For any* specified degree range, all returned matches should have degrees of separation within that range
**Validates: Requirements 7.2**

**Property 25: System performance under load**
*For any* graph with up to 1000 users, BFS operations should complete within 100 milliseconds and core matching operations should complete within 1 second
**Validates: Requirements 8.1, 8.4**

**Property 26: Concurrent operation safety**
*For any* set of concurrent operations on the social graph, the system should maintain data consistency without corruption
**Validates: Requirements 8.5**

## Error Handling

### Graph Operation Errors

**Disconnected Users**: When calculating degrees of separation between users in different connected components, return a special "not connected" status rather than throwing an exception.

**Invalid User IDs**: All graph operations should validate user existence before proceeding and return appropriate error codes for non-existent users.

**Circular Reference Prevention**: Friend request logic should prevent users from sending requests to themselves and detect/prevent circular dependency issues.

### Performance Degradation Handling

**Large Graph Traversal**: Implement timeout mechanisms for BFS operations that exceed expected completion times, with graceful degradation to cached or approximate results.

**Memory Pressure**: Monitor memory usage during graph operations and implement circuit breakers to prevent out-of-memory conditions.

**Cache Invalidation**: Handle cache inconsistencies gracefully by falling back to database queries when cached data appears stale or corrupted.

### Data Consistency Errors

**Concurrent Modification**: Use optimistic locking or versioning to detect and handle concurrent modifications to user profiles and friendships.

**Database Transaction Failures**: Implement retry logic with exponential backoff for transient database failures, and rollback mechanisms for partial failures.

**Graph-Database Sync**: Implement reconciliation processes to detect and correct discrepancies between the in-memory graph and persistent storage.

## Testing Strategy

### Dual Testing Approach

VibeCycle will employ both unit testing and property-based testing to ensure comprehensive correctness validation:

**Unit Tests** verify specific examples, edge cases, and integration points:
- Specific user profile validation scenarios
- Known graph configurations and expected results
- Error condition handling
- API endpoint behavior with concrete inputs

**Property-Based Tests** verify universal properties across all valid inputs:
- Graph algorithm correctness across randomly generated social networks
- Compatibility scoring consistency with varied user data
- Performance characteristics under different load conditions
- Data persistence and retrieval across random profile configurations

### Property-Based Testing Framework

**Framework Selection**: Use **fast-check** for TypeScript/JavaScript property-based testing, configured to run a minimum of 100 iterations per property test.

**Test Tagging**: Each property-based test must include a comment explicitly referencing the design document property:
- Format: `**Feature: vibecycle-core, Property {number}: {property_text}**`
- Example: `**Feature: vibecycle-core, Property 8: BFS shortest path correctness**`

**Generator Strategy**: Implement smart generators that:
- Create realistic social graph topologies (small-world networks, clustering)
- Generate valid user profiles with realistic interest distributions
- Produce edge cases (disconnected users, very large friend groups)
- Constrain inputs to valid domains (age ranges, coordinate bounds)

### Unit Testing Focus Areas

**Algorithm Integration**: Test that graph algorithms integrate correctly with the database layer and caching systems.

**API Boundary Conditions**: Verify proper handling of malformed requests, authentication failures, and rate limiting.

**Performance Regression**: Unit tests for specific performance-critical paths with known input sizes and expected completion times.

### Test Data Management

**Graph Fixtures**: Maintain a set of well-known graph topologies for consistent unit testing:
- Small complete graphs (everyone knows everyone)
- Chain graphs (linear connections)
- Star graphs (one central connector)
- Disconnected components

**User Profile Templates**: Create realistic user profile templates representing different demographics and interest patterns for consistent testing.

**Performance Baselines**: Establish baseline performance metrics for different graph sizes and operation types to detect regressions.

## Implementation Technology Stack

### Backend Framework
- **Node.js with TypeScript** for type safety and rapid development
- **Express.js** for RESTful API implementation
- **Socket.io** for real-time updates (future feature)

### Database Layer
- **PostgreSQL** for primary data storage with JSONB support for flexible user preferences
- **Redis** for caching frequently accessed graph data and computed scores
- **Graph database consideration**: Evaluate Neo4j for complex graph queries in future iterations

### Graph Processing
- **Custom adjacency list implementation** optimized for sparse social graphs
- **In-memory graph storage** with periodic persistence for performance
- **Background job processing** for expensive graph computations (trust scores, community detection)

### Testing Infrastructure
- **Jest** for unit testing framework
- **fast-check** for property-based testing
- **Supertest** for API integration testing
- **Artillery** for load testing and performance validation

### Development Tools
- **TypeScript** for static type checking
- **ESLint + Prettier** for code quality and formatting
- **Husky** for pre-commit hooks
- **Docker** for containerized development and deployment