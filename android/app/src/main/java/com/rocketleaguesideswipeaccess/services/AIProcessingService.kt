package com.rocketleaguesideswipeaccess.services

import android.app.Service
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.RectF
import android.os.Binder
import android.os.IBinder
import android.util.Log
import kotlinx.coroutines.*
import org.tensorflow.lite.Interpreter
import org.tensorflow.lite.gpu.CompatibilityList
import org.tensorflow.lite.gpu.GpuDelegate
import org.tensorflow.lite.support.common.FileUtil
import org.tensorflow.lite.support.image.ImageProcessor
import org.tensorflow.lite.support.image.TensorImage
import org.tensorflow.lite.support.image.ops.ResizeOp
import org.tensorflow.lite.support.image.ops.Rot90Op
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.*

/**
 * AI Processing Service for real-time ball detection and trajectory prediction
 * Uses TensorFlow Lite for on-device inference
 */
class AIProcessingService : Service() {
    
    companion object {
        private const val TAG = "AIProcessingService"
        
        // Model configuration
        private const val MODEL_FILENAME = "ball_detection_model.tflite"
        private const val INPUT_SIZE = 416 // YOLO input size
        private const val NUM_CLASSES = 1 // Only detecting ball
        private const val NUM_DETECTIONS = 10
        
        // Detection thresholds
        private const val CONFIDENCE_THRESHOLD = 0.5f
        private const val IOU_THRESHOLD = 0.4f
        
        // Trajectory prediction
        private const val MAX_TRAJECTORY_POINTS = 20
        private const val PREDICTION_TIME_STEP = 0.1f // 100ms steps
        private const val GRAVITY = 9.81f // m/s²
        private const val BOUNCE_DAMPING = 0.8f
    }
    
    // TensorFlow Lite components
    private var interpreter: Interpreter? = null
    private var gpuDelegate: GpuDelegate? = null
    private var imageProcessor: ImageProcessor? = null
    
    // Model input/output
    private var inputImageBuffer: TensorImage? = null
    private var outputBuffer: Array<Array<FloatArray>>? = null
    
    // Detection history for trajectory prediction
    private val detectionHistory = mutableListOf<DetectionResult>()
    private val maxHistorySize = 10
    
    // Service state
    private var isModelLoaded = false
    private var isProcessing = false
    
    // Performance metrics
    private var totalInferences = 0
    private var totalInferenceTime = 0L
    private var lastInferenceTime = 0L
    
    // Coroutine scope
    private val serviceScope = CoroutineScope(Dispatchers.Default + SupervisorJob())
    
    // Binder for service communication
    private val binder = AIProcessingBinder()
    
    inner class AIProcessingBinder : Binder() {
        fun getService(): AIProcessingService = this@AIProcessingService
    }
    
    /**
     * Detection result data class
     */
    data class DetectionResult(
        val ballDetected: Boolean,
        val boundingBox: RectF? = null,
        val confidence: Float = 0f,
        val timestamp: Long = System.currentTimeMillis(),
        val velocity: Pair<Float, Float>? = null // (vx, vy) in pixels/second
    )
    
    /**
     * Trajectory prediction data class
     */
    data class TrajectoryPrediction(
        val predictedPath: List<Pair<Float, Float>>,
        val confidence: Float,
        val timeToTarget: Float? = null,
        val impactPoint: Pair<Float, Float>? = null,
        val bouncePoints: List<Pair<Float, Float>> = emptyList()
    )
    
    override fun onCreate() {
        super.onCreate()
        Log.d(TAG, "AI Processing Service created")
        initializeModel()
    }
    
    override fun onBind(intent: Intent?): IBinder {
        return binder
    }
    
    override fun onDestroy() {
        super.onDestroy()
        Log.d(TAG, "AI Processing Service destroyed")
        cleanup()
    }
    
