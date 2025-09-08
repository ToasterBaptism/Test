package com.rocketleaguesideswipeaccess.services

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.*
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.math.sqrt

/**
 * Accessibility service for simulating touch inputs
 * Provides automated input simulation based on AI analysis
 */
class AccessibilityInputService : AccessibilityService() {
    
    companion object {
        private const val TAG = "AccessibilityInputService"
        private const val GESTURE_DURATION_MS = 100L
        private const val MAX_QUEUE_SIZE = 50
        
        // Gesture types
        const val GESTURE_TAP = "tap"
        const val GESTURE_SWIPE = "swipe"
        const val GESTURE_HOLD = "hold"
        const val GESTURE_MULTI_TOUCH = "multi_touch"
        
        // Game package name
        const val ROCKET_LEAGUE_PACKAGE = "com.psyonix.rl2d"
    }
    
    // Service state
    private var isServiceEnabled = false
    private var isGameActive = false
    
    // Input queue for managing multiple actions
    private val inputQueue = ConcurrentLinkedQueue<InputAction>()
    private var isProcessingQueue = false
    
    // Coroutine scope for async operations
    private val serviceScope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    
    // Performance tracking
    private var gestureCount = 0
    private var lastGestureTime = 0L
    
    /**
     * Data class for input actions
     */
    data class InputAction(
        val id: String,
        val type: String,
        val x: Float,
        val y: Float,
        val endX: Float = x,
        val endY: Float = y,
        val duration: Long = GESTURE_DURATION_MS,
        val pressure: Float = 1.0f,
        val priority: Priority = Priority.MEDIUM,
        val timestamp: Long = System.currentTimeMillis()
    ) {
        enum class Priority {
            LOW, MEDIUM, HIGH, CRITICAL
        }
    }
    
    override fun onServiceConnected() {
        super.onServiceConnected()
        isServiceEnabled = true
        Log.i(TAG, "Accessibility service connected")
        
        // Start processing input queue
        startQueueProcessor()
    }
    
