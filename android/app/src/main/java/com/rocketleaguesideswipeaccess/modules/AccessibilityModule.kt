package com.rocketleaguesideswipeaccess.modules

import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.rocketleaguesideswipeaccess.services.AccessibilityInputService

/**
 * React Native module for accessibility input functionality
 */
class AccessibilityModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    
    companion object {
        private const val TAG = "AccessibilityModule"
        private var accessibilityService: AccessibilityInputService? = null
        
        /**
         * Set the accessibility service instance (called from the service)
         */
        fun setAccessibilityService(service: AccessibilityInputService?) {
            accessibilityService = service
            Log.d(TAG, "Accessibility service instance ${if (service != null) "set" else "cleared"}")
        }
    }
    
    override fun getName(): String = "AccessibilityModule"
    
    /**
     * Check if accessibility service is enabled
     */
    @ReactMethod
    fun isAccessibilityServiceEnabled(promise: Promise) {
        try {
            val isEnabled = isAccessibilityServiceEnabledInternal()
            promise.resolve(isEnabled)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to check accessibility service status", e)
            promise.reject("STATUS_ERROR", "Failed to check accessibility service status", e)
        }
    }
    
    /**
     * Open accessibility settings
     */
    @ReactMethod
    fun openAccessibilitySettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            reactApplicationContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to open accessibility settings", e)
            promise.reject("SETTINGS_ERROR", "Failed to open accessibility settings", e)
        }
    }
    
    /**
     * Simulate a tap gesture
     */
    @ReactMethod
    fun simulateTap(x: Double, y: Double, duration: Double, promise: Promise) {
        try {
            if (accessibilityService == null) {
                promise.reject("SERVICE_NOT_AVAILABLE", "Accessibility service not available")
                return
            }
            
            val success = accessibilityService!!.simulateTap(
                x.toFloat(),
                y.toFloat(),
                duration.toLong()
            )
            
            promise.resolve(success)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to simulate tap", e)
            promise.reject("TAP_ERROR", "Failed to simulate tap", e)
        }
    }
    
    /**
     * Simulate a swipe gesture
     */
    @ReactMethod
    fun simulateSwipe(
        startX: Double, startY: Double,
        endX: Double, endY: Double,
        duration: Double,
        promise: Promise
    ) {
        try {
            if (accessibilityService == null) {
                promise.reject("SERVICE_NOT_AVAILABLE", "Accessibility service not available")
                return
            }
            
            val success = accessibilityService!!.simulateSwipe(
                startX.toFloat(), startY.toFloat(),
                endX.toFloat(), endY.toFloat(),
                duration.toLong()
            )
            
            promise.resolve(success)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to simulate swipe", e)
            promise.reject("SWIPE_ERROR", "Failed to simulate swipe", e)
        }
    }
    
    /**
     * Simulate a hold gesture
     */
    @ReactMethod
    fun simulateHold(x: Double, y: Double, duration: Double, promise: Promise) {
        try {
            if (accessibilityService == null) {
                promise.reject("SERVICE_NOT_AVAILABLE", "Accessibility service not available")
                return
            }
            
            val success = accessibilityService!!.simulateHold(
                x.toFloat(),
                y.toFloat(),
                duration.toLong()
            )
            
            promise.resolve(success)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to simulate hold", e)
            promise.reject("HOLD_ERROR", "Failed to simulate hold", e)
        }
    }
    
    /**
     * Queue an input action
     */
    @ReactMethod
    fun queueInputAction(actionData: ReadableMap, promise: Promise) {
        try {
            if (accessibilityService == null) {
                promise.reject("SERVICE_NOT_AVAILABLE", "Accessibility service not available")
                return
            }
            
            val action = AccessibilityInputService.InputAction(
                id = actionData.getString("id") ?: "unknown",
                type = actionData.getString("type") ?: "tap",
                x = actionData.getDouble("x").toFloat(),
                y = actionData.getDouble("y").toFloat(),
                endX = if (actionData.hasKey("endX")) actionData.getDouble("endX").toFloat() else actionData.getDouble("x").toFloat(),
                endY = if (actionData.hasKey("endY")) actionData.getDouble("endY").toFloat() else actionData.getDouble("y").toFloat(),
                duration = if (actionData.hasKey("duration")) actionData.getDouble("duration").toLong() else 100L,
                pressure = if (actionData.hasKey("pressure")) actionData.getDouble("pressure").toFloat() else 1.0f,
                priority = when (actionData.getString("priority")) {
                    "low" -> AccessibilityInputService.InputAction.Priority.LOW
                    "high" -> AccessibilityInputService.InputAction.Priority.HIGH
                    "critical" -> AccessibilityInputService.InputAction.Priority.CRITICAL
                    else -> AccessibilityInputService.InputAction.Priority.MEDIUM
                }
            )
            
            val success = accessibilityService!!.queueInputAction(action)
            promise.resolve(success)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to queue input action", e)
            promise.reject("QUEUE_ERROR", "Failed to queue input action", e)
        }
    }
    
    /**
     * Clear the input queue
     */
    @ReactMethod
    fun clearInputQueue(promise: Promise) {
        try {
            if (accessibilityService == null) {
                promise.reject("SERVICE_NOT_AVAILABLE", "Accessibility service not available")
                return
            }
            
            accessibilityService!!.clearInputQueue()
            promise.resolve(true)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to clear input queue", e)
            promise.reject("CLEAR_ERROR", "Failed to clear input queue", e)
        }
    }
    
    /**
     * Get service status
     */
    @ReactMethod
    fun getServiceStatus(promise: Promise) {
        try {
            if (accessibilityService == null) {
                val status = Arguments.createMap().apply {
                    putBoolean("isEnabled", false)
                    putBoolean("isGameActive", false)
                    putInt("queueSize", 0)
                    putInt("gestureCount", 0)
                    putDouble("lastGestureTime", 0.0)
                    putBoolean("isProcessingQueue", false)
                }
                promise.resolve(status)
                return
            }
            
            val statusMap = accessibilityService!!.getServiceStatus()
            val status = Arguments.createMap().apply {
                putBoolean("isEnabled", statusMap["isEnabled"] as Boolean)
                putBoolean("isGameActive", statusMap["isGameActive"] as Boolean)
                putInt("queueSize", statusMap["queueSize"] as Int)
                putInt("gestureCount", statusMap["gestureCount"] as Int)
                putDouble("lastGestureTime", (statusMap["lastGestureTime"] as Long).toDouble())
                putBoolean("isProcessingQueue", statusMap["isProcessingQueue"] as Boolean)
            }
            
            promise.resolve(status)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to get service status", e)
            promise.reject("STATUS_ERROR", "Failed to get service status", e)
        }
    }
    
    /**
     * Get performance metrics
     */
    @ReactMethod
    fun getPerformanceMetrics(promise: Promise) {
        try {
            if (accessibilityService == null) {
                val metrics = Arguments.createMap().apply {
                    putInt("totalGestures", 0)
                    putInt("queueSize", 0)
                    putDouble("timeSinceLastGesture", 0.0)
                    putDouble("averageQueueProcessingTime", 0.0)
                    putDouble("gesturesPerMinute", 0.0)
                }
                promise.resolve(metrics)
                return
            }
            
            val metricsMap = accessibilityService!!.getPerformanceMetrics()
            val metrics = Arguments.createMap().apply {
                putInt("totalGestures", metricsMap["totalGestures"] as Int)
                putInt("queueSize", metricsMap["queueSize"] as Int)
                putDouble("timeSinceLastGesture", (metricsMap["timeSinceLastGesture"] as Long).toDouble())
                putDouble("averageQueueProcessingTime", metricsMap["averageQueueProcessingTime"] as Double)
                putDouble("gesturesPerMinute", metricsMap["gesturesPerMinute"] as Double)
            }
            
            promise.resolve(metrics)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to get performance metrics", e)
            promise.reject("METRICS_ERROR", "Failed to get performance metrics", e)
        }
    }
    
    /**
     * Send game state change event to React Native
     */
    fun sendGameStateChange(isGameActive: Boolean, gameState: String) {
        try {
            val params = Arguments.createMap().apply {
                putBoolean("isGameActive", isGameActive)
                putString("gameState", gameState)
                putDouble("timestamp", System.currentTimeMillis().toDouble())
            }
            
            reactApplicationContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("onGameStateChange", params)
                
        } catch (e: Exception) {
            Log.e(TAG, "Failed to send game state change to React Native", e)
        }
    }
    
    /**
     * Internal method to check if accessibility service is enabled
     */
    private fun isAccessibilityServiceEnabledInternal(): Boolean {
        val accessibilityEnabled = try {
            Settings.Secure.getInt(
                reactApplicationContext.contentResolver,
                Settings.Secure.ACCESSIBILITY_ENABLED
            )
        } catch (e: Settings.SettingNotFoundException) {
            0
        }
        
        if (accessibilityEnabled != 1) {
            return false
        }
        
        val enabledServices = Settings.Secure.getString(
            reactApplicationContext.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        )
        
        val serviceName = "${reactApplicationContext.packageName}/.services.AccessibilityInputService"
        return enabledServices?.contains(serviceName) == true
    }
}