    /**
     * Initialize TensorFlow Lite model
     */
    private fun initializeModel() {
        serviceScope.launch {
            try {
                // Check GPU compatibility
                val compatList = CompatibilityList()
                val options = Interpreter.Options()
                
                if (compatList.isDelegateSupportedOnThisDevice) {
                    gpuDelegate = GpuDelegate()
                    options.addDelegate(gpuDelegate)
                    Log.i(TAG, "GPU acceleration enabled")
                } else {
                    Log.i(TAG, "GPU acceleration not available, using CPU")
                }
                
                // Load model
                val modelBuffer = loadModelFile()
                interpreter = Interpreter(modelBuffer, options)
                
                // Initialize image processor
                imageProcessor = ImageProcessor.Builder()
                    .add(ResizeOp(INPUT_SIZE, INPUT_SIZE, ResizeOp.ResizeMethod.BILINEAR))
                    .build()
                
                // Initialize input/output buffers
                inputImageBuffer = TensorImage.fromBitmap(
                    Bitmap.createBitmap(INPUT_SIZE, INPUT_SIZE, Bitmap.Config.ARGB_8888)
                )
                
                // Output buffer: [batch_size, num_detections, 6] (x, y, w, h, confidence, class)
                outputBuffer = Array(1) { Array(NUM_DETECTIONS) { FloatArray(6) } }
                
                isModelLoaded = true
                Log.i(TAG, "AI model loaded successfully")
                
            } catch (e: Exception) {
                Log.e(TAG, "Failed to initialize AI model", e)
                isModelLoaded = false
            }
        }
    }
    
    /**
     * Load model file from assets
     */
    private fun loadModelFile(): ByteBuffer {
        return try {
            FileUtil.loadMappedFile(this, MODEL_FILENAME)
        } catch (e: IOException) {
            Log.w(TAG, "Model file not found, creating dummy model")
            // Create a dummy model buffer for development
            createDummyModel()
        }
    }
    
    /**
     * Create dummy model for development/testing
     */
    private fun createDummyModel(): ByteBuffer {
        // This is a placeholder - in production, you would have a real trained model
        val dummySize = 1024 * 1024 // 1MB dummy model
        return ByteBuffer.allocateDirect(dummySize).order(ByteOrder.nativeOrder())
    }
    
    /**
     * Process frame for ball detection
     */
    fun processFrame(bitmap: Bitmap): DetectionResult? {
        if (!isModelLoaded || isProcessing) {
            return null
        }
        
        return try {
            isProcessing = true
            val startTime = System.currentTimeMillis()
            
            // Preprocess image
            inputImageBuffer = TensorImage.fromBitmap(bitmap)
            inputImageBuffer = imageProcessor?.process(inputImageBuffer)
            
            // Run inference
            val result = if (interpreter != null) {
                runInference()
            } else {
                // Fallback to dummy detection for development
                createDummyDetection(bitmap)
            }
            
            // Update performance metrics
            val inferenceTime = System.currentTimeMillis() - startTime
            updatePerformanceMetrics(inferenceTime)
            
            // Add to detection history
            result?.let { addToHistory(it) }
            
            result
            
        } catch (e: Exception) {
            Log.e(TAG, "Error processing frame", e)
            null
        } finally {
            isProcessing = false
        }
    }
    
    /**
     * Run TensorFlow Lite inference
     */
    private fun runInference(): DetectionResult? {
        return try {
            interpreter?.run(inputImageBuffer?.buffer, outputBuffer)
            
            // Parse detection results
            parseDetectionOutput()
            
        } catch (e: Exception) {
            Log.e(TAG, "Inference failed", e)
            null
        }
    }
    
    /**
     * Parse detection output from model
     */
    private fun parseDetectionOutput(): DetectionResult? {
        val detections = outputBuffer?.get(0) ?: return null
        
        var bestDetection: DetectionResult? = null
        var bestConfidence = 0f
        
        for (i in detections.indices) {
            val detection = detections[i]
            val confidence = detection[4]
            
            if (confidence > CONFIDENCE_THRESHOLD && confidence > bestConfidence) {
                val x = detection[0]
                val y = detection[1]
                val w = detection[2]
                val h = detection[3]
                
                val boundingBox = RectF(
                    x - w / 2f,
                    y - h / 2f,
                    x + w / 2f,
                    y + h / 2f
                )
                
                bestDetection = DetectionResult(
                    ballDetected = true,
                    boundingBox = boundingBox,
                    confidence = confidence,
                    timestamp = System.currentTimeMillis()
                )
                bestConfidence = confidence
            }
        }
        
        return bestDetection ?: DetectionResult(ballDetected = false)
    }
    
