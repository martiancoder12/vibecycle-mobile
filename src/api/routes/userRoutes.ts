/**
 * User management API routes
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5
 */

import express, { Request, Response, NextFunction } from 'express';
import { UserService } from '../../services/UserService';
import { SocialGraph } from '../../models/SocialGraph';
import { TrustScoreService } from '../../services/TrustScoreService';
import { UserProfile } from '../../models/UserProfile';
import { validateUserProfile, validateUserUpdate } from '../middleware/validation';

export function createUserRoutes(
  userService: UserService, 
  socialGraph: SocialGraph, 
  trustScoreService: TrustScoreService
): express.Router {
  const router = express.Router();

  /**
   * POST /users - Create a new user profile
   * Requirements: 1.1 - store user's interests, location, age, and dating preferences
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   * Requirements: 1.5 - persist all data immediately to prevent data loss
   */
  router.post('/', validateUserProfile, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profileData = req.body;
      
      // Create user profile
      const userProfile = await userService.createUserProfile(profileData);
      
      // Add user to social graph
      socialGraph.addUser(userProfile.id);
      
      res.status(201).json({
        success: true,
        data: userProfile,
        message: 'User profile created successfully'
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /users/:id - Retrieve user profile by ID
   * Requirements: 1.1 - retrieve stored user data
   */
  router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Missing user ID',
          message: 'User ID parameter is required'
        });
        return;
      }
      
      const userProfile = await userService.getUserProfile(id);
      
      if (!userProfile) {
        res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${id} does not exist`
        });
        return;
      }

      res.json({
        success: true,
        data: userProfile
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * PUT /users/:id - Update user profile
   * Requirements: 1.2 - validate all required fields are present and properly formatted
   * Requirements: 1.3 - accept geographic coordinates and radius parameters
   * Requirements: 1.4 - store interests as structured list
   * Requirements: 1.5 - persist all data immediately to prevent data loss
   */
  router.put('/:id', validateUserUpdate, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Missing user ID',
          message: 'User ID parameter is required'
        });
        return;
      }

      // Check if user exists
      const existingUser = await userService.getUserProfile(id);
      if (!existingUser) {
        res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${id} does not exist`
        });
        return;
      }

      // Update user profile
      const updatedProfile = await userService.updateUserProfile(id, updates);

      res.json({
        success: true,
        data: updatedProfile,
        message: 'User profile updated successfully'
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /users/:id/trust-score - Get user's trust score
   * Requirements: 6.2 - show numerical rating and explain contributing factors
   */
  router.get('/:id/trust-score', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Missing user ID',
          message: 'User ID parameter is required'
        });
        return;
      }

      // Check if user exists
      const userProfile = await userService.getUserProfile(id);
      if (!userProfile) {
        res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${id} does not exist`
        });
        return;
      }

      // Get trust score display information
      const trustScoreDisplay = trustScoreService.getTrustScoreDisplay(id, userProfile);

      res.json({
        success: true,
        data: trustScoreDisplay
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /users/:id/connections - Get degree of separation info
   * Requirements: 3.2 - show exact degree of separation and mutual friend names
   */
  router.get('/:id/connections', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { targetUserId } = req.query;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Missing user ID',
          message: 'User ID parameter is required'
        });
        return;
      }

      // Check if user exists
      const userProfile = await userService.getUserProfile(id);
      if (!userProfile) {
        res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${id} does not exist`
        });
        return;
      }

      if (!targetUserId || typeof targetUserId !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Missing target user ID',
          message: 'targetUserId query parameter is required'
        });
        return;
      }

      // Check if target user exists
      const targetProfile = await userService.getUserProfile(targetUserId);
      if (!targetProfile) {
        res.status(404).json({
          success: false,
          error: 'Target user not found',
          message: `Target user with ID ${targetUserId} does not exist`
        });
        return;
      }

      // Get connection information
      const degreesOfSeparation = socialGraph.getDegreesOfSeparation(id, targetUserId);
      const mutualFriends = socialGraph.getMutualFriends(id, targetUserId);

      // Get mutual friend profiles
      const mutualFriendProfiles = await Promise.all(
        mutualFriends.map(friendId => userService.getUserProfile(friendId))
      );

      const connectionInfo = {
        userId: id,
        targetUserId,
        degreesOfSeparation: degreesOfSeparation === -1 ? null : degreesOfSeparation,
        connected: degreesOfSeparation !== -1,
        mutualFriends: mutualFriendProfiles.filter(profile => profile !== null).map(profile => ({
          id: profile!.id,
          name: profile!.name
        }))
      };

      res.json({
        success: true,
        data: connectionInfo
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}