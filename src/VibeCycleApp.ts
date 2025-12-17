/**
 * Main VibeCycle application class
 * Coordinates all system components
 */

import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { AdjacencyListGraph, SocialGraph } from './models/SocialGraph';
import { VibeCycleMatchingEngine, MatchingEngine } from './models/MatchingEngine';
import { DatabaseConnection, DatabaseConnectionFactory, DatabaseConfig } from './repositories/DatabaseConnection';
import { UserService } from './services/UserService';
import { TrustScoreService } from './services/TrustScoreService';
import { CommunityService } from './services/CommunityService';
import { FriendshipService } from './services/FriendshipService';
import { createUserRoutes } from './api/routes/userRoutes';
import { createMatchRoutes } from './api/routes/matchRoutes';
import { errorHandler } from './api/middleware/errorHandler';

export interface VibeCycleConfig {
  database: DatabaseConfig;
  server?: {
    port: number;
    host: string;
  };
}

/**
 * Main application class that coordinates all VibeCycle components
 */
export class VibeCycleApp {
  private app: Express;
  private socialGraph: SocialGraph;
  private matchingEngine: MatchingEngine;
  private databaseConnection: DatabaseConnection;
  private userService: UserService;
  private trustScoreService: TrustScoreService;
  private communityService: CommunityService;
  private friendshipService: FriendshipService;
  private isInitialized = false;
  private server: any;
  private config: VibeCycleConfig;