    /**
     * Create dummy detection for development/testing
     */
    private fun createDummyDetection(bitmap: Bitmap): DetectionResult {
        // Simulate ball detection with some randomness
        val random = kotlin.random.Random
        val detected = random.nextFloat() > 0.3f // 70% detection rate
        
        return if (detected) {
            val x = random.nextFloat() * bitmap.width
            val y = random.nextFloat() * bitmap.height
            val size = 50f + random.nextFloat() * 50f
            
            DetectionResult(
                ballDetected = true,
                boundingBox = RectF(x - size/2, y - size/2, x + size/2, y + size/2),
                confidence = 0.7f + random.nextFloat() * 0.3f,
                timestamp = System.currentTimeMillis()
            )
        } else {
            DetectionResult(ballDetected = false)
        }
    }
    
    /**
     * Add detection to history and calculate velocity
     */
    private fun addToHistory(detection: DetectionResult) {
        // Calculate velocity if we have previous detections
        val velocity = if (detectionHistory.isNotEmpty() && detection.ballDetected) {
            calculateVelocity(detectionHistory.last(), detection)
        } else {
            null
        }
        
        // Add detection with velocity to history
        val detectionWithVelocity = detection.copy(velocity = velocity)
        detectionHistory.add(detectionWithVelocity)
        
        // Limit history size
        if (detectionHistory.size > maxHistorySize) {
            detectionHistory.removeAt(0)
        }
    }
    
    /**
     * Calculate velocity between two detections
     */
    private fun calculateVelocity(prev: DetectionResult, current: DetectionResult): Pair<Float, Float>? {
        if (!prev.ballDetected || !current.ballDetected || 
            prev.boundingBox == null || current.boundingBox == null) {
            return null
        }
        
        val dt = (current.timestamp - prev.timestamp) / 1000f // Convert to seconds
        if (dt <= 0) return null
        
        val dx = current.boundingBox.centerX() - prev.boundingBox.centerX()
        val dy = current.boundingBox.centerY() - prev.boundingBox.centerY()
        
        return Pair(dx / dt, dy / dt)
    }
    
    /**
     * Predict ball trajectory
     */
    fun predictTrajectory(screenWidth: Int, screenHeight: Int): TrajectoryPrediction? {
        if (detectionHistory.size < 3) {
            return null // Need at least 3 points for trajectory prediction
        }
        
        val recentDetections = detectionHistory.takeLast(3)
            .filter { it.ballDetected && it.boundingBox != null && it.velocity != null }
        
        if (recentDetections.size < 2) {
            return null
        }
        
        return try {
            calculateTrajectoryPrediction(recentDetections, screenWidth, screenHeight)
        } catch (e: Exception) {
            Log.e(TAG, "Error predicting trajectory", e)
            null
        }
    }
    
