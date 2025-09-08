/**
 * Game State Service - React Native implementation
 * Manages game state tracking and analysis
 */

import {
  IGameStateService,
  GameState,
} from '../types';
import { createLogger } from './LoggerService';
import { useAppStore } from '../store';

const logger = createLogger('GameStateService');

export class GameStateService implements IGameStateService {
  private currentState: GameState;
  private stateChangeCallbacks: ((state: GameState) => void)[] = [];
  private stateHistory: { state: GameState; timestamp: number }[] = [];
  private maxHistorySize = 50;

  constructor() {
    this.currentState = this.getInitialState();
    this.initialize();
  }

  /**
   * Get initial game state
   */
  private getInitialState(): GameState {
    return {
      phase: 'unknown',
      score: { player: 0, opponent: 0 },
      gameMode: 'casual',
      isBoostAvailable: false,
      canJump: true,
      isOnGround: true,
    };
  }

  /**
   * Initialize the game state service
   */
  private initialize(): void {
    logger.info('Initializing Game State Service');
    
    // Update store with initial state
    const store = useAppStore.getState();
    store.updateGameState(this.currentState);
    
    logger.info('Game State Service initialized');
  }

  /**
   * Get current game state
   */
  getCurrentState(): GameState {
    return { ...this.currentState };
  }

  /**
   * Update game state
   */
  updateState(newState: Partial<GameState>): void {
    try {
      const previousState = { ...this.currentState };
      this.currentState = { ...this.currentState, ...newState };
      
      // Add to history
      this.addToHistory(this.currentState);
      
      // Update store
      const store = useAppStore.getState();
      store.updateGameState(this.currentState);
      
      // Notify callbacks
      this.notifyStateChangeCallbacks(this.currentState);
      
      // Log significant state changes
      this.logStateChanges(previousState, this.currentState);
      
    } catch (error) {
      logger.error('Error updating game state', error as Error);
    }
  }

  /**
   * Reset game state to initial values
   */
  resetState(): void {
    try {
      logger.info('Resetting game state');
      
      const previousState = { ...this.currentState };
      this.currentState = this.getInitialState();
      
      // Add to history
      this.addToHistory(this.currentState);
      
      // Update store
      const store = useAppStore.getState();
      store.resetGameState();
      
      // Notify callbacks
      this.notifyStateChangeCallbacks(this.currentState);
      
      logger.info('Game state reset successfully');
      
    } catch (error) {
      logger.error('Error resetting game state', error as Error);
    }
  }

  /**
   * Add state change callback
   */
  onStateChange(callback: (state: GameState) => void): void {
    this.stateChangeCallbacks.push(callback);
    logger.debug(`State change callback added. Total callbacks: ${this.stateChangeCallbacks.length}`);
  }

  /**
   * Remove state change callback
   */
  removeStateChangeCallback(callback: (state: GameState) => void): void {
    const index = this.stateChangeCallbacks.indexOf(callback);
    if (index > -1) {
      this.stateChangeCallbacks.splice(index, 1);
      logger.debug(`State change callback removed. Total callbacks: ${this.stateChangeCallbacks.length}`);
    }
  }

  /**
   * Notify all state change callbacks
   */
  private notifyStateChangeCallbacks(state: GameState): void {
    this.stateChangeCallbacks.forEach(callback => {
      try {
        callback(state);
      } catch (error) {
        logger.error('Error in state change callback', error as Error);
      }
    });
  }

  /**
   * Add state to history
   */
  private addToHistory(state: GameState): void {
    this.stateHistory.push({
      state: { ...state },
      timestamp: Date.now(),
    });
    
    // Limit history size
    if (this.stateHistory.length > this.maxHistorySize) {
      this.stateHistory.shift();
    }
  }

  /**
   * Log significant state changes
   */
  private logStateChanges(previous: GameState, current: GameState): void {
    // Log phase changes
    if (previous.phase !== current.phase) {
      logger.info('Game phase changed', { 
        from: previous.phase, 
        to: current.phase 
      });
    }
    
    // Log score changes
    if (previous.score.player !== current.score.player || 
        previous.score.opponent !== current.score.opponent) {
      logger.info('Score changed', { 
        from: previous.score, 
        to: current.score 
      });
    }
    
    // Log game mode changes
    if (previous.gameMode !== current.gameMode) {
      logger.info('Game mode changed', { 
        from: previous.gameMode, 
        to: current.gameMode 
      });
    }
    
    // Log boost availability changes
    if (previous.isBoostAvailable !== current.isBoostAvailable) {
      logger.debug('Boost availability changed', { 
        available: current.isBoostAvailable 
      });
    }
    
    // Log jump availability changes
    if (previous.canJump !== current.canJump) {
      logger.debug('Jump availability changed', { 
        canJump: current.canJump 
      });
    }
    
    // Log ground state changes
    if (previous.isOnGround !== current.isOnGround) {
      logger.debug('Ground state changed', { 
        isOnGround: current.isOnGround 
      });
    }
  }

  /**
   * Analyze game state from detection results
   */
  analyzeGameState(detectionResults: any[], screenMetrics: any): Partial<GameState> {
    try {
      const analysis: Partial<GameState> = {};
      
      // Analyze game phase based on UI elements and ball presence
      analysis.phase = this.analyzeGamePhase(detectionResults, screenMetrics);
      
      // Analyze player capabilities
      const capabilities = this.analyzePlayerCapabilities(detectionResults);
      analysis.isBoostAvailable = capabilities.boost;
      analysis.canJump = capabilities.jump;
      analysis.isOnGround = capabilities.onGround;
      
      // Analyze ball and player positions
      const positions = this.analyzePositions(detectionResults, screenMetrics);
      analysis.ballPosition = positions.ball;
      analysis.playerPosition = positions.player;
      
      return analysis;
      
    } catch (error) {
      logger.error('Error analyzing game state', error as Error);
      return {};
    }
  }

