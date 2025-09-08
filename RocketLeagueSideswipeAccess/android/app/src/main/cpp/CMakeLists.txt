# CMakeLists.txt for Rocket League Sideswipe Access Native Code
cmake_minimum_required(VERSION 3.18.1)

project(RocketLeagueSideswipeAccess)

# Set C++ standard
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Set build type specific flags
if(CMAKE_BUILD_TYPE STREQUAL "Debug")
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -g -DDEBUG -O0")
    set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -g -DDEBUG -O0")
else()
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -O3 -DNDEBUG -ffast-math -ftree-vectorize")
    set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -O3 -DNDEBUG -ffast-math -ftree-vectorize")
endif()

# Add common flags
set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -Wall -Wextra -Wno-unused-parameter -frtti -fexceptions")
set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -Wall -Wextra -Wno-unused-parameter")

# Architecture specific flags
if(ANDROID_ABI STREQUAL "arm64-v8a")
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -march=armv8-a")
    set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -march=armv8-a")
elseif(ANDROID_ABI STREQUAL "armeabi-v7a")
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -march=armv7-a -mfpu=neon")
    set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -march=armv7-a -mfpu=neon")
endif()

# Define paths
set(NATIVE_ROOT ${CMAKE_CURRENT_SOURCE_DIR}/../../../../../native)
set(TENSORFLOW_LITE_DIR ${NATIVE_ROOT}/tensorflow-lite)
set(OPENCV_DIR ${NATIVE_ROOT}/opencv)

# Include directories
include_directories(
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${NATIVE_ROOT}/cpp
    ${TENSORFLOW_LITE_DIR}/include
    ${OPENCV_DIR}/include
)

# Find required libraries
find_library(log-lib log)
find_library(android-lib android)
find_library(jnigraphics-lib jnigraphics)

# TensorFlow Lite libraries
set(TENSORFLOW_LITE_LIB_DIR ${TENSORFLOW_LITE_DIR}/lib/${ANDROID_ABI})
find_library(tensorflowlite-lib
    NAMES tensorflowlite
    PATHS ${TENSORFLOW_LITE_LIB_DIR}
    NO_DEFAULT_PATH
)

find_library(tensorflowlite-gpu-lib
    NAMES tensorflowlite_gpu_delegate
    PATHS ${TENSORFLOW_LITE_LIB_DIR}
    NO_DEFAULT_PATH
)

find_library(tensorflowlite-nnapi-lib
    NAMES tensorflowlite_nnapi_delegate
    PATHS ${TENSORFLOW_LITE_LIB_DIR}
    NO_DEFAULT_PATH
)

# OpenCV libraries
set(OPENCV_LIB_DIR ${OPENCV_DIR}/lib/${ANDROID_ABI})
find_library(opencv-core-lib
    NAMES opencv_core
    PATHS ${OPENCV_LIB_DIR}
    NO_DEFAULT_PATH
)

find_library(opencv-imgproc-lib
    NAMES opencv_imgproc
    PATHS ${OPENCV_LIB_DIR}
    NO_DEFAULT_PATH
)

find_library(opencv-imgcodecs-lib
    NAMES opencv_imgcodecs
    PATHS ${OPENCV_LIB_DIR}
    NO_DEFAULT_PATH
)

# Source files
set(NATIVE_SOURCES
    ${NATIVE_ROOT}/cpp/inference_engine.cpp
    ${NATIVE_ROOT}/cpp/ball_detector.cpp
    ${NATIVE_ROOT}/cpp/trajectory_predictor.cpp
    ${NATIVE_ROOT}/cpp/image_processor.cpp
    ${NATIVE_ROOT}/jni/inference_jni.cpp
    ${CMAKE_CURRENT_SOURCE_DIR}/native_bridge.cpp
)

# Create the main native library
add_library(rocketleague-sideswipe-access SHARED ${NATIVE_SOURCES})

# Link libraries
target_link_libraries(rocketleague-sideswipe-access
    ${log-lib}
    ${android-lib}
    ${jnigraphics-lib}
    ${tensorflowlite-lib}
    ${tensorflowlite-gpu-lib}
    ${tensorflowlite-nnapi-lib}
    ${opencv-core-lib}
    ${opencv-imgproc-lib}
    ${opencv-imgcodecs-lib}
)

# Compiler definitions
target_compile_definitions(rocketleague-sideswipe-access PRIVATE
    ANDROID
    __ANDROID_API__=${ANDROID_PLATFORM_LEVEL}
    TFLITE_GPU_BINARY_RELEASE
    TFLITE_NNAPI_ENABLED
)

# Set library properties
set_target_properties(rocketleague-sideswipe-access PROPERTIES
    ANDROID_ARM_MODE arm
    ANDROID_STL c++_shared
)

# Print configuration information
message(STATUS "=== Rocket League Sideswipe Access Native Build Configuration ===")
message(STATUS "Android ABI: ${ANDROID_ABI}")
message(STATUS "Android API Level: ${ANDROID_PLATFORM_LEVEL}")
message(STATUS "Build Type: ${CMAKE_BUILD_TYPE}")
message(STATUS "C++ Standard: ${CMAKE_CXX_STANDARD}")
message(STATUS "TensorFlow Lite Dir: ${TENSORFLOW_LITE_DIR}")
message(STATUS "OpenCV Dir: ${OPENCV_DIR}")
message(STATUS "Native Sources: ${NATIVE_SOURCES}")

# Verify libraries exist
if(NOT tensorflowlite-lib)
    message(WARNING "TensorFlow Lite library not found at ${TENSORFLOW_LITE_LIB_DIR}")
endif()

if(NOT opencv-core-lib)
    message(WARNING "OpenCV core library not found at ${OPENCV_LIB_DIR}")
endif()

message(STATUS "=== End Configuration ===")

# Create a stub native bridge if it doesn't exist
if(NOT EXISTS ${CMAKE_CURRENT_SOURCE_DIR}/native_bridge.cpp)
    file(WRITE ${CMAKE_CURRENT_SOURCE_DIR}/native_bridge.cpp
"// Native bridge for Android JNI
#include <jni.h>
#include <android/log.h>

#define LOG_TAG \"NativeBridge\"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)

extern \"C\" JNIEXPORT jstring JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_getVersion(JNIEnv *env, jobject /* this */) {
    LOGI(\"Native bridge version called\");
    return env->NewStringUTF(\"1.0.0-production\");
}

extern \"C\" JNIEXPORT jboolean JNICALL
Java_com_rocketleaguesideswipeaccess_NativeBridge_isReady(JNIEnv *env, jobject /* this */) {
    LOGI(\"Native bridge ready check\");
    return JNI_TRUE;
}
")
endif()