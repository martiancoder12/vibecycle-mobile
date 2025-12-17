/**
 * Matching and discovery API routes
 * Requirements: 3.2, 4.2, 4.3, 4.4, 5.2, 6.2, 7.2
 */

import express, { Request, Response, NextFunction } from 'express';
import { MatchingEngine } from '../../models/MatchingEngine';
import { CommunityService } from '../../services/CommunityService';
import { TrustScoreService } from '../../services/TrustScoreService';
import { UserService } from '../../services/UserService';
import { validateMatchFilters, validatePagination } from '../middleware/validation';
import { MatchFilters } from '../../models/types';

export function createMatchRoutes(
  matchingEngine: MatchingEngine,
  communityService: CommunityService,
  trustScoreService: TrustScoreService,
  userService: UserService
): express.Router {
  const router = express.Router();

  /**
   * GET /matches - Retrieve ranked matches with filters
   * Requirements: 4.2 - order matches by compatibility score
   * Requirements: 4.3 - respect user preferences for filtering
   * Requirements: 7.2 - apply separation filters
   */
  router.get('/', validateMatchFilters, validatePagination, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.query;

      if (!userId || typeof userId !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Missing user ID',
          message: 'userId query parameter is required'
        });
        return;
      }

      // Check if user exists
      const userProfile = await userService.getUserProfile(userId);
      if (!userProfile) {
        res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${userId} does not exist`
        });
        return;
      }

      // Parse filters from query parameters
      const filters: MatchFilters = {};

      if (req.query.maxDegreesSeparation) {
        filters.maxDegreesSeparation = parseInt(req.query.maxDegreesSeparation as string);
      }

      if (req.query.ageRange) {
        try {
          filters.ageRange = JSON.parse(req.query.ageRange as string);
        } catch {
          // Validation middleware should have caught this
        }
      }

      if (req.query.maxDistance) {
        filters.maxDistance = parseFloat(req.query.maxDistance as string);
      }

      if (req.query.requiredInterests) {
        try {
          filters.requiredInterests = JSON.parse(req.query.requiredInterests as string);
        } catch {
          // Validation middleware should have caught this
        }
      }

      // Generate matches
      const matches = matchingEngine.generateMatches(userId, filters);

      // Apply pagination
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedMatches = matches.slice(startIndex, endIndex);

      // Generate suggestions if no matches found
      let suggestions: string[] = [];
      if (matches.length === 0) {
        suggestions = matchingEngine.generateMatchSuggestions(userId, filters);
      }

      res.json({
        success: true,
        data: {
          matches: paginatedMatches,
          pagination: {
            page,
            limit,
            total: matches.length,
            totalPages: Math.ceil(matches.length / limit)
          },
          suggestions: suggestions.length > 0 ? suggestions : undefined
        }
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /communities/:interest - Interest-based browsing
   * Requirements: 5.2 - display users in community who meet compatibility criteria
   */
  router.get('/communities/:interest', validateMatchFilters, validatePagination, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { interest } = req.params;
      const { userId } = req.query;

      if (!userId || typeof userId !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Missing user ID',
          message: 'userId query parameter is required'
        });
        return;
      }

      if (!interest) {
        res.status(400).json({
          success: false,
          error: 'Missing interest',
          message: 'Interest parameter is required'
        });
        return;
      }

      // Check if user exists
      const userProfile = await userService.getUserProfile(userId);
      if (!userProfile) {
        res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${userId} does not exist`
        });
        return;
      }

      // Parse filters from query parameters
      const filters: any = { interestName: interest };

      if (req.query.maxDegreesSeparation) {
        filters.maxDegreesSeparation = parseInt(req.query.maxDegreesSeparation as string);
      }

      if (req.query.ageRange) {
        try {
          filters.ageRange = JSON.parse(req.query.ageRange as string);
        } catch {
          // Validation middleware should have caught this
        }
      }

      if (req.query.maxDistance) {
        filters.maxDistance = parseFloat(req.query.maxDistance as string);
      }

      // Browse community matches
      const communityMatches = communityService.browseCommunityMatches(userId, filters);

      // Apply pagination
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedMatches = communityMatches.slice(startIndex, endIndex);

      // Get community information
      const community = communityService.getCommunityByInterest(interest);

      res.json({
        success: true,
        data: {
          community: community ? {
            id: community.id,
            name: community.name,
            description: community.description,
            memberCount: community.memberCount
          } : null,
          matches: paginatedMatches,
          pagination: {
            page,
            limit,
            total: communityMatches.length,
            totalPages: Math.ceil(communityMatches.length / limit)
          }
        }
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}