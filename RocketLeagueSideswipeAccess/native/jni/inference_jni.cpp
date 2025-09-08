#include <jni.h>
#include <android/log.h>
#include <android/bitmap.h>
#include <string>
#include <memory>
#include <vector>
#include "../cpp/inference_engine.h"

#define LOG_TAG "InferenceJNI"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)

using namespace rlsa;

// Global inference engine instance
static std::unique_ptr<InferenceEngine> g_inference_engine;

extern "C" {

JNIEXPORT jlong JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeCreateEngine(
    JNIEnv* env, jobject /* this */) {
    
    LOGI("Creating native inference engine");
    
    auto engine = createInferenceEngine();
    if (!engine) {
        LOGE("Failed to create inference engine");
        return 0;
    }
    
    // Store global reference for convenience
    g_inference_engine = std::move(engine);
    
    return reinterpret_cast<jlong>(g_inference_engine.get());
}

JNIEXPORT jboolean JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeInitialize(
    JNIEnv* env, jobject /* this */, jlong engine_ptr,
    jstring detection_model_path, jstring trajectory_model_path,
    jboolean use_gpu, jboolean use_nnapi, jint num_threads,
    jfloat detection_threshold, jfloat nms_threshold) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return JNI_FALSE;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    
    // Convert Java strings to C++ strings
    const char* detection_path_cstr = env->GetStringUTFChars(detection_model_path, nullptr);
    const char* trajectory_path_cstr = env->GetStringUTFChars(trajectory_model_path, nullptr);
    
    std::string detection_path(detection_path_cstr);
    std::string trajectory_path(trajectory_path_cstr);
    
    env->ReleaseStringUTFChars(detection_model_path, detection_path_cstr);
    env->ReleaseStringUTFChars(trajectory_model_path, trajectory_path_cstr);
    
    // Setup configuration
    InferenceConfig config;
    config.use_gpu_delegate = use_gpu;
    config.use_nnapi_delegate = use_nnapi;
    config.num_threads = num_threads;
    config.detection_threshold = detection_threshold;
    config.nms_threshold = nms_threshold;
    
    LOGI("Initializing engine with:");
    LOGI("  Detection model: %s", detection_path.c_str());
    LOGI("  Trajectory model: %s", trajectory_path.c_str());
    LOGI("  GPU: %s, NNAPI: %s, Threads: %d", 
         use_gpu ? "true" : "false", 
         use_nnapi ? "true" : "false", 
         num_threads);
    
    bool success = engine->initialize(detection_path, trajectory_path, config);
    
    if (success) {
        LOGI("Engine initialized successfully");
    } else {
        LOGE("Engine initialization failed");
    }
    
    return success ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jobject JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeProcessBitmap(
    JNIEnv* env, jobject /* this */, jlong engine_ptr, jobject bitmap) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return nullptr;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    
    // Get bitmap info
    AndroidBitmapInfo bitmap_info;
    if (AndroidBitmap_getInfo(env, bitmap, &bitmap_info) < 0) {
        LOGE("Failed to get bitmap info");
        return nullptr;
    }
    
    // Lock bitmap pixels
    void* bitmap_pixels;
    if (AndroidBitmap_lockPixels(env, bitmap, &bitmap_pixels) < 0) {
        LOGE("Failed to lock bitmap pixels");
        return nullptr;
    }
    
    // Convert bitmap to OpenCV Mat
    cv::Mat frame = ImageUtils::bitmapToMat(
        bitmap_pixels, 
        bitmap_info.width, 
        bitmap_info.height, 
        bitmap_info.format
    );
    
    // Unlock bitmap
    AndroidBitmap_unlockPixels(env, bitmap);
    
    if (frame.empty()) {
        LOGE("Failed to convert bitmap to Mat");
        return nullptr;
    }
    
    // Process frame
    std::vector<BallDetection> detections;
    TrajectoryPrediction prediction;
    
    bool success = engine->processFrame(frame, detections, prediction);
    
    if (!success) {
        LOGE("Frame processing failed");
        return nullptr;
    }
    
    // Create result object
    jclass result_class = env->FindClass("com/rocketleaguesideswipeaccess/types/ProcessingResult");
    if (!result_class) {
        LOGE("Failed to find ProcessingResult class");
        return nullptr;
    }
    
    jmethodID constructor = env->GetMethodID(result_class, "<init>", "()V");
    if (!constructor) {
        LOGE("Failed to find ProcessingResult constructor");
        return nullptr;
    }
    
    jobject result = env->NewObject(result_class, constructor);
    if (!result) {
        LOGE("Failed to create ProcessingResult object");
        return nullptr;
    }
    
    // Set detection results
    if (!detections.empty()) {
        jclass detection_class = env->FindClass("com/rocketleaguesideswipeaccess/types/BallDetection");
        jmethodID detection_constructor = env->GetMethodID(detection_class, "<init>", "(FFFFJ)V");
        
        jobjectArray detection_array = env->NewObjectArray(detections.size(), detection_class, nullptr);
        
        for (size_t i = 0; i < detections.size(); ++i) {
            const auto& detection = detections[i];
            jobject detection_obj = env->NewObject(detection_class, detection_constructor,
                                                  detection.x, detection.y,
                                                  detection.width, detection.height,
                                                  detection.confidence, detection.timestamp);
            env->SetObjectArrayElement(detection_array, i, detection_obj);
            env->DeleteLocalRef(detection_obj);
        }
        
        jfieldID detections_field = env->GetFieldID(result_class, "detections", "[Lcom/rocketleaguesideswipeaccess/types/BallDetection;");
        env->SetObjectField(result, detections_field, detection_array);
        env->DeleteLocalRef(detection_array);
    }
    
    // Set trajectory prediction
    if (!prediction.predicted_path.empty()) {
        jclass trajectory_class = env->FindClass("com/rocketleaguesideswipeaccess/types/TrajectoryPrediction");
        jmethodID trajectory_constructor = env->GetMethodID(trajectory_class, "<init>", "()V");
        
        jobject trajectory_obj = env->NewObject(trajectory_class, trajectory_constructor);
        
        // Set predicted path
        jclass point_class = env->FindClass("android/graphics/PointF");
        jmethodID point_constructor = env->GetMethodID(point_class, "<init>", "(FF)V");
        
        jobjectArray path_array = env->NewObjectArray(prediction.predicted_path.size(), point_class, nullptr);
        
        for (size_t i = 0; i < prediction.predicted_path.size(); ++i) {
            const auto& point = prediction.predicted_path[i];
            jobject point_obj = env->NewObject(point_class, point_constructor, point.x, point.y);
            env->SetObjectArrayElement(path_array, i, point_obj);
            env->DeleteLocalRef(point_obj);
        }
        
        jfieldID path_field = env->GetFieldID(trajectory_class, "predictedPath", "[Landroid/graphics/PointF;");
        env->SetObjectField(trajectory_obj, path_field, path_array);
        env->DeleteLocalRef(path_array);
        
        // Set bounce points
        if (!prediction.bounce_points.empty()) {
            jobjectArray bounce_array = env->NewObjectArray(prediction.bounce_points.size(), point_class, nullptr);
            
            for (size_t i = 0; i < prediction.bounce_points.size(); ++i) {
                const auto& point = prediction.bounce_points[i];
                jobject point_obj = env->NewObject(point_class, point_constructor, point.x, point.y);
                env->SetObjectArrayElement(bounce_array, i, point_obj);
                env->DeleteLocalRef(point_obj);
            }
            
            jfieldID bounce_field = env->GetFieldID(trajectory_class, "bouncePoints", "[Landroid/graphics/PointF;");
            env->SetObjectField(trajectory_obj, bounce_field, bounce_array);
            env->DeleteLocalRef(bounce_array);
        }
        
        // Set other trajectory properties
        jfieldID confidence_field = env->GetFieldID(trajectory_class, "confidence", "F");
        env->SetFloatField(trajectory_obj, confidence_field, prediction.confidence);
        
        jfieldID timestamp_field = env->GetFieldID(trajectory_class, "timestamp", "J");
        env->SetLongField(trajectory_obj, timestamp_field, prediction.timestamp);
        
        jfieldID horizon_field = env->GetFieldID(trajectory_class, "timeHorizonMs", "F");
        env->SetFloatField(trajectory_obj, horizon_field, prediction.time_horizon_ms);
        
        jfieldID trajectory_field = env->GetFieldID(result_class, "trajectory", "Lcom/rocketleaguesideswipeaccess/types/TrajectoryPrediction;");
        env->SetObjectField(result, trajectory_field, trajectory_obj);
        env->DeleteLocalRef(trajectory_obj);
    }
    
    // Set performance metrics
    PerformanceMetrics metrics = engine->getPerformanceMetrics();
    
    jclass metrics_class = env->FindClass("com/rocketleaguesideswipeaccess/types/PerformanceMetrics");
    jmethodID metrics_constructor = env->GetMethodID(metrics_class, "<init>", "(FFFFFJF)V");
    
    jobject metrics_obj = env->NewObject(metrics_class, metrics_constructor,
                                        metrics.detection_inference_time_ms,
                                        metrics.trajectory_inference_time_ms,
                                        metrics.preprocessing_time_ms,
                                        metrics.postprocessing_time_ms,
                                        metrics.total_pipeline_time_ms,
                                        static_cast<jlong>(metrics.memory_usage_bytes),
                                        metrics.cpu_usage_percent);
    
    jfieldID metrics_field = env->GetFieldID(result_class, "metrics", "Lcom/rocketleaguesideswipeaccess/types/PerformanceMetrics;");
    env->SetObjectField(result, metrics_field, metrics_obj);
    env->DeleteLocalRef(metrics_obj);
    
    return result;
}

