package com.rocketleaguesideswipeaccess.services

import android.app.*
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.*
import android.util.DisplayMetrics
import android.util.Log
import androidx.core.app.NotificationCompat
import com.rocketleaguesideswipeaccess.R
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer

/**
 * Service for capturing screen frames using MediaProjection API
 * Provides real-time screen capture for AI processing
 */
class ScreenCaptureService : Service() {
    
    companion object {
        private const val TAG = "ScreenCaptureService"
        private const val NOTIFICATION_ID = 1001
        private const val CHANNEL_ID = "screen_capture_channel"
        
        // Service actions
        const val ACTION_START_CAPTURE = "start_capture"
        const val ACTION_STOP_CAPTURE = "stop_capture"
        const val ACTION_SET_ROI = "set_roi"
        
        // Intent extras
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        const val EXTRA_FRAME_RATE = "frame_rate"
        const val EXTRA_QUALITY = "quality"
        const val EXTRA_ROI_X = "roi_x"
        const val EXTRA_ROI_Y = "roi_y"
        const val EXTRA_ROI_WIDTH = "roi_width"
        const val EXTRA_ROI_HEIGHT = "roi_height"
    }
    
    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var mediaProjectionManager: MediaProjectionManager? = null
    
    private var isCapturing = false
    private var frameRate = 30
    private var quality = "medium"
    
    // Region of Interest (ROI) for focused capture
    private var roiX = 0
    private var roiY = 0
    private var roiWidth = 0
    private var roiHeight = 0
    
    // Display metrics
    private var displayWidth = 0
    private var displayHeight = 0
    private var displayDensity = 0
    
    // Handler for frame processing
    private var backgroundHandler: Handler? = null
    private var backgroundThread: HandlerThread? = null
    
    // Binder for service communication
    private val binder = ScreenCaptureBinder()
    
    inner class ScreenCaptureBinder : Binder() {
        fun getService(): ScreenCaptureService = this@ScreenCaptureService
    }
    
    override fun onCreate() {
        super.onCreate()
        Log.d(TAG, "ScreenCaptureService created")
        
        mediaProjectionManager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        
        // Get display metrics
        val displayMetrics = resources.displayMetrics
        displayWidth = displayMetrics.widthPixels
        displayHeight = displayMetrics.heightPixels
        displayDensity = displayMetrics.densityDpi
        
        // Initialize ROI to full screen
        roiWidth = displayWidth
        roiHeight = displayHeight
        
        createNotificationChannel()
        startBackgroundThread()
    }
    
