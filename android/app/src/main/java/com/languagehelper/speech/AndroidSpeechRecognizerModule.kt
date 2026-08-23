package com.languagehelper.speech

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * React Native native module wrapping Android's built-in SpeechRecognizer.
 *
 * CRITICAL: All SpeechRecognizer operations must execute on the Android main/UI thread.
 * SpeechRecognizer throws RuntimeException if called off the main thread.
 *
 * Locale fallback:
 *   en -> en-IN -> en-US -> en-GB
 *   hi -> hi-IN -> hi
 */
class AndroidSpeechRecognizerModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext),
    RecognitionListener {

    private val tag = "AndroidSpeechRecognizer"
    private var recognizer: SpeechRecognizer? = null
    private var isListening = false
    private var isDestroyed = false

    // Current locale being used for recognition
    private var currentLocale: String = "en-IN"
    // Base language requested by JS (e.g. "en", "hi")
    private var baseLanguage: String = "en"
    // Locales already attempted in the current mic session
    private val attemptedLocales = mutableListOf<String>()
    // Whether we are in a locale-fallback retry (suppress onError to JS)
    private var isRetryingLocale = false

    // Main-thread handler
    private val mainHandler = Handler(Looper.getMainLooper())

    // Locale fallback chains for Indian languages & English
    companion object {
        private val FALLBACK_CHAINS = mapOf(
            "en" to listOf("en-IN", "en-US", "en-GB"),
            "hi" to listOf("hi-IN", "hi"),
            "te" to listOf("te-IN", "te"),
            "ta" to listOf("ta-IN", "ta"),
            "kn" to listOf("kn-IN", "kn"),
            "ml" to listOf("ml-IN", "ml"),
            "mr" to listOf("mr-IN", "mr"),
            "gu" to listOf("gu-IN", "gu"),
            "bn" to listOf("bn-IN", "bn")
        )
    }

    override fun getName(): String = "AndroidSpeechRecognizerModule"

    // ─── Language/Locale Helpers ──────────────────────────

    private fun getFallbackLocales(language: String): List<String> {
        return FALLBACK_CHAINS[language.lowercase()] ?: listOf("en-US")
    }

    private fun getInitialLocale(language: String): String {
        val fallbacks = getFallbackLocales(language)
        return fallbacks.firstOrNull() ?: "en-US"
    }

    // ─── Main-Thread Dispatch ─────────────────────────────

    private fun runOnMainThread(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            block()
        } else {
            mainHandler.post(block)
        }
    }

    // ─── RecognitionListener ──────────────────────────────

    override fun onReadyForSpeech(params: Bundle?) {
        Log.d(tag, "[Native] onReadyForSpeech")
        emitEvent("onReady", null)
    }

    override fun onBeginningOfSpeech() {
        Log.d(tag, "[Native] onBeginningOfSpeech")
        emitEvent("onBeginningOfSpeech", null)
    }

    override fun onRmsChanged(rmsdB: Float) {
        // Log RMS every ~200ms as a heartbeat
        if (rmsdB.toInt() % 10 == 0) {
            Log.d(tag, "[Native] onRmsChanged rmsdB=$rmsdB")
        }
    }

    override fun onBufferReceived(buffer: ByteArray?) { }

    override fun onEndOfSpeech() {
        Log.d(tag, "[Native] onEndOfSpeech")
        emitEvent("onEndOfSpeech", null)
    }

    override fun onError(error: Int) {
        val errorStr = mapErrorCode(error)
        val errorMsg = getErrorMessage(error)
        Log.e(tag, "onError: $errorStr — $errorMsg")

        // Handle ERROR_LANGUAGE_UNAVAILABLE (13) with locale fallback
        if (error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE && !isRetryingLocale) {
            val remaining = getRemainingLocales()
            if (remaining.isNotEmpty()) {
                isRetryingLocale = true
                val nextLocale = remaining.first()
                Log.d(tag, "ERROR_LANGUAGE_UNAVAILABLE locale=$currentLocale, retrying with $nextLocale")
                attemptedLocales.add(currentLocale)
                currentLocale = nextLocale
                // Restart listening with next locale on main thread
                mainHandler.post {
                    restartListeningWithFallback()
                }
                return
            }
        }

        // If we were retrying and another error occurred, or all retries exhausted
        isListening = false
        isRetryingLocale = false

        // Build a user-facing message for the final error
        val finalMessage = if (error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) {
            "English speech recognition isn't available on this device yet. " +
                "Check that Google speech recognition and the English language are installed."
        } else {
            errorMsg
        }

        emitEvent("onError", mapOf(
            "code" to errorStr,
            "message" to finalMessage,
            "locale" to currentLocale,
        ))
    }

    override fun onResults(results: Bundle?) {
        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
        val resultsCount = matches?.size ?: 0
        val text = if (!matches.isNullOrEmpty()) matches[0] else ""
        Log.i(tag, "[Native] onResults final recognized text: \"$text\" (locale=$currentLocale, count=$resultsCount)")
        
        results?.let {
            try {
                val keys = it.keySet()
                val details = keys.joinToString(", ") { key -> "$key=${it.get(key)}" }
                Log.i(tag, "[Native] onResults bundle details: $details")
            } catch (e: Exception) {
                Log.e(tag, "Failed to log onResults bundle details: ${e.message}")
            }
        }

        isListening = false
        isRetryingLocale = false
        attemptedLocales.clear()
        emitEvent("onFinalResult", mapOf(
            "text" to text,
            "locale" to currentLocale,
        ))
    }

    override fun onLanguageDetection(results: Bundle) {
        try {
            val keys = results.keySet()
            val details = keys.joinToString(", ") { key -> "$key=${results.get(key)}" }
            Log.i(tag, "[Native] onLanguageDetection: $details")
        } catch (e: Exception) {
            Log.e(tag, "onLanguageDetection failed to print details: ${e.message}")
        }
    }

    override fun onPartialResults(partialResults: Bundle?) {
        val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
        val resultsCount = matches?.size ?: 0
        val text = if (!matches.isNullOrEmpty()) matches[0] else ""
        Log.d(tag, "[Native] onPartialResults: results=$resultsCount text=\"$text\"")
        if (text.isNotEmpty()) {
            emitEvent("onPartialResult", mapOf("text" to text))
        }
    }

    override fun onEvent(eventType: Int, params: Bundle?) { }

    // ─── React Native Methods — ALL dispatched to main thread ──

    @ReactMethod
    fun initialize(language: String, promise: Promise) {
        Log.d(tag, "initialize requested lang=$language")

        runOnMainThread {
            try {
                if (isDestroyed) {
                    isDestroyed = false
                }

                val available = SpeechRecognizer.isRecognitionAvailable(reactApplicationContext)
                Log.d(tag, "recognitionAvailable=$available")

                // isOnDeviceRecognitionAvailable added in API 33
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val onDeviceAvailable = SpeechRecognizer.isOnDeviceRecognitionAvailable(reactApplicationContext)
                    Log.d(tag, "onDeviceRecognitionAvailable=$onDeviceAvailable")
                } else {
                    Log.d(tag, "onDeviceRecognitionAvailable=not_checked (API < 33)")
                }

                if (!available) {
                    Log.e(tag, "initialize: recognition unavailable")
                    promise.reject("RECOGNITION_UNAVAILABLE",
                        "Speech recognition is not available on this device. " +
                        "Use a Google APIs emulator image or a physical device.")
                    return@runOnMainThread
                }
                if (!checkMicrophonePermission()) {
                    Log.e(tag, "initialize: permission denied")
                    promise.reject("PERMISSION_DENIED",
                        "Microphone permission not granted")
                    return@runOnMainThread
                }

                baseLanguage = language.lowercase()
                currentLocale = getInitialLocale(language)
                attemptedLocales.clear()
                isRetryingLocale = false

                Log.d(tag, "initialize: baseLang=$baseLanguage initialLocale=$currentLocale")

                destroyRecognizerInternal()
                recognizer = SpeechRecognizer.createSpeechRecognizer(reactApplicationContext)
                recognizer?.setRecognitionListener(this)
                isListening = false

                Log.d(tag, "initialize: recognizer created and listener attached")
                promise.resolve(true)
            } catch (e: Exception) {
                Log.e(tag, "initialize failed: ${e.message}", e)
                promise.reject("INIT_FAILED",
                    "Failed to initialize speech recognizer: ${e.message}", e)
            }
        }
    }

    @ReactMethod
    fun startListening(promise: Promise) {
        Log.d(tag, "startListening requested locale=$currentLocale")

        if (!checkMicrophonePermission()) {
            promise.reject("PERMISSION_DENIED", "Microphone permission not granted")
            return
        }

        runOnMainThread {
            try {
                if (recognizer == null) {
                    promise.reject("NOT_INITIALIZED",
                        "Recognizer not initialized. Call initialize() first.")
                    return@runOnMainThread
                }
                if (isListening) {
                    Log.w(tag, "Already listening, ignoring")
                    promise.resolve(true)
                    return@runOnMainThread
                }

                startListeningInternal()
                Log.d(tag, "startListening: recognizer invoked locale=$currentLocale")
                promise.resolve(true)
            } catch (e: Exception) {
                Log.e(tag, "startListening failed: ${e.message}", e)
                isListening = false
                promise.reject("START_FAILED",
                    "Failed to start listening: ${e.message}", e)
            }
        }
    }

    @ReactMethod
    fun stopListening(promise: Promise) {
        Log.d(tag, "stopListening requested")

        runOnMainThread {
            try {
                if (recognizer != null && isListening) {
                    recognizer?.stopListening()
                    Log.d(tag, "stopListening: recognizer stopped")
                }
                isListening = false
                isRetryingLocale = false
                promise.resolve(null)
            } catch (e: Exception) {
                Log.e(tag, "stopListening failed: ${e.message}", e)
                isListening = false
                isRetryingLocale = false
                promise.resolve(null)
            }
        }
    }

    @ReactMethod
    fun cancelListening() {
        Log.d(tag, "cancelListening requested")
        isListening = false
        isRetryingLocale = false
        attemptedLocales.clear()

        runOnMainThread {
            try {
                if (recognizer != null) {
                    recognizer?.cancel()
                    Log.d(tag, "cancelListening: recognizer cancelled")
                }
                emitEvent("onCancelled", null)
            } catch (e: Exception) {
                Log.e(tag, "cancelListening failed: ${e.message}")
            }
        }
    }

    @ReactMethod
    fun isListening(promise: Promise) {
        promise.resolve(isListening)
    }

    @ReactMethod
    fun destroy() {
        Log.d(tag, "destroy requested")
        isDestroyed = true
        runOnMainThread {
            destroyRecognizerInternal()
        }
    }

    @ReactMethod
    fun isRecognitionAvailable(promise: Promise) {
        promise.resolve(SpeechRecognizer.isRecognitionAvailable(reactApplicationContext))
    }

    // ─── NativeEventEmitter no-ops ───────────────────────

    @ReactMethod
    fun addListener(eventName: String) { }

    @ReactMethod
    fun removeListeners(count: Int) { }

    // ─── Internal ─────────────────────────────────────────

    private fun startListeningInternal() {
        // Start fresh for this attempt
        isListening = true
        isRetryingLocale = false
        attemptedLocales.add(currentLocale)

        val apiLevel = Build.VERSION.SDK_INT
        var languageSwitchEnabled = false

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, currentLocale)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            
            if (apiLevel >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                putExtra("android.speech.extra.ENABLE_LANGUAGE_SWITCH", true)
                languageSwitchEnabled = true
            }
        }

        Log.i(tag, "startListening: SDK=$apiLevel, requestedLocale=$currentLocale, attempt=${attemptedLocales.size}, languageSwitchEnabled=$languageSwitchEnabled")
        recognizer?.startListening(intent)
    }

    private fun restartListeningWithFallback() {
        if (recognizer == null) return

        try {
            // Cancel current session silently
            recognizer?.cancel()
            // Start with next locale
            startListeningInternal()
        } catch (e: Exception) {
            Log.e(tag, "fallback restart failed: ${e.message}")
            // Emit original error to JS since fallback didn't work
            isListening = false
            isRetryingLocale = false
            emitEvent("onError", mapOf(
                "code" to "ERROR_LANGUAGE_UNAVAILABLE",
                "message" to "Speech recognition language is unavailable and fallback failed.",
                "locale" to currentLocale,
            ))
        }
    }

    private fun getRemainingLocales(): List<String> {
        val allLocales = getFallbackLocales(baseLanguage)
        return allLocales.filter { it !in attemptedLocales }
    }

    private fun checkMicrophonePermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun destroyRecognizerInternal() {
        try {
            recognizer?.setRecognitionListener(null)
            recognizer?.cancel()
            recognizer?.destroy()
            recognizer = null
            isListening = false
            isRetryingLocale = false
            attemptedLocales.clear()
            Log.d(tag, "destroyRecognizerInternal: done")
        } catch (e: Exception) {
            Log.e(tag, "Error destroying recognizer: ${e.message}")
            recognizer = null
            isListening = false
        }
    }

    private fun mapErrorCode(error: Int): String = when (error) {
        SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "ERROR_NETWORK_TIMEOUT"
        SpeechRecognizer.ERROR_NETWORK -> "ERROR_NETWORK"
        SpeechRecognizer.ERROR_AUDIO -> "ERROR_AUDIO"
        SpeechRecognizer.ERROR_SERVER -> "ERROR_SERVER"
        SpeechRecognizer.ERROR_CLIENT -> "ERROR_CLIENT"
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "ERROR_SPEECH_TIMEOUT"
        SpeechRecognizer.ERROR_NO_MATCH -> "ERROR_NO_MATCH"
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "ERROR_RECOGNIZER_BUSY"
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "ERROR_INSUFFICIENT_PERMISSIONS"
        SpeechRecognizer.ERROR_TOO_MANY_REQUESTS -> "ERROR_TOO_MANY_REQUESTS"
        SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> "ERROR_SERVER_DISCONNECTED"
        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED -> "ERROR_LANGUAGE_NOT_SUPPORTED"
        SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> "ERROR_LANGUAGE_UNAVAILABLE"
        SpeechRecognizer.ERROR_CANNOT_CHECK_SUPPORT -> "ERROR_CANNOT_CHECK_SUPPORT"
        SpeechRecognizer.ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS -> "ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS"
        else -> "ERROR_UNKNOWN($error)"
    }

    private fun getErrorMessage(error: Int): String = when (error) {
        SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Network timeout"
        SpeechRecognizer.ERROR_NETWORK -> "Network error"
        SpeechRecognizer.ERROR_AUDIO -> "Audio recording error"
        SpeechRecognizer.ERROR_SERVER -> "Server error"
        SpeechRecognizer.ERROR_CLIENT -> "Client side error"
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "Couldn't hear anything. Try speaking again."
        SpeechRecognizer.ERROR_NO_MATCH -> "No speech recognized. Please try again."
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Recognition service is busy"
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission not granted"
        SpeechRecognizer.ERROR_TOO_MANY_REQUESTS -> "Too many recognition requests"
        SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> "Recognition server disconnected"
        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED -> "Language is not supported"
        SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE ->
            "Speech recognition language is currently unavailable."
        SpeechRecognizer.ERROR_CANNOT_CHECK_SUPPORT ->
            "Cannot check language support status"
        SpeechRecognizer.ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS ->
            "Cannot listen to download events"
        else -> "Unknown error ($error)"
    }

    private fun emitEvent(eventName: String, data: Map<String, Any?>?) {
        // Extract text for logging if present
        val textForLog = if (eventName == "onFinalResult" || eventName == "onPartialResult") {
            data?.get("text")?.toString() ?: "(no text)"
        } else {
            null
        }
        if (textForLog != null) {
            Log.d(tag, "[Native] emitting $eventName text=\"$textForLog\"")
        } else {
            Log.d(tag, "[Native] emitting $eventName")
        }
        try {
            val params = Arguments.createMap()
            data?.forEach { (key, value) ->
                when (value) {
                    is String -> params.putString(key, value)
                    is Boolean -> params.putBoolean(key, value)
                    is Double -> params.putDouble(key, value)
                    is Int -> params.putInt(key, value)
                    is Long -> params.putDouble(key, value.toDouble())
                }
            }
            reactApplicationContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        } catch (e: Exception) {
            Log.e(tag, "emitEvent failed: ${e.message}")
        }
    }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        isDestroyed = true
        mainHandler.post {
            destroyRecognizerInternal()
        }
    }
}
