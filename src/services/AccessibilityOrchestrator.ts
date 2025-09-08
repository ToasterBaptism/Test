/**
 * Accessibility Orchestrator - Main coordination service
 * Orchestrates all services to provide accessibility assistance
 */

import {
  DetectionResult,
  TrajectoryPrediction,
  ImageFrame,
  GameState,
  UserSettings,
  InputAction,
  Result,
} from '../types';
import { screenCaptureService } from './ScreenCaptureService';
import { aiProcessingService } from './AIProcessingService';
import { inputSimulationService } from './InputSimulationService';
import { gameStateService } from './GameStateService';
import { settingsService } from './SettingsService';
import { createLogger } from './LoggerService';
import { useAppStore } from '../store';

const logger = createLogger('AccessibilityOrchestrator');

export class AccessibilityOrchestrator {
  private isRunning = false;
  private isInitialized = false;
  private frameProcessingInterval: NodeJS.Timeout | null = null;
  private gameAnalysisInterval: NodeJS.Timeout | null = null;
  private inputDecisionInterval: NodeJS.Timeout | null = null;
  
  // Performance tracking
  private frameCount = 0;
  private lastFrameTime = 0;
  private processingTimes: number[] = [];
  
  // Decision making state
  private lastDecisionTime = 0;
  private decisionCooldown = 100; // ms between decisions
  
  constructor() {
    this.initialize();
  }

  /**
   * Initialize the orchestrator
   */
  private async initialize(): Promise<void> {
    try {
      logger.info('Initializing Accessibility Orchestrator');
      
      // Initialize all services
      await this.initializeServices();
      
      // Setup frame processing
      this.setupFrameProcessing();
      
      // Setup game state monitoring
      this.setupGameStateMonitoring();
      
      this.isInitialized = true;
      
      // Update store
      const store = useAppStore.getState();
      store.setInitialized(true);
      
      logger.info('Accessibility Orchestrator initialized successfully');
      
    } catch (error) {
      logger.error('Failed to initialize Accessibility Orchestrator', error as Error);
      this.isInitialized = false;
    }
  }

  /**
   * Initialize all services
   */
  private async initializeServices(): Promise<void> {
    // Initialize input simulation service
    const inputResult = await inputSimulationService.initialize();
    if (!inputResult.success) {
      logger.warn('Input simulation service initialization failed', inputResult.message);
    }
    
    // Load AI model
    const aiResult = await aiProcessingService.loadModel('default_model');
    if (!aiResult.success) {
      logger.warn('AI model loading failed', aiResult.message);
    }
    
    logger.info('Services initialized');
  }

  /**
   * Setup frame processing pipeline
   */
  private setupFrameProcessing(): void {
    screenCaptureService.onFrameReady((frame: ImageFrame) => {
      this.processFrame(frame);
    });
  }

  /**
   * Setup game state monitoring
   */
  private setupGameStateMonitoring(): void {
    gameStateService.onStateChange((state: GameState) => {
      this.handleGameStateChange(state);
    });
  }

  /**
   * Start the accessibility assistance
   */
  async start(): Promise<Result<void>> {
    if (!this.isInitialized) {
      return { success: false, message: 'Orchestrator not initialized' };
    }

    if (this.isRunning) {
      return { success: false, message: 'Already running' };
    }

    try {
      logger.info('Starting accessibility assistance');
      
      // Get current settings
      const settings = settingsService.getSettings();
      
      // Start screen capture
      const captureResult = await screenCaptureService.startCapture({
        frameRate: settings.frameRate,
        quality: settings.processingQuality,
        enableDynamicROI: true,
      });
      
      if (!captureResult.success) {
        return captureResult;
      }
      
      // Start processing intervals
      this.startProcessingIntervals(settings);
      
      this.isRunning = true;
      
      // Update store
      const store = useAppStore.getState();
      store.setConnectionStatus('connected');
      
      logger.info('Accessibility assistance started successfully');
      return { success: true };
      
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to start accessibility assistance', err);
      return { success: false, error: err, message: 'Failed to start assistance' };
    }
  }

  /**
   * Stop the accessibility assistance
   */
  async stop(): Promise<Result<void>> {
    if (!this.isRunning) {
      return { success: false, message: 'Not running' };
    }

    try {
      logger.info('Stopping accessibility assistance');
      
      // Stop processing intervals
      this.stopProcessingIntervals();
      
      // Stop screen capture
      await screenCaptureService.stopCapture();
      
      // Clear input queue
      inputSimulationService.clearQueue();
      
      this.isRunning = false;
      
      // Update store
      const store = useAppStore.getState();
      store.setConnectionStatus('disconnected');
      
      logger.info('Accessibility assistance stopped successfully');
      return { success: true };
      
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to stop accessibility assistance', err);
      return { success: false, error: err, message: 'Failed to stop assistance' };
    }
  }

