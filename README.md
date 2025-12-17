# VibeCycle Core

A graph-based dating application that leverages social networks to facilitate warm introductions and reduce the cold-start problem inherent in traditional dating apps.

## Features

- **Social Graph Processing**: Uses graph algorithms to connect users through mutual friends
- **Compatibility Scoring**: Multi-factor scoring system considering social proximity, interests, location, and preferences
- **Trust Metrics**: Calculates user credibility using graph centrality metrics
- **Property-Based Testing**: Comprehensive testing using fast-check for correctness validation

## Project Structure

```
src/
├── models/           # Core data models and interfaces
├── services/         # Business logic layer
├── repositories/     # Data access layer
├── api/             # REST API endpoints and controllers
└── VibeCycleApp.ts  # Main application class
```

## Getting Started

### Prerequisites

- Node.js 18+
- TypeScript 5+

### Installation

```bash
npm install
```

### Development

```bash
# Build the project
npm run build

# Run in development mode
npm run dev

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Lint code
npm run lint

# Format code
npm run format
```

## Core Components

### Social Graph
- Adjacency list implementation optimized for sparse social networks
- BFS algorithms for degree-of-separation calculations
- Trust score computation using centrality metrics

### Matching Engine
- Multi-factor compatibility scoring
- Filtering by age, location, and social proximity
- Ranking algorithms for optimal match ordering

### User Profiles
- Comprehensive validation for user data
- Geographic coordinate handling
- Interest and preference management

## Testing

The project uses a dual testing approach:

- **Unit Tests**: Specific examples and edge cases using Jest
- **Property-Based Tests**: Universal properties using fast-check (100+ iterations per property)

## Requirements Coverage

This implementation covers all requirements from the VibeCycle specification:
- User profile management (Requirements 1.1-1.5)
- Social graph construction (Requirements 2.1-2.5)
- Connection analysis (Requirements 3.1-3.5)
- Compatibility matching (Requirements 4.1-4.5)
- Interest communities (Requirements 5.1-5.5)
- Trust scoring (Requirements 6.1-6.5)
- Filtering capabilities (Requirements 7.1-7.5)
- Performance optimization (Requirements 8.1-8.5)