    override fun onDestroy() {
        super.onDestroy()
        isServiceEnabled = false
        serviceScope.cancel()
        Log.i(TAG, "Accessibility service destroyed")
    }
    
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        event?.let { handleAccessibilityEvent(it) }
    }
    
    override fun onInterrupt() {
        Log.w(TAG, "Accessibility service interrupted")
        isServiceEnabled = false
    }
    
    /**
     * Handle accessibility events to track game state
     */
    private fun handleAccessibilityEvent(event: AccessibilityEvent) {
        try {
            val packageName = event.packageName?.toString()
            
            // Track if Rocket League is active
            val wasGameActive = isGameActive
            isGameActive = packageName == ROCKET_LEAGUE_PACKAGE
            
            if (isGameActive != wasGameActive) {
                Log.i(TAG, "Game active state changed: $isGameActive")
                onGameStateChanged(isGameActive)
            }
            
            // Log relevant events for debugging
            when (event.eventType) {
                AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
                    Log.d(TAG, "Window state changed: $packageName")
                }
                AccessibilityEvent.TYPE_VIEW_CLICKED -> {
                    Log.d(TAG, "View clicked in: $packageName")
                }
                AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED -> {
                    if (isGameActive) {
                        // Game content changed - could indicate game state change
                        analyzeGameContent(event)
                    }
                }
            }
            
        } catch (e: Exception) {
            Log.e(TAG, "Error handling accessibility event", e)
        }
    }
    
    /**
     * Analyze game content for state changes
     */
    private fun analyzeGameContent(event: AccessibilityEvent) {
        try {
            val rootNode = rootInActiveWindow
            if (rootNode != null) {
                // Analyze the UI structure to detect game state
                // This could help identify menus, gameplay, pause screens, etc.
                val gameState = detectGameState(rootNode)
                Log.d(TAG, "Detected game state: $gameState")
                
                // TODO: Send game state to React Native
                rootNode.recycle()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error analyzing game content", e)
        }
    }
    
    /**
     * Detect current game state from UI structure
     */
    private fun detectGameState(rootNode: AccessibilityNodeInfo): String {
        // This is a simplified implementation
        // In practice, this would analyze the UI structure to determine:
        // - Main menu
        // - In-game
        // - Pause menu
        // - Settings
        // - Match results
        
        val nodeText = getAllText(rootNode).lowercase()
        
        return when {
            nodeText.contains("play") && nodeText.contains("menu") -> "main_menu"
            nodeText.contains("pause") -> "paused"
            nodeText.contains("goal") || nodeText.contains("score") -> "gameplay"
            nodeText.contains("settings") -> "settings"
            nodeText.contains("match") && nodeText.contains("result") -> "match_end"
            else -> "unknown"
        }
    }
    
    /**
     * Get all text content from accessibility node tree
     */
    private fun getAllText(node: AccessibilityNodeInfo): String {
        val text = StringBuilder()
        
        node.text?.let { text.append(it).append(" ") }
        node.contentDescription?.let { text.append(it).append(" ") }
        
        for (i in 0 until node.childCount) {
            val child = node.getChild(i)
            if (child != null) {
                text.append(getAllText(child))
                child.recycle()
            }
        }
        
        return text.toString()
    }
    
    /**
     * Called when game active state changes
     */
    private fun onGameStateChanged(isActive: Boolean) {
        if (isActive) {
            Log.i(TAG, "Rocket League Sideswipe is now active")
            // Clear any pending inputs when game becomes active
            clearInputQueue()
        } else {
            Log.i(TAG, "Rocket League Sideswipe is no longer active")
            // Stop processing inputs when game is not active
            clearInputQueue()
        }
        
        // TODO: Notify React Native about game state change
    }
    
    /**
     * Simulate a tap gesture
     */
    fun simulateTap(x: Float, y: Float, duration: Long = GESTURE_DURATION_MS): Boolean {
        if (!isServiceEnabled || !isGameActive) {
            Log.w(TAG, "Cannot simulate tap - service not ready or game not active")
            return false
        }
        
        return try {
            val path = Path().apply {
                moveTo(x, y)
            }
            
            val gestureBuilder = GestureDescription.Builder()
            val strokeDescription = GestureDescription.StrokeDescription(path, 0, duration)
            gestureBuilder.addStroke(strokeDescription)
            
            val result = dispatchGesture(gestureBuilder.build(), object : GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    Log.d(TAG, "Tap gesture completed at ($x, $y)")
                    gestureCount++
                    lastGestureTime = System.currentTimeMillis()
                }
                
                override fun onCancelled(gestureDescription: GestureDescription?) {
                    Log.w(TAG, "Tap gesture cancelled at ($x, $y)")
                }
            }, null)
            
            result
        } catch (e: Exception) {
            Log.e(TAG, "Error simulating tap", e)
            false
        }
    }
    
    /**
     * Simulate a swipe gesture
     */
    fun simulateSwipe(
        startX: Float, startY: Float,
        endX: Float, endY: Float,
        duration: Long = GESTURE_DURATION_MS
    ): Boolean {
        if (!isServiceEnabled || !isGameActive) {
            Log.w(TAG, "Cannot simulate swipe - service not ready or game not active")
            return false
        }
        
        return try {
            val path = Path().apply {
                moveTo(startX, startY)
                lineTo(endX, endY)
            }
            
            val gestureBuilder = GestureDescription.Builder()
            val strokeDescription = GestureDescription.StrokeDescription(path, 0, duration)
            gestureBuilder.addStroke(strokeDescription)
            
            val result = dispatchGesture(gestureBuilder.build(), object : GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    val distance = sqrt((endX - startX) * (endX - startX) + (endY - startY) * (endY - startY))
                    Log.d(TAG, "Swipe gesture completed: ($startX,$startY) -> ($endX,$endY), distance: $distance")
                    gestureCount++
                    lastGestureTime = System.currentTimeMillis()
                }
                
                override fun onCancelled(gestureDescription: GestureDescription?) {
                    Log.w(TAG, "Swipe gesture cancelled")
                }
            }, null)
            
            result
        } catch (e: Exception) {
            Log.e(TAG, "Error simulating swipe", e)
            false
        }
    }
    
    /**
     * Simulate a hold gesture (long press)
     */
    fun simulateHold(x: Float, y: Float, duration: Long = 1000L): Boolean {
        if (!isServiceEnabled || !isGameActive) {
            Log.w(TAG, "Cannot simulate hold - service not ready or game not active")
            return false
        }
        
        return try {
            val path = Path().apply {
                moveTo(x, y)
            }
            
            val gestureBuilder = GestureDescription.Builder()
            val strokeDescription = GestureDescription.StrokeDescription(path, 0, duration)
            gestureBuilder.addStroke(strokeDescription)
            
            val result = dispatchGesture(gestureBuilder.build(), object : GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    Log.d(TAG, "Hold gesture completed at ($x, $y) for ${duration}ms")
                    gestureCount++
                    lastGestureTime = System.currentTimeMillis()
                }
                
                override fun onCancelled(gestureDescription: GestureDescription?) {
                    Log.w(TAG, "Hold gesture cancelled at ($x, $y)")
                }
            }, null)
            
            result
        } catch (e: Exception) {
            Log.e(TAG, "Error simulating hold", e)
            false
        }
    }
    
    /**
     * Queue an input action for processing
     */
    fun queueInputAction(action: InputAction): Boolean {
        if (inputQueue.size >= MAX_QUEUE_SIZE) {
            Log.w(TAG, "Input queue full, dropping oldest action")
            inputQueue.poll()
        }
        
        return inputQueue.offer(action).also { success ->
            if (success) {
                Log.d(TAG, "Queued input action: ${action.type} at (${action.x}, ${action.y})")
            } else {
                Log.e(TAG, "Failed to queue input action")
            }
        }
    }
    
    /**
     * Clear the input queue
     */
    fun clearInputQueue() {
        val clearedCount = inputQueue.size
        inputQueue.clear()
        if (clearedCount > 0) {
            Log.i(TAG, "Cleared $clearedCount actions from input queue")
        }
    }
    
    /**
     * Start the queue processor coroutine
     */
    private fun startQueueProcessor() {
        serviceScope.launch {
            isProcessingQueue = true
            
            while (isServiceEnabled && isProcessingQueue) {
                try {
                    val action = inputQueue.poll()
                    if (action != null) {
                        processInputAction(action)
                    } else {
                        // No actions in queue, wait a bit
                        delay(10)
                    }
                } catch (e: Exception) {
                    Log.e(TAG, "Error processing input queue", e)
                    delay(100) // Wait before retrying
                }
            }
        }
    }
    
    /**
     * Process a single input action
     */
    private suspend fun processInputAction(action: InputAction) {
        if (!isGameActive) {
            Log.d(TAG, "Skipping input action - game not active")
            return
        }
        
        try {
            val success = when (action.type) {
                GESTURE_TAP -> simulateTap(action.x, action.y, action.duration)
                GESTURE_SWIPE -> simulateSwipe(action.x, action.y, action.endX, action.endY, action.duration)
                GESTURE_HOLD -> simulateHold(action.x, action.y, action.duration)
                else -> {
                    Log.w(TAG, "Unknown gesture type: ${action.type}")
                    false
                }
            }
            
            if (success) {
                Log.d(TAG, "Successfully processed input action: ${action.id}")
            } else {
                Log.w(TAG, "Failed to process input action: ${action.id}")
            }
            
            // Add small delay between gestures to prevent overwhelming the system
            delay(50)
            
        } catch (e: Exception) {
            Log.e(TAG, "Error processing input action: ${action.id}", e)
        }
    }
    
    /**
     * Get service status information
     */
    fun getServiceStatus(): Map<String, Any> {
        return mapOf(
            "isEnabled" to isServiceEnabled,
            "isGameActive" to isGameActive,
            "queueSize" to inputQueue.size,
            "gestureCount" to gestureCount,
            "lastGestureTime" to lastGestureTime,
            "isProcessingQueue" to isProcessingQueue
        )
    }
    
    /**
     * Get performance metrics
     */
    fun getPerformanceMetrics(): Map<String, Any> {
        val currentTime = System.currentTimeMillis()
        val timeSinceLastGesture = currentTime - lastGestureTime
        
        return mapOf(
            "totalGestures" to gestureCount,
            "queueSize" to inputQueue.size,
            "timeSinceLastGesture" to timeSinceLastGesture,
            "averageQueueProcessingTime" to 0, // TODO: Implement actual measurement
            "gesturesPerMinute" to if (gestureCount > 0) (gestureCount * 60000.0 / (currentTime - lastGestureTime)) else 0.0
        )
    }
}