    /**
     * Calculate trajectory prediction using physics
     */
    private fun calculateTrajectoryPrediction(
        detections: List<DetectionResult>,
        screenWidth: Int,
        screenHeight: Int
    ): TrajectoryPrediction {
        val latest = detections.last()
        val startX = latest.boundingBox!!.centerX()
        val startY = latest.boundingBox!!.centerY()
        val (vx, vy) = latest.velocity!!
        
        val predictedPath = mutableListOf<Pair<Float, Float>>()
        val bouncePoints = mutableListOf<Pair<Float, Float>>()
        
        var currentX = startX
        var currentY = startY
        var currentVx = vx
        var currentVy = vy
        var time = 0f
        
        // Simulate trajectory
        for (i in 0 until MAX_TRAJECTORY_POINTS) {
            time += PREDICTION_TIME_STEP
            
            // Update position with physics
            currentX += currentVx * PREDICTION_TIME_STEP
            currentY += currentVy * PREDICTION_TIME_STEP + 0.5f * GRAVITY * PREDICTION_TIME_STEP * PREDICTION_TIME_STEP
            
            // Update velocity (gravity affects Y velocity)
            currentVy += GRAVITY * PREDICTION_TIME_STEP
            
            // Check for bounces
            var bounced = false
            
            // Bottom boundary
            if (currentY >= screenHeight) {
                currentY = screenHeight.toFloat()
                currentVy = -currentVy * BOUNCE_DAMPING
                bounced = true
            }
            
            // Top boundary
            if (currentY <= 0) {
                currentY = 0f
                currentVy = -currentVy * BOUNCE_DAMPING
                bounced = true
            }
            
            // Left boundary
            if (currentX <= 0) {
                currentX = 0f
                currentVx = -currentVx * BOUNCE_DAMPING
                bounced = true
            }
            
            // Right boundary
            if (currentX >= screenWidth) {
                currentX = screenWidth.toFloat()
                currentVx = -currentVx * BOUNCE_DAMPING
                bounced = true
            }
            
            if (bounced) {
                bouncePoints.add(Pair(currentX, currentY))
            }
            
            predictedPath.add(Pair(currentX, currentY))
            
            // Stop if velocity is too low
            if (abs(currentVx) < 10 && abs(currentVy) < 10) {
                break
            }
        }
        
        // Calculate confidence based on detection history consistency
        val confidence = calculateTrajectoryConfidence(detections)
        
        // Find impact point (where ball hits bottom)
        val impactPoint = predictedPath.find { it.second >= screenHeight - 50 }
        
        return TrajectoryPrediction(
            predictedPath = predictedPath,
            confidence = confidence,
            timeToTarget = time,
            impactPoint = impactPoint,
            bouncePoints = bouncePoints
        )
    }
    
    /**
     * Calculate trajectory prediction confidence
     */
    private fun calculateTrajectoryConfidence(detections: List<DetectionResult>): Float {
        if (detections.isEmpty()) return 0f
        
        val avgConfidence = detections.map { it.confidence }.average().toFloat()
        val velocityConsistency = calculateVelocityConsistency(detections)
        
        return (avgConfidence + velocityConsistency) / 2f
    }
    
    /**
     * Calculate velocity consistency across detections
     */
    private fun calculateVelocityConsistency(detections: List<DetectionResult>): Float {
        if (detections.size < 2) return 0f
        
        val velocities = detections.mapNotNull { it.velocity }
        if (velocities.size < 2) return 0f
        
        val avgVx = velocities.map { it.first }.average().toFloat()
        val avgVy = velocities.map { it.second }.average().toFloat()
        
        val variance = velocities.map { (vx, vy) ->
            (vx - avgVx).pow(2) + (vy - avgVy).pow(2)
        }.average().toFloat()
        
        // Lower variance = higher consistency
        return max(0f, 1f - variance / 10000f)
    }
    
    /**
     * Update performance metrics
     */
    private fun updatePerformanceMetrics(inferenceTime: Long) {
        totalInferences++
        totalInferenceTime += inferenceTime
        lastInferenceTime = inferenceTime
    }
    
    /**
     * Get performance metrics
     */
    fun getPerformanceMetrics(): Map<String, Any> {
        val avgInferenceTime = if (totalInferences > 0) {
            totalInferenceTime / totalInferences
        } else {
            0L
        }
        
        return mapOf(
            "totalInferences" to totalInferences,
            "averageInferenceTime" to avgInferenceTime,
            "lastInferenceTime" to lastInferenceTime,
            "isModelLoaded" to isModelLoaded,
            "isProcessing" to isProcessing,
            "detectionHistorySize" to detectionHistory.size,
            "gpuAcceleration" to (gpuDelegate != null)
        )
    }
    
    /**
     * Get recent detections
     */
    fun getRecentDetections(count: Int = 10): List<DetectionResult> {
        return detectionHistory.takeLast(count)
    }
    
    /**
     * Clear detection history
     */
    fun clearHistory() {
        detectionHistory.clear()
        Log.d(TAG, "Detection history cleared")
    }
    
    /**
     * Check if model is loaded
     */
    fun isModelLoaded(): Boolean = isModelLoaded
    
    /**
     * Cleanup resources
     */
    private fun cleanup() {
        serviceScope.cancel()
        
        interpreter?.close()
        interpreter = null
        
        gpuDelegate?.close()
        gpuDelegate = null
        
        detectionHistory.clear()
        
        Log.d(TAG, "AI Processing Service cleaned up")
    }
}