  /**
   * Analyze current game phase
   */
  private analyzeGamePhase(detectionResults: any[], screenMetrics: any): GameState['phase'] {
    // This is a simplified implementation
    // In practice, this would analyze UI elements, text, and game state indicators
    
    const ballDetected = detectionResults.some(result => result.ballDetected);
    const hasMovement = detectionResults.some(result => result.velocity);
    
    if (!ballDetected) {
      return 'menu'; // Likely in menu if no ball detected
    }
    
    if (ballDetected && hasMovement) {
      return 'gameplay'; // Ball is moving, likely in gameplay
    }
    
    if (ballDetected && !hasMovement) {
      return 'pause'; // Ball present but not moving, might be paused
    }
    
    return 'unknown';
  }

  /**
   * Analyze player capabilities
   */
  private analyzePlayerCapabilities(detectionResults: any[]): {
    boost: boolean;
    jump: boolean;
    onGround: boolean;
  } {
    // This would analyze UI indicators, player position, and game context
    // For now, we'll use simplified logic
    
    const recentDetections = detectionResults.slice(-5);
    const hasVerticalMovement = recentDetections.some(result => 
      result.velocity && Math.abs(result.velocity.y) > 50
    );
    
    return {
      boost: true, // Assume boost is usually available
      jump: true,  // Assume jump is usually available
      onGround: !hasVerticalMovement, // If no vertical movement, likely on ground
    };
  }

  /**
   * Analyze ball and player positions
   */
  private analyzePositions(detectionResults: any[], screenMetrics: any): {
    ball?: { x: number; y: number };
    player?: { x: number; y: number };
  } {
    const latestDetection = detectionResults[detectionResults.length - 1];
    
    const positions: { ball?: { x: number; y: number }; player?: { x: number; y: number } } = {};
    
    if (latestDetection && latestDetection.ballDetected && latestDetection.boundingBox) {
      positions.ball = {
        x: latestDetection.boundingBox.x + latestDetection.boundingBox.width / 2,
        y: latestDetection.boundingBox.y + latestDetection.boundingBox.height / 2,
      };
    }
    
    // Player position would be inferred from game context
    // For now, assume player is at bottom center
    if (screenMetrics) {
      positions.player = {
        x: screenMetrics.width / 2,
        y: screenMetrics.height * 0.8,
      };
    }
    
    return positions;
  }

  /**
   * Get state history
   */
  getStateHistory(count: number = 10): { state: GameState; timestamp: number }[] {
    return this.stateHistory.slice(-count);
  }

  /**
   * Get time in current phase
   */
  getTimeInCurrentPhase(): number {
    const history = this.stateHistory.filter(entry => entry.state.phase === this.currentState.phase);
    
    if (history.length === 0) {
      return 0;
    }
    
    const firstEntry = history[0];
    return Date.now() - firstEntry.timestamp;
  }

  /**
   * Check if game state is stable
   */
  isStateStable(windowMs: number = 5000): boolean {
    const cutoffTime = Date.now() - windowMs;
    const recentStates = this.stateHistory.filter(entry => entry.timestamp > cutoffTime);
    
    if (recentStates.length < 2) {
      return false;
    }
    
    // Check if phase has been consistent
    const phases = recentStates.map(entry => entry.state.phase);
    const uniquePhases = new Set(phases);
    
    return uniquePhases.size === 1;
  }

  /**
   * Predict next game state
   */
  predictNextState(): Partial<GameState> {
    const prediction: Partial<GameState> = {};
    
    // Simple prediction based on current state and history
    switch (this.currentState.phase) {
      case 'menu':
        // From menu, likely to go to gameplay
        prediction.phase = 'gameplay';
        break;
        
      case 'gameplay':
        // During gameplay, could pause or end
        const timeInGameplay = this.getTimeInCurrentPhase();
        if (timeInGameplay > 120000) { // 2 minutes
          prediction.phase = 'end';
        }
        break;
        
      case 'pause':
        // From pause, likely to resume gameplay
        prediction.phase = 'gameplay';
        break;
        
      case 'end':
        // From end, likely to go back to menu
        prediction.phase = 'menu';
        prediction.score = { player: 0, opponent: 0 };
        break;
    }
    
    return prediction;
  }

  /**
   * Get game state statistics
   */
  getStatistics(): {
    currentPhase: string;
    timeInCurrentPhase: number;
    totalStateChanges: number;
    phaseDistribution: Record<string, number>;
    isStable: boolean;
  } {
    const phaseDistribution: Record<string, number> = {};
    
    this.stateHistory.forEach(entry => {
      const phase = entry.state.phase;
      phaseDistribution[phase] = (phaseDistribution[phase] || 0) + 1;
    });
    
    return {
      currentPhase: this.currentState.phase,
      timeInCurrentPhase: this.getTimeInCurrentPhase(),
      totalStateChanges: this.stateHistory.length,
      phaseDistribution,
      isStable: this.isStateStable(),
    };
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    logger.info('Cleaning up Game State Service');
    
    this.stateChangeCallbacks = [];
    this.stateHistory = [];
    this.currentState = this.getInitialState();
  }
}

// Create singleton instance
export const gameStateService = new GameStateService();
export default gameStateService;