JNIEXPORT jobject JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeGetPerformanceMetrics(
    JNIEnv* env, jobject /* this */, jlong engine_ptr) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return nullptr;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    PerformanceMetrics metrics = engine->getPerformanceMetrics();
    
    jclass metrics_class = env->FindClass("com/rocketleaguesideswipeaccess/types/PerformanceMetrics");
    jmethodID constructor = env->GetMethodID(metrics_class, "<init>", "(FFFFFJF)V");
    
    return env->NewObject(metrics_class, constructor,
                         metrics.detection_inference_time_ms,
                         metrics.trajectory_inference_time_ms,
                         metrics.preprocessing_time_ms,
                         metrics.postprocessing_time_ms,
                         metrics.total_pipeline_time_ms,
                         static_cast<jlong>(metrics.memory_usage_bytes),
                         metrics.cpu_usage_percent);
}

JNIEXPORT jstring JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeGetModelInfo(
    JNIEnv* env, jobject /* this */, jlong engine_ptr) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return nullptr;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    std::string info = engine->getModelInfo();
    
    return env->NewStringUTF(info.c_str());
}

JNIEXPORT void JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeSetDetectionThreshold(
    JNIEnv* env, jobject /* this */, jlong engine_ptr, jfloat threshold) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    engine->setDetectionThreshold(threshold);
}

