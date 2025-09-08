/**
 * Input Simulation Service - React Native implementation
 * Manages touch input simulation via Android Accessibility Service
 */

import {
  IInputSimulationService,
  TouchAction,
  SwipeGesture,
  InputAction,
  Result,
} from '../types';
import {
  AccessibilityModule,
  nativeEventManager,
  InputActionData,
  GameStateChangeEvent,
} from './NativeModules';
import { createLogger } from './LoggerService';
import { useAppStore } from '../store';

const logger = createLogger('InputSimulationService');

export class InputSimulationService implements IInputSimulationService {
  private isInitialized = false;
  private isEnabled = false;
  private inputQueue: InputAction[] = [];
  private maxQueueSize = 50;
  private removeGameStateListener: (() => void) | null = null;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize the input simulation service
   */
  async initialize(): Promise<Result<void>> {
    try {
      logger.info('Initializing Input Simulation Service');
      
      // Check if accessibility service is enabled
      const isAccessibilityEnabled = await AccessibilityModule.isAccessibilityServiceEnabled();
      
      if (!isAccessibilityEnabled) {
        logger.warn('Accessibility service not enabled');
        return { 
          success: false, 
          message: 'Accessibility service not enabled. Please enable it in settings.' 
        };
      }
      
      this.isEnabled = true;
      this.setupEventListeners();
      this.isInitialized = true;
      
      logger.info('Input Simulation Service initialized successfully');
      return { success: true };
      
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to initialize Input Simulation Service', err);
      return { success: false, error: err, message: 'Failed to initialize input simulation' };
    }
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    this.removeGameStateListener = nativeEventManager.addGameStateListener(
      (event: GameStateChangeEvent) => {
        this.handleGameStateChange(event);
      }
    );
  }

  /**
   * Handle game state changes
   */
  private handleGameStateChange(event: GameStateChangeEvent): void {
    logger.info('Game state changed', { 
      isGameActive: event.isGameActive, 
      gameState: event.gameState 
    });
    
    // Update store
    const store = useAppStore.getState();
    store.updateGameState({
      phase: this.mapGameState(event.gameState),
    });
    
    // Clear input queue when game becomes inactive
    if (!event.isGameActive) {
      this.clearQueue();
    }
  }

  /**
   * Map native game state to our game state enum
   */
  private mapGameState(nativeState: string): 'menu' | 'loading' | 'gameplay' | 'pause' | 'end' | 'unknown' {
    switch (nativeState.toLowerCase()) {
      case 'main_menu':
        return 'menu';
      case 'gameplay':
        return 'gameplay';
      case 'paused':
        return 'pause';
      case 'match_end':
        return 'end';
      default:
        return 'unknown';
    }
  }

  /**
   * Simulate touch action
   */
  async simulateTouch(action: TouchAction): Promise<Result<void>> {
    if (!this.isEnabled) {
      return { success: false, message: 'Input simulation not enabled' };
    }

    try {
      logger.debug('Simulating touch', { action });
      
      let success = false;
      
      switch (action.type) {
        case 'tap':
          success = await AccessibilityModule.simulateTap(
            action.position.x,
            action.position.y,
            action.duration || 100
          );
          break;
          
        case 'hold':
          success = await AccessibilityModule.simulateHold(
            action.position.x,
            action.position.y,
            action.duration || 1000
          );
          break;
          
        default:
          return { success: false, message: `Unsupported touch action type: ${action.type}` };
      }
      
      if (success) {
        logger.debug('Touch action executed successfully');
        return { success: true };
      } else {
        return { success: false, message: 'Failed to execute touch action' };
      }
      
    } catch (error) {
      const err = error as Error;
      logger.error('Error simulating touch', err);
      return { success: false, error: err, message: 'Error simulating touch' };
    }
  }

