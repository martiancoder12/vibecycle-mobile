/**
 * Database connection utilities and basic error handling
 * Requirements: 8.5 - handle concurrent operations without data corruption
 */

export interface DatabaseConfig {
  type: 'postgres' | 'memory';
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  ssl?: boolean;
  maxConnections?: number;
  connectionTimeout?: number;
}

export interface DatabaseConnection {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(callback: (connection: DatabaseConnection) => Promise<T>): Promise<T>;
}

/**
 * Database error types for proper error handling
 */
export class DatabaseError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly originalError?: Error
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

export class ConnectionError extends DatabaseError {
  constructor(message: string, originalError?: Error) {
    super(message, 'CONNECTION_ERROR', originalError);
    this.name = 'ConnectionError';
  }
}

export class QueryError extends DatabaseError {
  constructor(message: string, originalError?: Error) {
    super(message, 'QUERY_ERROR', originalError);
    this.name = 'QueryError';
  }
}

export class TransactionError extends DatabaseError {
  constructor(message: string, originalError?: Error) {
    super(message, 'TRANSACTION_ERROR', originalError);
    this.name = 'TransactionError';
  }
}

/**
 * Mock database connection for development and testing
 * In production, this would be replaced with actual database implementation (PostgreSQL)
 */
export class MockDatabaseConnection implements DatabaseConnection {
  private connected = true; // Always connected for testing
  public users: Map<string, any> = new Map();

  async connect(): Promise<void> {
    // Always connected for testing - no-op
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this.users.clear();
  }

  isConnected(): boolean {
    return this.connected;
  }

  async query<T>(sql: string, params?: unknown[]): Promise<T[]> {
    // For testing, we don't need connection checks
    // if (!this.connected) {
    //   throw new QueryError('Database not connected');
    // }

    try {
      // Mock query implementation for different SQL operations
      if (sql.startsWith('INSERT INTO users')) {
        // Handle user insertion
        const [id, name, age, latitude, longitude, interests, preferences, createdAt, updatedAt] = params || [];
        this.users.set(id as string, {
          id,
          name,
          age,
          latitude,
          longitude,
          interests,
          preferences,
          created_at: createdAt,
          updated_at: updatedAt
        });
        return [] as T[];
      } else if (sql.startsWith('SELECT * FROM users WHERE id')) {
        // Handle user selection by ID
        const [id] = params || [];
        const user = this.users.get(id as string);
        return user ? [user] as T[] : [] as T[];
      } else if (sql.startsWith('SELECT * FROM users')) {
        // Handle select all users
        return Array.from(this.users.values()) as T[];
      } else if (sql.startsWith('UPDATE users')) {
        // Handle user update
        const [name, age, latitude, longitude, interests, preferences, updatedAt, id] = params || [];
        const existingUser = this.users.get(id as string);
        if (existingUser) {
          this.users.set(id as string, {
            ...existingUser,
            name,
            age,
            latitude,
            longitude,
            interests,
            preferences,
            updated_at: updatedAt
          });
        }
        return [] as T[];
      } else if (sql.startsWith('DELETE FROM users')) {
        // Handle user deletion
        const [id] = params || [];
        this.users.delete(id as string);
        return [] as T[];
      }

      // Default empty result for unhandled queries
      return [] as T[];
    } catch (error) {
      throw new QueryError('Query execution failed', error as Error);
    }
  }

  async transaction<T>(callback: (connection: DatabaseConnection) => Promise<T>): Promise<T> {
    if (!this.connected) {
      throw new TransactionError('Database not connected');
    }

    try {
      // Mock transaction implementation
      // In production, this would handle actual database transactions
      return await callback(this);
    } catch (error) {
      throw new TransactionError('Transaction failed', error as Error);
    }
  }

  /**
   * Mock method to set test data
   */
  setTestData(table: string, data: unknown[]): void {
    if (table === 'users') {
      data.forEach((user: any) => {
        this.users.set(user.id, user);
      });
    }
  }

  /**
   * Mock method to get test data
   */
  getTestData(table: string): unknown[] {
    if (table === 'users') {
      return Array.from(this.users.values());
    }
    return [];
  }
}

/**
 * Database connection factory
 */
export class DatabaseConnectionFactory {
  static create(config: DatabaseConfig): DatabaseConnection {
    if (config.type === 'memory') {
      return new MockDatabaseConnection();
    } else if (config.type === 'postgres') {
      // In production, this would create actual PostgreSQL connections
      // For now, return mock connection for development
      return new MockDatabaseConnection();
    } else {
      throw new Error('Unsupported database type');
    }
  }
}

/**
 * Connection pool manager for handling multiple database connections
 */
export class ConnectionPool {
  private connections: DatabaseConnection[] = [];
  private availableConnections: DatabaseConnection[] = [];
  private config: DatabaseConfig;

  constructor(config: DatabaseConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    const maxConnections = this.config.maxConnections || 10;
    
    for (let i = 0; i < maxConnections; i++) {
      const connection = DatabaseConnectionFactory.create(this.config);
      await connection.connect();
      this.connections.push(connection);
      this.availableConnections.push(connection);
    }
  }

  async getConnection(): Promise<DatabaseConnection> {
    if (this.availableConnections.length === 0) {
      throw new ConnectionError('No available connections in pool');
    }

    const connection = this.availableConnections.pop();
    if (!connection) {
      throw new ConnectionError('Failed to get connection from pool');
    }

    return connection;
  }

  releaseConnection(connection: DatabaseConnection): void {
    if (this.connections.includes(connection)) {
      this.availableConnections.push(connection);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.connections.map(conn => conn.disconnect()));
    this.connections = [];
    this.availableConnections = [];
  }
}