  /**
   * Start processing intervals
   */
  private startProcessingIntervals(settings: UserSettings): void {
    // Game analysis interval
    this.gameAnalysisInterval = setInterval(() => {
      this.analyzeGameState();
    }, 500); // Analyze game state every 500ms
    
    // Input decision interval
    this.inputDecisionInterval = setInterval(() => {
      this.makeInputDecisions();
    }, settings.inputDelay || 100);
  }

  /**
   * Stop processing intervals
   */
  private stopProcessingIntervals(): void {
    if (this.frameProcessingInterval) {
      clearInterval(this.frameProcessingInterval);
      this.frameProcessingInterval = null;
    }
    
    if (this.gameAnalysisInterval) {
      clearInterval(this.gameAnalysisInterval);
      this.gameAnalysisInterval = null;
    }
    
    if (this.inputDecisionInterval) {
      clearInterval(this.inputDecisionInterval);
      this.inputDecisionInterval = null;
    }
  }

  /**
   * Process individual frame
   */
  private async processFrame(frame: ImageFrame): Promise<void> {
    try {
      const startTime = Date.now();
      
      // Process frame with AI
      const detectionResult = await aiProcessingService.processFrame(frame);
      
      if (detectionResult.success && detectionResult.data) {
        // Update game state based on detection
        this.updateGameStateFromDetection(detectionResult.data);
        
        // Predict trajectory if ball detected
        if (detectionResult.data.ballDetected) {
          await this.updateTrajectoryPrediction();
        }
      }
      
      // Update performance metrics
      const processingTime = Date.now() - startTime;
      this.updatePerformanceMetrics(processingTime);
      
      this.frameCount++;
      this.lastFrameTime = Date.now();
      
    } catch (error) {
      logger.error('Error processing frame', error as Error);
    }
  }

  /**
   * Update game state from detection result
   */
  private updateGameStateFromDetection(detection: DetectionResult): void {
    const currentState = gameStateService.getCurrentState();
    const updates: Partial<GameState> = {};
    
    // Update ball position
    if (detection.ballDetected && detection.boundingBox) {
      updates.ballPosition = {
        x: detection.boundingBox.x + detection.boundingBox.width / 2,
        y: detection.boundingBox.y + detection.boundingBox.height / 2,
      };
    }
    
    // Determine if player can jump based on ball position and velocity
    if (detection.velocity) {
      const isMovingUp = detection.velocity.y < -50;
      updates.canJump = !isMovingUp; // Can't jump if ball is moving up quickly
    }
    
    // Update game phase based on ball presence and movement
    if (detection.ballDetected) {
      if (currentState.phase === 'menu' || currentState.phase === 'unknown') {
        updates.phase = 'gameplay';
      }
    }
    
    gameStateService.updateState(updates);
  }

  /**
   * Update trajectory prediction
   */
  private async updateTrajectoryPrediction(): Promise<void> {
    try {
      const recentDetections = aiProcessingService.getRecentDetections(10);
      const predictionResult = await aiProcessingService.predictTrajectory(recentDetections);
      
      if (predictionResult.success && predictionResult.data) {
        // Store prediction for decision making
        const store = useAppStore.getState();
        store.setTrajectoryPrediction(predictionResult.data);
      }
      
    } catch (error) {
      logger.error('Error updating trajectory prediction', error as Error);
    }
  }

  /**
   * Analyze current game state
   */
  private analyzeGameState(): void {
    try {
      const currentState = gameStateService.getCurrentState();
      const recentDetections = aiProcessingService.getRecentDetections(5);
      const displayMetrics = { width: 400, height: 800 }; // Default values
      
      // Analyze game state from detections
      const analysis = gameStateService.analyzeGameState(recentDetections, displayMetrics);
      
      // Update game state with analysis
      if (Object.keys(analysis).length > 0) {
        gameStateService.updateState(analysis);
      }
      
    } catch (error) {
      logger.error('Error analyzing game state', error as Error);
    }
  }

  /**
   * Make input decisions based on current state
   */
  private makeInputDecisions(): void {
    try {
      const now = Date.now();
      
      // Check decision cooldown
      if (now - this.lastDecisionTime < this.decisionCooldown) {
        return;
      }
      
      const gameState = gameStateService.getCurrentState();
      const store = useAppStore.getState();
      const trajectoryPrediction = store.trajectoryPrediction;
      const settings = settingsService.getSettings();
      
      // Only make decisions during gameplay
      if (gameState.phase !== 'gameplay') {
        return;
      }
      
      // Make decisions based on trajectory prediction
      if (trajectoryPrediction && trajectoryPrediction.confidence > settings.detectionThreshold) {
        const actions = this.decideActions(gameState, trajectoryPrediction, settings);
        
        // Queue actions
        actions.forEach(action => {
          inputSimulationService.queueAction(action);
        });
        
        if (actions.length > 0) {
          this.lastDecisionTime = now;
          logger.debug(`Queued ${actions.length} actions based on trajectory prediction`);
        }
      }
      
    } catch (error) {
      logger.error('Error making input decisions', error as Error);
    }
  }

