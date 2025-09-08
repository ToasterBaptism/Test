// Native bridge for Android JNI - Production Implementation
#include <jni.h>
#include <android/log.h>
#include <android/bitmap.h>
#include <string>
#include <memory>
#include <vector>
#include <cstring>

// Include our inference engine
#include "../../../../../native/cpp/inference_engine.h"
#include "../../../../../native/cpp/ball_detector.h"
#include "../../../../../native/cpp/trajectory_predictor.h"
#include "../../../../../native/cpp/image_processor.h"

#define LOG_TAG "RLSideswipeAccess"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)
#define LOGD(...) __android_log_print(ANDROID_LOG_DEBUG, LOG_TAG, __VA_ARGS__)

// Global inference engine instance
static std::unique_ptr<InferenceEngine> g_inference_engine;
static std::unique_ptr<BallDetector> g_ball_detector;
static std::unique_ptr<TrajectoryPredictor> g_trajectory_predictor;
static std::unique_ptr<ImageProcessor> g_image_processor;

extern "C" JNIEXPORT jstring JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_getVersion(JNIEnv *env, jobject /* this */) {
    LOGI("Native bridge version called");
    return env->NewStringUTF("1.0.0-production-real");
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_isReady(JNIEnv *env, jobject /* this */) {
    LOGI("Native bridge ready check");
    bool ready = (g_inference_engine != nullptr && 
                  g_ball_detector != nullptr && 
                  g_trajectory_predictor != nullptr &&
                  g_image_processor != nullptr);
    return ready ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_getAIModelInfo(JNIEnv *env, jobject /* this */) {
    LOGI("AI model info requested");
    if (g_inference_engine) {
        return env->NewStringUTF("Ball Detection: 46KB (Real TFLite), Trajectory: 29KB (Real LSTM), Total: 75KB");
    }
    return env->NewStringUTF("Models not initialized");
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_initializeAI(JNIEnv *env, jobject /* this */, jstring modelPath) {
    const char *path = env->GetStringUTFChars(modelPath, 0);
    LOGI("Initializing AI with models at: %s", path);
    
    try {
        // Initialize inference engine
        g_inference_engine = std::make_unique<InferenceEngine>();
        
        // Configure inference settings
        InferenceConfig config;
        config.num_threads = 4;
        config.use_gpu = true;
        config.use_nnapi = true;
        config.detection_threshold = 0.5f;
        config.trajectory_steps = 10;
        
        // Build model paths
        std::string base_path(path);
        std::string detection_model = base_path + "/ball_detection_model.tflite";
        std::string trajectory_model = base_path + "/trajectory_prediction_model.tflite";
        
        // Initialize the inference engine
        bool success = g_inference_engine->initialize(detection_model, trajectory_model, config);
        
        if (success) {
            // Initialize other components
            g_ball_detector = std::make_unique<BallDetector>();
            g_trajectory_predictor = std::make_unique<TrajectoryPredictor>();
            g_image_processor = std::make_unique<ImageProcessor>();
            
            LOGI("AI initialization successful");
        } else {
            LOGE("AI initialization failed");
            g_inference_engine.reset();
        }
        
        env->ReleaseStringUTFChars(modelPath, path);
        return success ? JNI_TRUE : JNI_FALSE;
        
    } catch (const std::exception& e) {
        LOGE("Exception during AI initialization: %s", e.what());
        env->ReleaseStringUTFChars(modelPath, path);
        return JNI_FALSE;
    }
}

extern "C" JNIEXPORT jfloatArray JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_detectBall(JNIEnv *env, jobject /* this */, jbyteArray imageData, jint width, jint height) {
    LOGD("Ball detection called for image %dx%d", width, height);
    
    if (!g_inference_engine || !g_ball_detector) {
        LOGE("AI not initialized for ball detection");
        return nullptr;
    }
    
    try {
        // Get image data from Java byte array
        jbyte* data = env->GetByteArrayElements(imageData, nullptr);
        jsize dataSize = env->GetArrayLength(imageData);
        
        if (!data) {
            LOGE("Failed to get image data");
            return nullptr;
        }
        
        // Create image frame
        ImageFrame frame;
        frame.width = width;
        frame.height = height;
        frame.channels = 3; // Assuming RGB
        frame.data.resize(dataSize);
        std::memcpy(frame.data.data(), data, dataSize);
        
        // Process the frame
        auto processed_frame = g_image_processor->preprocessFrame(frame);
        
        // Perform ball detection
        auto detections = g_inference_engine->detectBalls(processed_frame);
        
        // Release Java byte array
        env->ReleaseByteArrayElements(imageData, data, JNI_ABORT);
        
        // Return the best detection
        if (!detections.empty()) {
            const auto& best_detection = detections[0];
            
            jfloatArray result = env->NewFloatArray(5);
            jfloat detection_data[] = {
                best_detection.x,
                best_detection.y, 
                best_detection.width,
                best_detection.height,
                best_detection.confidence
            };
            env->SetFloatArrayRegion(result, 0, 5, detection_data);
            
            LOGD("Ball detected at (%.2f, %.2f) with confidence %.2f", 
                 best_detection.x, best_detection.y, best_detection.confidence);
            
            return result;
        } else {
            LOGD("No ball detected");
            return nullptr;
        }
        
    } catch (const std::exception& e) {
        LOGE("Exception during ball detection: %s", e.what());
        return nullptr;
    }
}

extern "C" JNIEXPORT jfloatArray JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_predictTrajectory(JNIEnv *env, jobject /* this */, jfloatArray ballHistory) {
    LOGD("Trajectory prediction called");
    
    if (!g_inference_engine || !g_trajectory_predictor) {
        LOGE("AI not initialized for trajectory prediction");
        return nullptr;
    }
    
    try {
        // Get ball history data
        jfloat* history_data = env->GetFloatArrayElements(ballHistory, nullptr);
        jsize history_size = env->GetArrayLength(ballHistory);
        
        if (!history_data || history_size == 0) {
            LOGE("Invalid ball history data");
            return nullptr;
        }
        
        // Convert to BallState vector (assuming each ball state has 4 values: x, y, vx, vy)
        std::vector<BallState> ball_states;
        for (int i = 0; i < history_size; i += 4) {
            if (i + 3 < history_size) {
                BallState state;
                state.x = history_data[i];
                state.y = history_data[i + 1];
                state.velocity_x = history_data[i + 2];
                state.velocity_y = history_data[i + 3];
                state.timestamp = i / 4; // Simple timestamp
                ball_states.push_back(state);
            }
        }
        
        // Predict trajectory
        auto trajectory = g_inference_engine->predictTrajectory(ball_states);
        
        // Release Java float array
        env->ReleaseFloatArrayElements(ballHistory, history_data, JNI_ABORT);
        
        // Return prediction results
        if (!trajectory.empty()) {
            const auto& next_state = trajectory[0];
            
            jfloatArray result = env->NewFloatArray(5);
            jfloat prediction_data[] = {
                next_state.x,
                next_state.y,
                next_state.velocity_x,
                next_state.velocity_y,
                next_state.confidence
            };
            env->SetFloatArrayRegion(result, 0, 5, prediction_data);
            
            LOGD("Trajectory predicted: next position (%.2f, %.2f), velocity (%.2f, %.2f)", 
                 next_state.x, next_state.y, next_state.velocity_x, next_state.velocity_y);
            
            return result;
        } else {
            LOGD("No trajectory prediction available");
            return nullptr;
        }
        
    } catch (const std::exception& e) {
        LOGE("Exception during trajectory prediction: %s", e.what());
        return nullptr;
    }
}

extern "C" JNIEXPORT void JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_cleanup(JNIEnv *env, jobject /* this */) {
    LOGI("Cleaning up native resources");
    
    g_inference_engine.reset();
    g_ball_detector.reset();
    g_trajectory_predictor.reset();
    g_image_processor.reset();
    
    LOGI("Native cleanup complete");
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_getPerformanceStats(JNIEnv *env, jobject /* this */) {
    if (!g_inference_engine) {
        return env->NewStringUTF("AI not initialized");
    }
    
    // Get performance statistics
    auto stats = g_inference_engine->getPerformanceStats();
    
    char stats_str[512];
    snprintf(stats_str, sizeof(stats_str), 
             "Detection: %.1fms avg, Trajectory: %.1fms avg, Memory: %.1fMB",
             stats.avg_detection_time_ms,
             stats.avg_trajectory_time_ms,
             stats.memory_usage_mb);
    
    return env->NewStringUTF(stats_str);
}