  /**
   * Simulate swipe gesture
   */
  async simulateSwipe(gesture: SwipeGesture): Promise<Result<void>> {
    if (!this.isEnabled) {
      return { success: false, message: 'Input simulation not enabled' };
    }

    try {
      logger.debug('Simulating swipe', { gesture });
      
      const success = await AccessibilityModule.simulateSwipe(
        gesture.startPosition.x,
        gesture.startPosition.y,
        gesture.endPosition.x,
        gesture.endPosition.y,
        gesture.duration
      );
      
      if (success) {
        logger.debug('Swipe gesture executed successfully');
        return { success: true };
      } else {
        return { success: false, message: 'Failed to execute swipe gesture' };
      }
      
    } catch (error) {
      const err = error as Error;
      logger.error('Error simulating swipe', err);
      return { success: false, error: err, message: 'Error simulating swipe' };
    }
  }

  /**
   * Queue input action for execution
   */
  queueAction(action: InputAction): void {
    try {
      // Check queue size
      if (this.inputQueue.length >= this.maxQueueSize) {
        logger.warn('Input queue full, removing oldest action');
        this.inputQueue.shift();
      }
      
      // Add action to queue
      this.inputQueue.push(action);
      
      logger.debug('Action queued', { 
        actionId: action.id, 
        type: action.type, 
        priority: action.priority,
        queueSize: this.inputQueue.length 
      });
      
      // Convert to native format and queue
      const nativeAction: InputActionData = {
        id: action.id,
        type: action.type,
        x: action.action.type === 'swipe' 
          ? (action.action as SwipeGesture).startPosition.x 
          : (action.action as TouchAction).position.x,
        y: action.action.type === 'swipe' 
          ? (action.action as SwipeGesture).startPosition.y 
          : (action.action as TouchAction).position.y,
        endX: action.action.type === 'swipe' 
          ? (action.action as SwipeGesture).endPosition.x 
          : undefined,
        endY: action.action.type === 'swipe' 
          ? (action.action as SwipeGesture).endPosition.y 
          : undefined,
        duration: action.action.type === 'swipe' 
          ? (action.action as SwipeGesture).duration 
          : (action.action as TouchAction).duration,
        pressure: (action.action as TouchAction).pressure,
        priority: action.priority,
      };
      
      AccessibilityModule.queueInputAction(nativeAction).catch(error => {
        logger.error('Failed to queue native action', error);
      });
      
    } catch (error) {
      logger.error('Error queuing action', error as Error);
    }
  }

  /**
   * Clear input queue
   */
  clearQueue(): void {
    try {
      const clearedCount = this.inputQueue.length;
      this.inputQueue = [];
      
      // Clear native queue
      AccessibilityModule.clearInputQueue().catch(error => {
        logger.error('Failed to clear native queue', error);
      });
      
      if (clearedCount > 0) {
        logger.info(`Cleared ${clearedCount} actions from input queue`);
      }
      
    } catch (error) {
      logger.error('Error clearing queue', error as Error);
    }
  }

  /**
   * Get current queue size
   */
  getQueueSize(): number {
    return this.inputQueue.length;
  }

  /**
   * Check if input simulation is enabled
   */
  isEnabled(): boolean {
    return this.isEnabled;
  }

  /**
   * Open accessibility settings
   */
  async openAccessibilitySettings(): Promise<Result<void>> {
    try {
      const success = await AccessibilityModule.openAccessibilitySettings();
      
      if (success) {
        logger.info('Accessibility settings opened');
        return { success: true };
      } else {
        return { success: false, message: 'Failed to open accessibility settings' };
      }
      
    } catch (error) {
      const err = error as Error;
      logger.error('Error opening accessibility settings', err);
      return { success: false, error: err, message: 'Error opening accessibility settings' };
    }
  }

