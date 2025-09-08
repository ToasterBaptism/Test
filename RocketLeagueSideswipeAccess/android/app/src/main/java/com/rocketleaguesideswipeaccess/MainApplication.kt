package com.rocketleaguesideswipeaccess

import android.app.Application
import android.util.Log

class MainApplication : Application() {
    
    private val TAG = "RLSideswipeAccess"
    
    override fun onCreate() {
        super.onCreate()
        Log.i(TAG, "Application started")
        
        // Copy AI models to internal storage if needed
        copyModelsToInternalStorage()
    }
    
    private fun copyModelsToInternalStorage() {
        try {
            val modelsDir = java.io.File(filesDir, "models")
            if (!modelsDir.exists()) {
                modelsDir.mkdirs()
                Log.i(TAG, "Created models directory: ${modelsDir.absolutePath}")
            }
            
            // Copy models from assets to internal storage
            val assetManager = assets
            val modelFiles = arrayOf(
                "ball_detection_model.tflite",
                "trajectory_prediction_model.tflite",
                "model_metadata.json"
            )
            
            for (modelFile in modelFiles) {
                try {
                    val inputStream = assetManager.open("models/$modelFile")
                    val outputFile = java.io.File(modelsDir, modelFile)
                    val outputStream = java.io.FileOutputStream(outputFile)
                    
                    inputStream.copyTo(outputStream)
                    inputStream.close()
                    outputStream.close()
                    
                    Log.i(TAG, "Copied model: $modelFile (${outputFile.length()} bytes)")
                } catch (e: Exception) {
                    Log.w(TAG, "Could not copy model $modelFile: ${e.message}")
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error setting up models: ${e.message}")
        }
    }
}