  /**
   * Decide what actions to take based on game state and trajectory
   */
  private decideActions(
    gameState: GameState,
    trajectory: TrajectoryPrediction,
    settings: UserSettings
  ): InputAction[] {
    const actions: InputAction[] = [];
    const gameActions = inputSimulationService.createGameActions();
    const screenWidth = 400; // Default screen width
    const screenHeight = 800; // Default screen height
    
    // Simple decision logic based on trajectory
    if (trajectory.impactPoint && trajectory.timeToTarget) {
      const impactX = trajectory.impactPoint.x;
      const playerX = gameState.playerPosition?.x || screenWidth / 2;
      const distance = Math.abs(impactX - playerX);
      
      // Move towards impact point if it's far away
      if (distance > 50) {
        if (impactX < playerX) {
          actions.push(gameActions.moveLeft(screenWidth, screenHeight));
        } else {
          actions.push(gameActions.moveRight(screenWidth, screenHeight));
        }
      }
      
      // Jump if ball is coming down and we're close
      if (trajectory.timeToTarget < 2 && distance < 100 && gameState.canJump) {
        actions.push(gameActions.jump(screenWidth, screenHeight));
      }
      
      // Use boost if ball is far and we need to reach it quickly
      if (distance > 150 && trajectory.timeToTarget < 3 && gameState.isBoostAvailable) {
        actions.push(gameActions.boost(screenWidth, screenHeight));
      }
    }
    
    return actions;
  }

  /**
   * Handle game state changes
   */
  private handleGameStateChange(state: GameState): void {
    logger.info('Game state changed in orchestrator', { phase: state.phase });
    
    // Adjust processing based on game phase
    switch (state.phase) {
      case 'menu':
        // Reduce processing intensity in menu
        this.decisionCooldown = 500;
        break;
        
      case 'gameplay':
        // Increase processing intensity during gameplay
        this.decisionCooldown = 100;
        break;
        
      case 'pause':
        // Stop making input decisions when paused
        this.decisionCooldown = 1000;
        break;
        
      case 'end':
        // Clear input queue at end of game
        inputSimulationService.clearQueue();
        break;
    }
  }

  /**
   * Update performance metrics
   */
  private updatePerformanceMetrics(processingTime: number): void {
    this.processingTimes.push(processingTime);
    
    // Keep only recent processing times
    if (this.processingTimes.length > 100) {
      this.processingTimes.shift();
    }
    
    // Update store with performance metrics
    const store = useAppStore.getState();
    const avgProcessingTime = this.processingTimes.reduce((a, b) => a + b, 0) / this.processingTimes.length;
    const fps = this.frameCount > 0 ? 1000 / avgProcessingTime : 0;
    
    store.setPerformanceMetrics({
      inferenceTime: processingTime,
      frameProcessingTime: avgProcessingTime,
      memoryUsage: 60 + Math.random() * 20, // Simulated
      cpuUsage: 30 + Math.random() * 30, // Simulated
      batteryImpact: avgProcessingTime > 100 ? 'high' : avgProcessingTime > 50 ? 'medium' : 'low',
    });
  }

  /**
   * Get orchestrator status
   */
  getStatus(): {
    isInitialized: boolean;
    isRunning: boolean;
    frameCount: number;
    lastFrameTime: number;
    averageProcessingTime: number;
    currentFPS: number;
  } {
    const avgProcessingTime = this.processingTimes.length > 0
      ? this.processingTimes.reduce((a, b) => a + b, 0) / this.processingTimes.length
      : 0;
    
    const currentFPS = this.lastFrameTime > 0
      ? 1000 / (Date.now() - this.lastFrameTime)
      : 0;
    
    return {
      isInitialized: this.isInitialized,
      isRunning: this.isRunning,
      frameCount: this.frameCount,
      lastFrameTime: this.lastFrameTime,
      averageProcessingTime: avgProcessingTime,
      currentFPS: Math.min(currentFPS, 60), // Cap at 60 FPS
    };
  }

  /**
   * Update settings and reconfigure
   */
  async updateSettings(newSettings: Partial<UserSettings>): Promise<Result<void>> {
    try {
      // Update settings
      const result = await settingsService.updateSettings(newSettings);
      if (!result.success) {
        return result;
      }
      
      // Reconfigure if running
      if (this.isRunning) {
        // Stop and restart with new settings
        await this.stop();
        await this.start();
      }
      
      return { success: true };
      
    } catch (error) {
      const err = error as Error;
      logger.error('Error updating settings', err);
      return { success: false, error: err, message: 'Error updating settings' };
    }
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    logger.info('Cleaning up Accessibility Orchestrator');
    
    if (this.isRunning) {
      this.stop().catch(error => {
        logger.error('Error stopping during cleanup', error);
      });
    }
    
    this.stopProcessingIntervals();
    
    // Cleanup services
    screenCaptureService.cleanup();
    inputSimulationService.cleanup();
    gameStateService.cleanup();
    
    this.isInitialized = false;
    this.frameCount = 0;
    this.processingTimes = [];
  }
}

// Create singleton instance
export const accessibilityOrchestrator = new AccessibilityOrchestrator();
export default accessibilityOrchestrator;