import { UserProfile, UserProfileValidator } from '../models/UserProfile';
import { DatabaseConnection, DatabaseError, QueryError } from './DatabaseConnection';

/**
 * User Repository for managing user profile persistence
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5
 */
export class UserRepository {
  constructor(private db: DatabaseConnection) {}

  /**
   * Create a new user profile with validation
   * Requirements: 1.1 - store user's interests, location, age, and dating preferences
   * Requirements: 1.5 - persist all data immediately to prevent data loss
   */
  async createUser(profileData: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserProfile> {
    // Validate input data
    const validation = UserProfileValidator.validateProfile(profileData);
    if (!validation.isValid) {
      throw new DatabaseError(`Validation failed: ${validation.errors.join(', ')}`);
    }

    const now = new Date();
    const profile: UserProfile = {
      id: this.generateId(),
      ...profileData,
      createdAt: now,
      updatedAt: now
    };

    try {
      // In a real implementation, this would execute SQL INSERT
      // For now, using mock database functionality
      await this.db.query(
        'INSERT INTO users (id, name, age, latitude, longitude, interests, preferences, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          profile.id,
          profile.name,
          profile.age,
          profile.location.latitude,
          profile.location.longitude,
          JSON.stringify(profile.interests),
          JSON.stringify(profile.preferences),
          profile.createdAt,
          profile.updatedAt
        ]
      );

      return profile;
    } catch (error) {
      throw new QueryError('Failed to create user profile', error as Error);
    }
  }

  /**
   * Update an existing user profile with validation
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   * Requirements: 1.5 - persist all data immediately to prevent data loss
   */
  async updateUser(id: string, updates: Partial<Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>>): Promise<UserProfile> {
    // Get existing profile
    const existingProfile = await this.getUserById(id);
    if (!existingProfile) {
      throw new DatabaseError(`User with id ${id} not found`);
    }

    // Merge updates with existing data
    const updatedData = {
      ...existingProfile,
      ...updates,
      updatedAt: new Date()
    };

    // Validate the complete updated profile
    const validation = UserProfileValidator.validateProfile(updatedData);
    if (!validation.isValid) {
      throw new DatabaseError(`Validation failed: ${validation.errors.join(', ')}`);
    }

    try {
      // In a real implementation, this would execute SQL UPDATE
      await this.db.query(
        'UPDATE users SET name = ?, age = ?, latitude = ?, longitude = ?, interests = ?, preferences = ?, updated_at = ? WHERE id = ?',
        [
          updatedData.name,
          updatedData.age,
          updatedData.location.latitude,
          updatedData.location.longitude,
          JSON.stringify(updatedData.interests),
          JSON.stringify(updatedData.preferences),
          updatedData.updatedAt,
          id
        ]
      );

      return updatedData;
    } catch (error) {
      throw new QueryError('Failed to update user profile', error as Error);
    }
  }

  /**
   * Retrieve a user profile by ID
   * Requirements: 1.1 - retrieve stored user data
   */
  async getUserById(id: string): Promise<UserProfile | null> {
    try {
      const results = await this.db.query<any>(
        'SELECT * FROM users WHERE id = ?',
        [id]
      );

      if (results.length === 0) {
        return null;
      }

      const row = results[0];
      return {
        id: row.id,
        name: row.name,
        age: row.age,
        location: {
          latitude: row.latitude,
          longitude: row.longitude
        },
        interests: JSON.parse(row.interests),
        preferences: JSON.parse(row.preferences),
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      };
    } catch (error) {
      throw new QueryError('Failed to retrieve user profile', error as Error);
    }
  }

  /**
   * Delete a user profile
   */
  async deleteUser(id: string): Promise<boolean> {
    try {
      await this.db.query('DELETE FROM users WHERE id = ?', [id]);
      return true;
    } catch (error) {
      throw new QueryError('Failed to delete user profile', error as Error);
    }
  }

  /**
   * Get all users (for testing and admin purposes)
   */
  async getAllUsers(): Promise<UserProfile[]> {
    try {
      const results = await this.db.query<any>('SELECT * FROM users');
      
      return results.map(row => ({
        id: row.id,
        name: row.name,
        age: row.age,
        location: {
          latitude: row.latitude,
          longitude: row.longitude
        },
        interests: JSON.parse(row.interests),
        preferences: JSON.parse(row.preferences),
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      }));
    } catch (error) {
      throw new QueryError('Failed to retrieve all users', error as Error);
    }
  }

  /**
   * Generate a unique ID for new users
   * In production, this would use UUID or database auto-increment
   */
  private generateId(): string {
    return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}