JNIEXPORT void JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeSetNumThreads(
    JNIEnv* env, jobject /* this */, jlong engine_ptr, jint num_threads) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    engine->setNumThreads(num_threads);
}

JNIEXPORT void JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeSetGpuAcceleration(
    JNIEnv* env, jobject /* this */, jlong engine_ptr, jboolean enable) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    engine->setGpuAcceleration(enable);
}

JNIEXPORT void JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeResetMetrics(
    JNIEnv* env, jobject /* this */, jlong engine_ptr) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    engine->resetMetrics();
}

JNIEXPORT jboolean JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeIsInitialized(
    JNIEnv* env, jobject /* this */, jlong engine_ptr) {
    
    if (engine_ptr == 0) {
        return JNI_FALSE;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    return engine->isInitialized() ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeDestroyEngine(
    JNIEnv* env, jobject /* this */, jlong engine_ptr) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return;
    }
    
    LOGI("Destroying native inference engine");
    
    // Reset global reference
    g_inference_engine.reset();
}

// Utility functions for testing and debugging
JNIEXPORT jstring JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeGetVersion(
    JNIEnv* env, jobject /* this */) {
    
    return env->NewStringUTF("RLSideswipeAccess Native Engine v1.0.0");
}

JNIEXPORT jboolean JNICALL
Java_com_rocketleaguesideswipeaccess_services_AIProcessingService_nativeTestInference(
    JNIEnv* env, jobject /* this */, jlong engine_ptr) {
    
    if (engine_ptr == 0) {
        LOGE("Invalid engine pointer");
        return JNI_FALSE;
    }
    
    auto* engine = reinterpret_cast<InferenceEngine*>(engine_ptr);
    
    if (!engine->isInitialized()) {
        LOGE("Engine not initialized");
        return JNI_FALSE;
    }
    
    // Create test image
    cv::Mat test_image = cv::Mat::zeros(416, 416, CV_8UC3);
    
    // Add a simple test pattern
    cv::circle(test_image, cv::Point(208, 208), 20, cv::Scalar(0, 165, 255), -1);
    
    // Test detection
    std::vector<BallDetection> detections;
    bool success = engine->detectBall(test_image, detections);
    
    if (success) {
        LOGI("Test inference successful, found %zu detections", detections.size());
        return JNI_TRUE;
    } else {
        LOGE("Test inference failed");
        return JNI_FALSE;
    }
}

} // extern "C"