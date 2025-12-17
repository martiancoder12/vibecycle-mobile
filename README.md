# VibeCycle Dating App 💕

A sophisticated dating application built with TypeScript, featuring advanced social graph algorithms, intelligent matching, and comprehensive testing. This project demonstrates production-ready software engineering with formal correctness properties and 125 passing tests.

## 🌟 Features

- **🔗 Social Graph Management**: Advanced friendship system with BFS algorithms for degrees of separation
- **🎯 Intelligent Matching**: Multi-factor compatibility scoring (social proximity, interests, location, preferences, trust)
- **🛡️ Trust Scoring**: Centrality-based trust metrics using degree and betweenness centrality
- **👥 Community Detection**: Automatic interest-based community grouping and discovery
- **🚀 RESTful API**: Complete backend with comprehensive error handling and validation
- **📱 Mobile App**: React Native app for iOS/Android with modern UI
- **🧪 Rigorous Testing**: Property-based testing with fast-check, 125 tests, 100% pass rate

## 🛠️ Tech Stack

- **Backend**: TypeScript, Node.js, Express.js
- **Testing**: Jest, fast-check (property-based testing)
- **Mobile**: React Native with Expo
- **Caching**: Redis integration for performance
- **Architecture**: Clean architecture with dependency injection

## ⚡ Quick Start

### Backend
```bash
# Install dependencies
npm install

# Run all tests (125 tests, 100% pass rate)
npm test

# Run with coverage report
npm run test:coverage

# Start development server
npm run dev

# Build for production
npm run build
```

### Mobile App
```bash
# Navigate to mobile app
cd vibecycle-mobile

# Install dependencies
npm install

# Start Expo development server
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android
```

## 🏗️ Architecture