  constructor(config?: VibeCycleConfig) {
    // Use default config if none provided
    this.config = config || {
      database: { type: 'memory' },
      server: { port: 3000, host: 'localhost' }
    };

    this.app = express();
    this.socialGraph = new AdjacencyListGraph();
    this.matchingEngine = new VibeCycleMatchingEngine(this.socialGraph);
    this.databaseConnection = DatabaseConnectionFactory.create(this.config.database);
    this.userService = new UserService(this.databaseConnection);
    this.trustScoreService = new TrustScoreService(this.socialGraph);
    this.communityService = new CommunityService(this.socialGraph, this.matchingEngine);
    this.friendshipService = new FriendshipService(this.databaseConnection, this.socialGraph);

    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * Setup Express middleware
   */
  private setupMiddleware(): void {
    this.app.use(helmet());
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
  }

  /**
   * Setup API routes
   */
  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        ready: this.isReady()
      });
    });

    // API routes
    this.app.use('/api/users', createUserRoutes(this.userService, this.socialGraph, this.trustScoreService));
    this.app.use('/api/matches', createMatchRoutes(this.matchingEngine, this.communityService, this.trustScoreService, this.userService));
    this.app.use('/api/friendships', this.createFriendshipRoutes());
  }

  /**
   * Setup error handling middleware
   */
  private setupErrorHandling(): void {
    this.app.use(errorHandler);
  }

  /**
   * Initialize the application
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      await this.databaseConnection.connect();
      this.isInitialized = true;
    } catch (error) {
      throw new Error(`Failed to initialize VibeCycle: ${(error as Error).message}`);
    }
  }

  /**
   * Start the Express server
   */
  async start(): Promise<void> {
    await this.initialize();
    
    const port = this.config?.server?.port || 3000;
    const host = this.config?.server?.host || 'localhost';

    this.server = this.app.listen(port, host, () => {
      console.log(`VibeCycle server running on http://${host}:${port}`);
    });
  }

  /**
   * Stop the Express server
   */
  async stop(): Promise<void> {
    if (this.server) {
      await new Promise<void>((resolve) => {
        this.server.close(() => resolve());
      });
    }
  }

  /**
   * Shutdown the application
   */
  async shutdown(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      await this.stop();
      await this.databaseConnection.disconnect();
      this.isInitialized = false;
    } catch (error) {
      throw new Error(`Failed to shutdown VibeCycle: ${(error as Error).message}`);
    }
  }

  /**
   * Get the social graph instance
   */
  getSocialGraph(): SocialGraph {
    return this.socialGraph;
  }

  /**
   * Get the matching engine instance
   */
  getMatchingEngine(): MatchingEngine {
    return this.matchingEngine;
  }

  /**
   * Get the database connection instance
   */
  getDatabaseConnection(): DatabaseConnection {
    return this.databaseConnection;
  }

  /**
   * Create friendship routes
   * Requirements: 2.1, 2.2, 2.3, 2.5
   */
  private createFriendshipRoutes(): express.Router {
    const router = express.Router();

    /**
     * POST /friendships - Send a friend request
     * Requirements: 2.1 - create pending connection between users
     */
    router.post('/', async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
      try {
        const { fromUserId, toUserId } = req.body;

        if (!fromUserId || !toUserId) {
          res.status(400).json({
            success: false,
            error: 'Missing required fields',
            message: 'Both fromUserId and toUserId are required'
          });
          return;
        }

        // Check if users exist
        const fromUser = await this.userService.getUserProfile(fromUserId);
        const toUser = await this.userService.getUserProfile(toUserId);

        if (!fromUser) {
          res.status(404).json({
            success: false,
            error: 'User not found',
            message: `User with ID ${fromUserId} does not exist`
          });
          return;
        }

        if (!toUser) {
          res.status(404).json({
            success: false,
            error: 'User not found',
            message: `User with ID ${toUserId} does not exist`
          });
          return;
        }

        const friendRequest = await this.friendshipService.sendFriendRequest(fromUserId, toUserId);

        res.status(201).json({
          success: true,
          data: friendRequest,
          message: 'Friend request sent successfully'
        });
      } catch (error) {
        next(error);
      }
    });

    /**
     * PUT /friendships/:id/accept - Accept a friend request
     * Requirements: 2.2 - create bidirectional edge in social graph
     */
    router.put('/:id/accept', async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
      try {
        const { id } = req.params;

        if (!id) {
          res.status(400).json({
            success: false,
            error: 'Missing request ID',
            message: 'Friend request ID parameter is required'
          });
          return;
        }

        // Check if request exists
        const existingRequest = await this.friendshipService.getFriendRequestById(id);
        if (!existingRequest) {
          res.status(404).json({
            success: false,
            error: 'Friend request not found',
            message: `Friend request with ID ${id} does not exist`
          });
          return;
        }

        const friendship = await this.friendshipService.acceptFriendRequest(id);

        res.json({
          success: true,
          data: friendship,
          message: 'Friend request accepted successfully'
        });
      } catch (error) {
        next(error);
      }
    });

    /**
     * PUT /friendships/:id/reject - Reject a friend request
     * Requirements: 2.3 - remove pending connection and prevent duplicates
     */
    router.put('/:id/reject', async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
      try {
        const { id } = req.params;

        if (!id) {
          res.status(400).json({
            success: false,
            error: 'Missing request ID',
            message: 'Friend request ID parameter is required'
          });
          return;
        }

        // Check if request exists
        const existingRequest = await this.friendshipService.getFriendRequestById(id);
        if (!existingRequest) {
          res.status(404).json({
            success: false,
            error: 'Friend request not found',
            message: `Friend request with ID ${id} does not exist`
          });
          return;
        }

        const rejectedRequest = await this.friendshipService.rejectFriendRequest(id);

        res.json({
          success: true,
          data: rejectedRequest,
          message: 'Friend request rejected successfully'
        });
      } catch (error) {
        next(error);
      }
    });

    /**
     * DELETE /friendships/:id - Remove a friendship
     * Requirements: 2.5 - delete bidirectional edge and recalculate metrics
     */
    router.delete('/:id', async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
      try {
        const { id } = req.params;

        if (!id) {
          res.status(400).json({
            success: false,
            error: 'Missing friendship ID',
            message: 'Friendship ID parameter is required'
          });
          return;
        }

        // Check if friendship exists
        const existingFriendship = await this.friendshipService.getFriendshipById(id);
        if (!existingFriendship) {
          res.status(404).json({
            success: false,
            error: 'Friendship not found',
            message: `Friendship with ID ${id} does not exist`
          });
          return;
        }

        const success = await this.friendshipService.removeFriendship(id);

        if (success) {
          res.json({
            success: true,
            message: 'Friendship removed successfully'
          });
        } else {
          res.status(500).json({
            success: false,
            error: 'Failed to remove friendship',
            message: 'An error occurred while removing the friendship'
          });
        }
      } catch (error) {
        next(error);
      }
    });

    return router;
  }

  /**
   * Get the Express app instance
   */
  getApp(): Express {
    return this.app;
  }

  /**
   * Get the user service instance
   */
  getUserService(): UserService {
    return this.userService;
  }

  /**
   * Get the trust score service instance
   */
  getTrustScoreService(): TrustScoreService {
    return this.trustScoreService;
  }

  /**
   * Get the community service instance
   */
  getCommunityService(): CommunityService {
    return this.communityService;
  }

  /**
   * Get the friendship service instance
   */
  getFriendshipService(): FriendshipService {
    return this.friendshipService;
  }

  /**
   * Check if the application is initialized
   */
  isReady(): boolean {
    return this.isInitialized && this.databaseConnection.isConnected();
  }
}