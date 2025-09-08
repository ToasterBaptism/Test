package com.rocketleaguesideswipeaccess.modules

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.media.projection.MediaProjectionManager
import android.os.IBinder
import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.rocketleaguesideswipeaccess.services.ScreenCaptureService

/**
 * React Native module for screen capture functionality
 */
class ScreenCaptureModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    
    companion object {
        private const val TAG = "ScreenCaptureModule"
        private const val REQUEST_MEDIA_PROJECTION = 1001
    }
    
    private var screenCaptureService: ScreenCaptureService? = null
    private var isServiceBound = false
    
    private val serviceConnection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
            val binder = service as ScreenCaptureService.ScreenCaptureBinder
            screenCaptureService = binder.getService()
            isServiceBound = true
            Log.d(TAG, "Screen capture service connected")
        }
        
        override fun onServiceDisconnected(name: ComponentName?) {
            screenCaptureService = null
            isServiceBound = false
            Log.d(TAG, "Screen capture service disconnected")
        }
    }
    
    override fun getName(): String = "ScreenCaptureModule"
    
    override fun initialize() {
        super.initialize()
        bindToService()
    }
    
    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        unbindFromService()
    }
    
    /**
     * Bind to the screen capture service
     */
    private fun bindToService() {
        try {
            val intent = Intent(reactApplicationContext, ScreenCaptureService::class.java)
            reactApplicationContext.bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to bind to screen capture service", e)
        }
    }
    
    /**
     * Unbind from the screen capture service
     */
    private fun unbindFromService() {
        try {
            if (isServiceBound) {
                reactApplicationContext.unbindService(serviceConnection)
                isServiceBound = false
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to unbind from screen capture service", e)
        }
    }
    
    /**
     * Request screen capture permission
     */
    @ReactMethod
    fun requestScreenCapturePermission(promise: Promise) {
        try {
            val activity = currentActivity
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity available")
                return
            }
            
            val mediaProjectionManager = activity.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val captureIntent = mediaProjectionManager.createScreenCaptureIntent()
            
            // Store promise for later resolution
            screenCapturePermissionPromise = promise
            
            activity.startActivityForResult(captureIntent, REQUEST_MEDIA_PROJECTION)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to request screen capture permission", e)
            promise.reject("PERMISSION_ERROR", "Failed to request screen capture permission", e)
        }
    }
    
    /**
     * Start screen capture
     */
    @ReactMethod
    fun startCapture(config: ReadableMap, promise: Promise) {
        try {
            if (!isServiceBound || screenCaptureService == null) {
                promise.reject("SERVICE_NOT_BOUND", "Screen capture service not available")
                return
            }
            
            if (screenCapturePermissionResult == null) {
                promise.reject("NO_PERMISSION", "Screen capture permission not granted")
                return
            }
            
            val frameRate = if (config.hasKey("frameRate")) config.getInt("frameRate") else 30
            val quality = if (config.hasKey("quality")) config.getString("quality") else "medium"
            
            val intent = Intent(reactApplicationContext, ScreenCaptureService::class.java).apply {
                action = ScreenCaptureService.ACTION_START_CAPTURE
                putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, screenCapturePermissionResult!!.first)
                putExtra(ScreenCaptureService.EXTRA_RESULT_DATA, screenCapturePermissionResult!!.second)
                putExtra(ScreenCaptureService.EXTRA_FRAME_RATE, frameRate)
                putExtra(ScreenCaptureService.EXTRA_QUALITY, quality)
            }
            
            reactApplicationContext.startService(intent)
            promise.resolve(true)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start screen capture", e)
            promise.reject("START_CAPTURE_ERROR", "Failed to start screen capture", e)
        }
    }
    
    /**
     * Stop screen capture
     */
    @ReactMethod
    fun stopCapture(promise: Promise) {
        try {
            val intent = Intent(reactApplicationContext, ScreenCaptureService::class.java).apply {
                action = ScreenCaptureService.ACTION_STOP_CAPTURE
            }
            
            reactApplicationContext.startService(intent)
            promise.resolve(true)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to stop screen capture", e)
            promise.reject("STOP_CAPTURE_ERROR", "Failed to stop screen capture", e)
        }
    }
    
    /**
     * Set Region of Interest (ROI)
     */
    @ReactMethod
    fun setROI(x: Int, y: Int, width: Int, height: Int, promise: Promise) {
        try {
            if (isServiceBound && screenCaptureService != null) {
                screenCaptureService!!.setROI(x, y, width, height)
            }
            
            val intent = Intent(reactApplicationContext, ScreenCaptureService::class.java).apply {
                action = ScreenCaptureService.ACTION_SET_ROI
                putExtra(ScreenCaptureService.EXTRA_ROI_X, x)
                putExtra(ScreenCaptureService.EXTRA_ROI_Y, y)
                putExtra(ScreenCaptureService.EXTRA_ROI_WIDTH, width)
                putExtra(ScreenCaptureService.EXTRA_ROI_HEIGHT, height)
            }
            
            reactApplicationContext.startService(intent)
            promise.resolve(true)
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to set ROI", e)
            promise.reject("SET_ROI_ERROR", "Failed to set ROI", e)
        }
    }
    
    /**
     * Check if screen capture is active
     */
    @ReactMethod
    fun isCapturing(promise: Promise) {
        try {
            val isActive = if (isServiceBound && screenCaptureService != null) {
                screenCaptureService!!.isCapturingActive()
            } else {
                false
            }
            promise.resolve(isActive)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to check capture status", e)
            promise.reject("STATUS_ERROR", "Failed to check capture status", e)
        }
    }
    
    /**
     * Get display metrics
     */
    @ReactMethod
    fun getDisplayMetrics(promise: Promise) {
        try {
            val metrics = if (isServiceBound && screenCaptureService != null) {
                val (width, height, density) = screenCaptureService!!.getDisplayMetrics()
                Arguments.createMap().apply {
                    putInt("width", width)
                    putInt("height", height)
                    putInt("density", density)
                }
            } else {
                val displayMetrics = reactApplicationContext.resources.displayMetrics
                Arguments.createMap().apply {
                    putInt("width", displayMetrics.widthPixels)
                    putInt("height", displayMetrics.heightPixels)
                    putInt("density", displayMetrics.densityDpi)
                }
            }
            promise.resolve(metrics)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to get display metrics", e)
            promise.reject("METRICS_ERROR", "Failed to get display metrics", e)
        }
    }
    
    /**
     * Send frame data to React Native
     */
    fun sendFrameData(imageData: ByteArray, width: Int, height: Int, timestamp: Long) {
        try {
            val params = Arguments.createMap().apply {
                putString("data", android.util.Base64.encodeToString(imageData, android.util.Base64.DEFAULT))
                putInt("width", width)
                putInt("height", height)
                putDouble("timestamp", timestamp.toDouble())
            }
            
            reactApplicationContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("onFrameReady", params)
                
        } catch (e: Exception) {
            Log.e(TAG, "Failed to send frame data to React Native", e)
        }
    }
    
    // Static variables to handle permission results
    companion object {
        private var screenCapturePermissionPromise: Promise? = null
        private var screenCapturePermissionResult: Pair<Int, Intent>? = null
        
        /**
         * Handle activity result for screen capture permission
         */
        fun handleActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode == REQUEST_MEDIA_PROJECTION) {
                if (resultCode == Activity.RESULT_OK && data != null) {
                    screenCapturePermissionResult = Pair(resultCode, data)
                    screenCapturePermissionPromise?.resolve(true)
                } else {
                    screenCapturePermissionPromise?.reject("PERMISSION_DENIED", "Screen capture permission denied")
                }
                screenCapturePermissionPromise = null
            }
        }
    }
}