The application follows clean architecture principles:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   API Layer     │    │  Mobile App     │    │   Test Suite    │
│  (Controllers)  │    │ (React Native)  │    │ (Property-Based)│
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Services Layer  │    │ Context/State   │    │   Unit Tests    │
│ (Business Logic)│    │   Management    │    │  (Edge Cases)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Models Layer   │    │   UI Screens    │    │Integration Tests│
│  (Algorithms)   │    │  (5 Screens)    │    │  (API Flows)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │
┌─────────────────┐
│Repository Layer │
│ (Data Access)   │
└─────────────────┘
```

## 🧠 Core Algorithms

### Social Graph (BFS-based)
- **Degrees of Separation**: Efficient BFS implementation for shortest paths
- **Mutual Friends**: Set intersection for common connections
- **Graph Consistency**: Bidirectional friendship management

### Trust Scoring (Centrality Metrics)
- **Degree Centrality**: Measures direct connections
- **Betweenness Centrality**: Measures bridging importance
- **Baseline Scores**: Profile completeness for disconnected users

### Compatibility Scoring (Multi-factor)
- **Social Proximity** (25%): Degrees of separation weighting
- **Interest Overlap** (25%): Jaccard similarity coefficient
- **Location Proximity** (20%): Distance decay function
- **Preference Alignment** (20%): Age and criteria matching
- **Trust Integration** (10%): Trust score weighting

### Community Detection
- **Interest-based Grouping**: Automatic community formation
- **Social Proximity**: Within-community connection weighting
- **Multi-membership**: Users can belong to multiple communities

## 🧪 Testing Strategy (125 Tests)

### Property-Based Testing (26 Properties)
Formal correctness verification using `fast-check`:

```typescript
// Example: Profile round-trip consistency
fc.assert(fc.property(
  userProfileArbitrary,
  (profile) => {
    const stored = userRepository.save(profile);
    const retrieved = userRepository.findById(stored.id);
    return deepEqual(profile, retrieved);
  }
));
```

### Test Categories
- **🔄 Property Tests**: 26 universal correctness properties
- **🎯 Unit Tests**: 45 specific functionality tests
- **🔗 Integration Tests**: 54 end-to-end API workflow tests

### Key Properties Verified
1. **Round-trip Consistency**: Serialization/deserialization integrity
2. **Graph Invariants**: Friendship symmetry and consistency
3. **BFS Correctness**: Optimal shortest path calculation
4. **Trust Score Bounds**: All scores within [0,1] range
5. **Match Ranking**: Compatibility-based ordering
6. **Input Validation**: Proper rejection of invalid data

## 📊 API Endpoints

### User Management
```http
POST /api/users              # Create user profile
GET /api/users/:id           # Get user profile  
PUT /api/users/:id           # Update user profile
```

### Friendship System
```http
POST /api/friendships        # Send friend request
PUT /api/friendships/:id/accept   # Accept request
PUT /api/friendships/:id/reject   # Reject request
DELETE /api/friendships/:id       # Remove friendship
```

### Matching & Discovery
```http
GET /api/matches             # Get ranked matches with filters
GET /api/users/:id/connections    # Get connection information
GET /api/communities/:interest    # Browse interest communities
GET /api/users/:id/trust-score    # Get trust score
```

## 📱 Mobile App Features

### 5 Main Screens
1. **🔐 LoginScreen**: Authentication interface
2. **👤 ProfileSetupScreen**: User profile creation with validation
3. **🏠 HomeScreen**: Main dashboard with navigation
4. **💕 MatchesScreen**: Browse and interact with matches
5. **👥 CommunitiesScreen**: Interest-based community browsing

### Technical Features
- **Authentication Context**: Secure user session management
- **API Integration**: Seamless backend communication
- **Modern UI**: VibeCycle branding with #FF6B6B color scheme
- **Cross-platform**: Single codebase for iOS and Android

## 🎯 Correctness Properties

The system implements 26 formal correctness properties:

### Examples
- **Profile Consistency**: `∀ profile: deserialize(serialize(profile)) = profile`
- **Graph Symmetry**: `∀ u,v: friendship(u,v) ⟺ friendship(v,u)`
- **BFS Optimality**: `∀ u,v: path_length(u,v) = shortest_path(u,v)`
- **Trust Bounds**: `∀ user: 0 ≤ trust_score(user) ≤ 1`
- **Match Ordering**: `∀ matches: sorted_by_compatibility_desc(matches)`

## 🚀 Performance & Optimization

### Caching Layer
- **Redis Integration**: Frequently accessed data caching
- **Smart Invalidation**: Automatic cache updates on data changes
- **Performance Monitoring**: BFS operation timing and metrics

### Scalability Features
- **Efficient Algorithms**: O(V + E) graph operations
- **Lazy Loading**: On-demand compatibility score calculation
- **Concurrent Safety**: Thread-safe operations for multi-user access

## 📈 Metrics & Results

### Test Results
- ✅ **125 total tests** (100% pass rate)
- ✅ **13 test suites** covering all components
- ✅ **26 property-based tests** for correctness
- ✅ **Code coverage** reports available

### Performance Benchmarks
- **BFS Operations**: Sub-millisecond for typical social graphs
- **API Response Times**: < 100ms for most endpoints
- **Trust Score Calculation**: Cached for optimal performance
- **Memory Usage**: Efficient graph representation

## 📚 Educational Value

This project demonstrates:
- **🏛️ Clean Architecture**: Proper separation of concerns
- **🔬 Property-Based Testing**: Formal verification techniques
- **📊 Graph Algorithms**: BFS, centrality, community detection
- **🌐 API Design**: RESTful principles with error handling
- **📱 Mobile Development**: React Native best practices
- **🔒 TypeScript**: Full type safety and interface design
- **🧪 TDD**: Test-driven development methodology

## 📋 Project Specifications

Complete specifications available in `.kiro/specs/vibecycle-core/`:
- **📄 requirements.md**: EARS-compliant functional requirements
- **🏗️ design.md**: Architecture and correctness properties  
- **✅ tasks.md**: Implementation plan and task breakdown

## 🚀 Getting Started for Development

1. **Clone the repository**
2. **Install dependencies**: `npm install`
3. **Run tests**: `npm test` (verify all 125 tests pass)
4. **Start backend**: `npm run dev`
5. **Start mobile app**: `cd vibecycle-mobile && npm start`
6. **Review specifications**: Check `.kiro/specs/` for requirements

## 🤝 Contributing

To extend the project:
1. Review specifications in `.kiro/specs/vibecycle-core/`
2. Add requirements following EARS patterns
3. Implement corresponding correctness properties
4. Write property-based tests for new features
5. Ensure all tests pass before committing

---

**🎉 This is a complete, production-ready dating application with sophisticated algorithms, comprehensive testing, and modern mobile interface. All 125 tests pass, demonstrating the correctness and reliability of the implementation.**

## 📖 For Claude Code Analysis

See `CLAUDE_INSTRUCTIONS.md` for detailed technical documentation, API usage examples, and development guidelines.