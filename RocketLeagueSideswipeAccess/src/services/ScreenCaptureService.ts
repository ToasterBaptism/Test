/**
 * Screen Capture Service - React Native implementation
 * Manages screen capture functionality and frame processing
 */

import {
  IScreenCaptureService,
  CaptureConfig,
  Rectangle,
  ImageFrame,
  Result,
} from '../types';
import {
  ScreenCaptureModule,
  nativeEventManager,
  FrameData,
  base64ToUint8Array,
} from './NativeModules';
import { createLogger } from './LoggerService';
import { useAppStore } from '../store';

const logger = createLogger('ScreenCaptureService');

export class ScreenCaptureService implements IScreenCaptureService {
  private isCapturing = false;
  private currentConfig: CaptureConfig | null = null;
  private frameCallbacks: ((frame: ImageFrame) => void)[] = [];
  private removeFrameListener: (() => void) | null = null;

  constructor() {
    this.setupEventListeners();
  }

  /**
   * Setup event listeners for frame data
   */
  private setupEventListeners(): void {
    this.removeFrameListener = nativeEventManager.addFrameListener(
      (frameData: FrameData) => {
        try {
          const imageFrame = this.convertFrameData(frameData);
          this.notifyFrameCallbacks(imageFrame);
          
          // Update store
          const store = useAppStore.getState();
          store.setCurrentFrame(imageFrame);
          
        } catch (error) {
          logger.error('Error processing frame data', error as Error);
        }
      }
    );
  }

  /**
   * Convert native frame data to ImageFrame
   */
  private convertFrameData(frameData: FrameData): ImageFrame {
    const imageData = base64ToUint8Array(frameData.data);
    
    return {
      data: imageData,
      width: frameData.width,
      height: frameData.height,
      timestamp: frameData.timestamp,
      format: 'RGBA', // Android typically provides RGBA
    };
  }

  /**
   * Notify all frame callbacks
   */
  private notifyFrameCallbacks(frame: ImageFrame): void {
    this.frameCallbacks.forEach(callback => {
      try {
        callback(frame);
      } catch (error) {
        logger.error('Error in frame callback', error as Error);
      }
    });
  }

  /**
   * Start screen capture
   */
  async startCapture(config: CaptureConfig): Promise<Result<void>> {
    try {
      logger.info('Starting screen capture', { config });

      // Request permission first
      const permissionGranted = await ScreenCaptureModule.requestScreenCapturePermission();
      if (!permissionGranted) {
        const error = new Error('Screen capture permission denied');
        logger.error('Permission denied for screen capture', error);
        return { success: false, error, message: 'Screen capture permission denied' };
      }

      // Start capture with configuration
      const started = await ScreenCaptureModule.startCapture({
        frameRate: config.frameRate,
        quality: config.quality,
      });

      if (!started) {
        const error = new Error('Failed to start screen capture');
        logger.error('Failed to start screen capture', error);
        return { success: false, error, message: 'Failed to start screen capture' };
      }

      this.isCapturing = true;
      this.currentConfig = config;

      // Update store
      const store = useAppStore.getState();
      store.setCapturing(true);
      store.setCaptureConfig(config);

      logger.info('Screen capture started successfully');
      return { success: true };

    } catch (error) {
      const err = error as Error;
      logger.error('Error starting screen capture', err);
      return { success: false, error: err, message: 'Error starting screen capture' };
    }
  }

  /**
   * Stop screen capture
   */
  async stopCapture(): Promise<Result<void>> {
    try {
      logger.info('Stopping screen capture');

      const stopped = await ScreenCaptureModule.stopCapture();
      if (!stopped) {
        const error = new Error('Failed to stop screen capture');
        logger.error('Failed to stop screen capture', error);
        return { success: false, error, message: 'Failed to stop screen capture' };
      }

      this.isCapturing = false;
      this.currentConfig = null;

      // Update store
      const store = useAppStore.getState();
      store.setCapturing(false);
      store.setCurrentFrame(null);

      logger.info('Screen capture stopped successfully');
      return { success: true };

    } catch (error) {
      const err = error as Error;
      logger.error('Error stopping screen capture', err);
      return { success: false, error: err, message: 'Error stopping screen capture' };
    }
  }