    override fun onBind(intent: Intent?): IBinder {
        return binder
    }
    
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START_CAPTURE -> {
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
                val resultData = intent.getParcelableExtra<Intent>(EXTRA_RESULT_DATA)
                frameRate = intent.getIntExtra(EXTRA_FRAME_RATE, 30)
                quality = intent.getStringExtra(EXTRA_QUALITY) ?: "medium"
                
                if (resultCode == Activity.RESULT_OK && resultData != null) {
                    startCapture(resultCode, resultData)
                }
            }
            ACTION_STOP_CAPTURE -> {
                stopCapture()
            }
            ACTION_SET_ROI -> {
                roiX = intent.getIntExtra(EXTRA_ROI_X, 0)
                roiY = intent.getIntExtra(EXTRA_ROI_Y, 0)
                roiWidth = intent.getIntExtra(EXTRA_ROI_WIDTH, displayWidth)
                roiHeight = intent.getIntExtra(EXTRA_ROI_HEIGHT, displayHeight)
                Log.d(TAG, "ROI updated: ($roiX, $roiY, $roiWidth, $roiHeight)")
            }
        }
        
        return START_STICKY
    }
    
    override fun onDestroy() {
        super.onDestroy()
        Log.d(TAG, "ScreenCaptureService destroyed")
        stopCapture()
        stopBackgroundThread()
    }
    
    /**
     * Start screen capture
     */
    private fun startCapture(resultCode: Int, resultData: Intent) {
        if (isCapturing) {
            Log.w(TAG, "Screen capture already active")
            return
        }
        
        try {
            mediaProjection = mediaProjectionManager?.getMediaProjection(resultCode, resultData)
            
            if (mediaProjection == null) {
                Log.e(TAG, "Failed to create MediaProjection")
                return
            }
            
            // Create ImageReader for frame capture
            val captureWidth = if (roiWidth > 0) roiWidth else displayWidth
            val captureHeight = if (roiHeight > 0) roiHeight else displayHeight
            
            imageReader = ImageReader.newInstance(
                captureWidth,
                captureHeight,
                PixelFormat.RGBA_8888,
                2 // Max images in queue
            )
            
            imageReader?.setOnImageAvailableListener(imageAvailableListener, backgroundHandler)
            
            // Create virtual display
            virtualDisplay = mediaProjection?.createVirtualDisplay(
                "ScreenCapture",
                captureWidth,
                captureHeight,
                displayDensity,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                imageReader?.surface,
                null,
                backgroundHandler
            )
            
            isCapturing = true
            startForeground(NOTIFICATION_ID, createNotification())
            
            Log.i(TAG, "Screen capture started: ${captureWidth}x${captureHeight} @ ${frameRate}fps")
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start screen capture", e)
            stopCapture()
        }
    }
    
    /**
     * Stop screen capture
     */
    private fun stopCapture() {
        if (!isCapturing) {
            return
        }
        
        try {
            virtualDisplay?.release()
            virtualDisplay = null
            
            imageReader?.close()
            imageReader = null
            
            mediaProjection?.stop()
            mediaProjection = null
            
            isCapturing = false
            stopForeground(true)
            
            Log.i(TAG, "Screen capture stopped")
            
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping screen capture", e)
        }
    }
    
    /**
     * Image available listener for processing captured frames
     */
    private val imageAvailableListener = ImageReader.OnImageAvailableListener { reader ->
        try {
            val image = reader.acquireLatestImage()
            if (image != null) {
                processImage(image)
                image.close()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error processing captured image", e)
        }
    }
    
    /**
     * Process captured image and convert to bitmap
     */
    private fun processImage(image: Image) {
        try {
            val planes = image.planes
            val buffer = planes[0].buffer
            val pixelStride = planes[0].pixelStride
            val rowStride = planes[0].rowStride
            val rowPadding = rowStride - pixelStride * image.width
            
            // Create bitmap from image buffer
            val bitmap = Bitmap.createBitmap(
                image.width + rowPadding / pixelStride,
                image.height,
                Bitmap.Config.ARGB_8888
            )
            bitmap.copyPixelsFromBuffer(buffer)
            
            // Crop to ROI if needed
            val finalBitmap = if (roiX > 0 || roiY > 0 || roiWidth < displayWidth || roiHeight < displayHeight) {
                val cropX = maxOf(0, roiX)
                val cropY = maxOf(0, roiY)
                val cropWidth = minOf(roiWidth, bitmap.width - cropX)
                val cropHeight = minOf(roiHeight, bitmap.height - cropY)
                
                if (cropWidth > 0 && cropHeight > 0) {
                    Bitmap.createBitmap(bitmap, cropX, cropY, cropWidth, cropHeight)
                } else {
                    bitmap
                }
            } else {
                bitmap
            }
            
            // Convert bitmap to byte array for transmission
            val outputStream = ByteArrayOutputStream()
            val compressFormat = when (quality) {
                "high" -> Bitmap.CompressFormat.PNG
                "low" -> Bitmap.CompressFormat.JPEG
                else -> Bitmap.CompressFormat.WEBP
            }
            val compressQuality = when (quality) {
                "high" -> 100
                "low" -> 60
                else -> 80
            }
            
            finalBitmap.compress(compressFormat, compressQuality, outputStream)
            val imageData = outputStream.toByteArray()
            
            // Send frame data to React Native
            sendFrameToReactNative(imageData, finalBitmap.width, finalBitmap.height)
            
            // Clean up
            if (finalBitmap != bitmap) {
                finalBitmap.recycle()
            }
            bitmap.recycle()
            
        } catch (e: Exception) {
            Log.e(TAG, "Error processing image", e)
        }
    }
    
    /**
     * Send captured frame data to React Native
     */
    private fun sendFrameToReactNative(imageData: ByteArray, width: Int, height: Int) {
        // This will be implemented to communicate with React Native
        // For now, we'll just log the frame info
        Log.d(TAG, "Frame captured: ${width}x${height}, size: ${imageData.size} bytes")
        
        // TODO: Implement React Native bridge communication
        // This could use:
        // 1. React Native modules/bridges
        // 2. EventEmitter to send data to JavaScript
        // 3. Shared memory or file-based communication
    }
    
    /**
     * Create notification channel for foreground service
     */
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Screen Capture Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Notification for screen capture service"
                setShowBadge(false)
            }
            
            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager.createNotificationChannel(channel)
        }
    }
    
    /**
     * Create notification for foreground service
     */
    private fun createNotification(): Notification {
        val stopIntent = Intent(this, ScreenCaptureService::class.java).apply {
            action = ACTION_STOP_CAPTURE
        }
        val stopPendingIntent = PendingIntent.getService(
            this, 0, stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.screen_capture_notification_title))
            .setContentText(getString(R.string.screen_capture_notification_text))
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .addAction(R.drawable.ic_launcher_foreground, "Stop", stopPendingIntent)
            .setOngoing(true)
            .build()
    }
    
    /**
     * Start background thread for image processing
     */
    private fun startBackgroundThread() {
        backgroundThread = HandlerThread("ScreenCaptureThread").apply {
            start()
        }
        backgroundHandler = Handler(backgroundThread!!.looper)
    }
    
    /**
     * Stop background thread
     */
    private fun stopBackgroundThread() {
        backgroundThread?.quitSafely()
        try {
            backgroundThread?.join()
            backgroundThread = null
            backgroundHandler = null
        } catch (e: InterruptedException) {
            Log.e(TAG, "Error stopping background thread", e)
        }
    }
    
    /**
     * Public methods for service control
     */
    fun isCapturingActive(): Boolean = isCapturing
    
    fun getCurrentFrameRate(): Int = frameRate
    
    fun getCurrentQuality(): String = quality
    
    fun setROI(x: Int, y: Int, width: Int, height: Int) {
        roiX = x
        roiY = y
        roiWidth = width
        roiHeight = height
        Log.d(TAG, "ROI set to: ($x, $y, $width, $height)")
    }
    
    fun getDisplayMetrics(): Triple<Int, Int, Int> {
        return Triple(displayWidth, displayHeight, displayDensity)
    }
}