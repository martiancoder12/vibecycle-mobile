import { UserProfile, UserProfileValidator } from '../models/UserProfile';
import { UserRepository } from '../repositories/UserRepository';
import { DatabaseConnection } from '../repositories/DatabaseConnection';

/**
 * User Service providing high-level user profile management
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5
 */
export class UserService {
  private userRepository: UserRepository;

  constructor(db: DatabaseConnection) {
    this.userRepository = new UserRepository(db);
  }

  /**
   * Create a new user profile with comprehensive validation
   * Requirements: 1.1 - store user's interests, location, age, and dating preferences
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   * Requirements: 1.5 - persist all data immediately to prevent data loss
   */
  async createUserProfile(profileData: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserProfile> {
    // Additional business logic validation can be added here
    return await this.userRepository.createUser(profileData);
  }

  /**
   * Update user profile with validation
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   * Requirements: 1.3 - accept geographic coordinates and radius parameters
   * Requirements: 1.4 - store interests as structured list
   * Requirements: 1.5 - persist all data immediately to prevent data loss
   */
  async updateUserProfile(id: string, updates: Partial<Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>>): Promise<UserProfile> {
    return await this.userRepository.updateUser(id, updates);
  }

  /**
   * Get user profile by ID
   * Requirements: 1.1 - retrieve stored user data
   */
  async getUserProfile(id: string): Promise<UserProfile | null> {
    return await this.userRepository.getUserById(id);
  }

  /**
   * Delete user profile
   */
  async deleteUserProfile(id: string): Promise<boolean> {
    return await this.userRepository.deleteUser(id);
  }

  /**
   * Validate profile data without persisting
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   */
  validateProfileData(profileData: Partial<UserProfile>): { isValid: boolean; errors: string[] } {
    return UserProfileValidator.validateProfile(profileData);
  }

  /**
   * Get all users (for admin/testing purposes)
   */
  async getAllUsers(): Promise<UserProfile[]> {
    return await this.userRepository.getAllUsers();
  }
}