  /**
   * Set Region of Interest (ROI)
   */
  setROI(region: Rectangle): void {
    try {
      logger.debug('Setting ROI', { region });
      
      ScreenCaptureModule.setROI(region.x, region.y, region.width, region.height);
      
      // Update capture config
      if (this.currentConfig) {
        this.currentConfig.roi = region;
        
        // Update store
        const store = useAppStore.getState();
        store.setCaptureConfig(this.currentConfig);
      }

    } catch (error) {
      logger.error('Error setting ROI', error as Error);
    }
  }

  /**
   * Get current frame (returns null if no frame available)
   */
  getCurrentFrame(): ImageFrame | null {
    const store = useAppStore.getState();
    return store.currentFrame;
  }

  /**
   * Check if currently capturing
   */
  isCapturing(): boolean {
    return this.isCapturing;
  }

  /**
   * Add frame ready callback
   */
  onFrameReady(callback: (frame: ImageFrame) => void): void {
    this.frameCallbacks.push(callback);
    logger.debug(`Frame callback added. Total callbacks: ${this.frameCallbacks.length}`);
  }

  /**
   * Remove frame ready callback
   */
  removeFrameCallback(callback: (frame: ImageFrame) => void): void {
    const index = this.frameCallbacks.indexOf(callback);
    if (index > -1) {
      this.frameCallbacks.splice(index, 1);
      logger.debug(`Frame callback removed. Total callbacks: ${this.frameCallbacks.length}`);
    }
  }

  /**
   * Get display metrics
   */
  async getDisplayMetrics(): Promise<Result<{ width: number; height: number; density: number }>> {
    try {
      const metrics = await ScreenCaptureModule.getDisplayMetrics();
      return { success: true, data: metrics };
    } catch (error) {
      const err = error as Error;
      logger.error('Error getting display metrics', err);
      return { success: false, error: err, message: 'Error getting display metrics' };
    }
  }

  /**
   * Get current capture configuration
   */
  getCurrentConfig(): CaptureConfig | null {
    return this.currentConfig;
  }

  /**
   * Update capture configuration
   */
  async updateConfig(config: Partial<CaptureConfig>): Promise<Result<void>> {
    if (!this.isCapturing || !this.currentConfig) {
      return { success: false, message: 'Screen capture not active' };
    }

    try {
      const newConfig = { ...this.currentConfig, ...config };
      
      // Stop current capture
      await this.stopCapture();
      
      // Start with new config
      return await this.startCapture(newConfig);
      
    } catch (error) {
      const err = error as Error;
      logger.error('Error updating capture config', err);
      return { success: false, error: err, message: 'Error updating capture config' };
    }
  }

  /**
   * Get capture statistics
   */
  getStatistics(): {
    isCapturing: boolean;
    frameRate: number | null;
    quality: string | null;
    roi: Rectangle | null;
    callbackCount: number;
  } {
    return {
      isCapturing: this.isCapturing,
      frameRate: this.currentConfig?.frameRate || null,
      quality: this.currentConfig?.quality || null,
      roi: this.currentConfig?.roi || null,
      callbackCount: this.frameCallbacks.length,
    };
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    logger.info('Cleaning up screen capture service');
    
    // Stop capture if active
    if (this.isCapturing) {
      this.stopCapture().catch(error => {
        logger.error('Error stopping capture during cleanup', error);
      });
    }

    // Remove event listeners
    if (this.removeFrameListener) {
      this.removeFrameListener();
      this.removeFrameListener = null;
    }

    // Clear callbacks
    this.frameCallbacks = [];
    this.currentConfig = null;
  }
}

// Create singleton instance
export const screenCaptureService = new ScreenCaptureService();
export default screenCaptureService;