  /**
   * Get service status
   */
  async getServiceStatus(): Promise<{
    isInitialized: boolean;
    isEnabled: boolean;
    isGameActive: boolean;
    queueSize: number;
    gestureCount: number;
    lastGestureTime: number;
    isProcessingQueue: boolean;
  }> {
    try {
      const nativeStatus = await AccessibilityModule.getServiceStatus();
      
      return {
        isInitialized: this.isInitialized,
        isEnabled: this.isEnabled,
        isGameActive: nativeStatus.isGameActive,
        queueSize: nativeStatus.queueSize,
        gestureCount: nativeStatus.gestureCount,
        lastGestureTime: nativeStatus.lastGestureTime,
        isProcessingQueue: nativeStatus.isProcessingQueue,
      };
      
    } catch (error) {
      logger.error('Error getting service status', error as Error);
      return {
        isInitialized: this.isInitialized,
        isEnabled: this.isEnabled,
        isGameActive: false,
        queueSize: this.inputQueue.length,
        gestureCount: 0,
        lastGestureTime: 0,
        isProcessingQueue: false,
      };
    }
  }

  /**
   * Get performance metrics
   */
  async getPerformanceMetrics(): Promise<{
    totalGestures: number;
    queueSize: number;
    timeSinceLastGesture: number;
    averageQueueProcessingTime: number;
    gesturesPerMinute: number;
  }> {
    try {
      const metrics = await AccessibilityModule.getPerformanceMetrics();
      return metrics;
      
    } catch (error) {
      logger.error('Error getting performance metrics', error as Error);
      return {
        totalGestures: 0,
        queueSize: this.inputQueue.length,
        timeSinceLastGesture: 0,
        averageQueueProcessingTime: 0,
        gesturesPerMinute: 0,
      };
    }
  }

  /**
   * Create common game actions
   */
  createGameActions() {
    return {
      /**
       * Jump action
       */
      jump: (screenWidth: number, screenHeight: number): InputAction => ({
        id: `jump_${Date.now()}`,
        type: 'touch',
        action: {
          type: 'tap',
          position: { x: screenWidth * 0.8, y: screenHeight * 0.7 },
          duration: 100,
        },
        priority: 'high',
        timestamp: Date.now(),
      }),

      /**
       * Boost action
       */
      boost: (screenWidth: number, screenHeight: number): InputAction => ({
        id: `boost_${Date.now()}`,
        type: 'touch',
        action: {
          type: 'tap',
          position: { x: screenWidth * 0.9, y: screenHeight * 0.7 },
          duration: 150,
        },
        priority: 'high',
        timestamp: Date.now(),
      }),

      /**
       * Move left action
       */
      moveLeft: (screenWidth: number, screenHeight: number): InputAction => ({
        id: `move_left_${Date.now()}`,
        type: 'swipe',
        action: {
          startPosition: { x: screenWidth * 0.5, y: screenHeight * 0.8 },
          endPosition: { x: screenWidth * 0.2, y: screenHeight * 0.8 },
          duration: 200,
        },
        priority: 'medium',
        timestamp: Date.now(),
      }),

      /**
       * Move right action
       */
      moveRight: (screenWidth: number, screenHeight: number): InputAction => ({
        id: `move_right_${Date.now()}`,
        type: 'swipe',
        action: {
          startPosition: { x: screenWidth * 0.5, y: screenHeight * 0.8 },
          endPosition: { x: screenWidth * 0.8, y: screenHeight * 0.8 },
          duration: 200,
        },
        priority: 'medium',
        timestamp: Date.now(),
      }),

      /**
       * Flip action
       */
      flip: (screenWidth: number, screenHeight: number): InputAction => ({
        id: `flip_${Date.now()}`,
        type: 'touch',
        action: {
          type: 'tap',
          position: { x: screenWidth * 0.5, y: screenHeight * 0.6 },
          duration: 100,
        },
        priority: 'high',
        timestamp: Date.now(),
      }),
    };
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    logger.info('Cleaning up Input Simulation Service');
    
    // Clear queue
    this.clearQueue();
    
    // Remove event listeners
    if (this.removeGameStateListener) {
      this.removeGameStateListener();
      this.removeGameStateListener = null;
    }
    
    this.isInitialized = false;
    this.isEnabled = false;
  }
}

// Create singleton instance
export const inputSimulationService = new InputSimulationService();
export default inputSimulationService;