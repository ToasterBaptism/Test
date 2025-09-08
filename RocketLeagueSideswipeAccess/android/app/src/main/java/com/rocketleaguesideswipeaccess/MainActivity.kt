package com.rocketleaguesideswipeaccess

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import android.util.Log

class MainActivity : Activity() {
    
    private val TAG = "RLSideswipeAccess"
    
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        // Create a simple layout programmatically
        val layout = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding(50, 50, 50, 50)
        }
        
        // Title
        val titleText = TextView(this).apply {
            text = "Rocket League Sideswipe Access"
            textSize = 24f
            setPadding(0, 0, 0, 30)
        }
        layout.addView(titleText)
        
        // Version info
        val versionText = TextView(this).apply {
            text = "Version: ${NativeBridge.getVersion()}"
            textSize = 16f
            setPadding(0, 0, 0, 20)
        }
        layout.addView(versionText)
        
        // AI Model info
        val modelText = TextView(this).apply {
            text = "AI Models: ${NativeBridge.getAIModelInfo()}"
            textSize = 14f
            setPadding(0, 0, 0, 20)
        }
        layout.addView(modelText)
        
        // Ready status
        val statusText = TextView(this).apply {
            text = "Status: ${if (NativeBridge.isReady()) "Ready" else "Not Ready"}"
            textSize = 14f
            setPadding(0, 0, 0, 30)
        }
        layout.addView(statusText)
        
        // Initialize AI button
        val initButton = Button(this).apply {
            text = "Initialize AI Models"
            setOnClickListener {
                val modelPath = "${filesDir}/models"
                val success = NativeBridge.initializeAI(modelPath)
                Toast.makeText(this@MainActivity, 
                    if (success) "AI Initialized Successfully" else "AI Initialization Failed", 
                    Toast.LENGTH_SHORT).show()
                
                // Update status
                statusText.text = "Status: ${if (NativeBridge.isReady()) "Ready" else "Not Ready"}"
            }
        }
        layout.addView(initButton)
        
        // Test detection button
        val testButton = Button(this).apply {
            text = "Test Ball Detection"
            setOnClickListener {
                // Create dummy image data for testing
                val dummyImageData = ByteArray(640 * 480 * 3) { (it % 256).toByte() }
                val result = NativeBridge.detectBall(dummyImageData, 640, 480)
                
                if (result != null) {
                    val message = "Ball detected at (${result[0]}, ${result[1]}) with confidence ${result[4]}"
                    Toast.makeText(this@MainActivity, message, Toast.LENGTH_LONG).show()
                    Log.i(TAG, message)
                } else {
                    Toast.makeText(this@MainActivity, "No ball detected", Toast.LENGTH_SHORT).show()
                }
            }
        }
        layout.addView(testButton)
        
        // Performance stats button
        val statsButton = Button(this).apply {
            text = "Performance Stats"
            setOnClickListener {
                val stats = NativeBridge.getPerformanceStats()
                Toast.makeText(this@MainActivity, stats, Toast.LENGTH_LONG).show()
                Log.i(TAG, "Performance: $stats")
            }
        }
        layout.addView(statsButton)
        
        setContentView(layout)
        
        Log.i(TAG, "MainActivity created successfully")
        Log.i(TAG, "Native bridge version: ${NativeBridge.getVersion()}")
    }
    
    override fun onDestroy() {
        super.onDestroy()
        NativeBridge.cleanup()
        Log.i(TAG, "MainActivity destroyed, native resources cleaned up")
    }
}