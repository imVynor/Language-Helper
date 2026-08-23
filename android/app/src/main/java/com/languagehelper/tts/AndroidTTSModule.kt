package com.languagehelper.tts

import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.Locale

/**
 * React Native native module wrapping Android's built-in TextToSpeech.
 *
 * Language mapping:
 *   en -> en-IN (Indian English)
 *   hi -> hi-IN (Hindi)
 *
 * Uses UtteranceProgressListener for completion callbacks.
 */
class AndroidTTSModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val tag = "AndroidTTS"
    private var tts: TextToSpeech? = null
    private var isInitialized = false
    private var currentRate: Float = 1.0f
    private var isSpeaking = false
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun getName(): String = "AndroidTTSModule"

    // ─── Language Mapping ─────────────────────────────────
    private fun mapToLocale(language: String): Locale = when (language.lowercase()) {
        "en" -> Locale("en", "IN")
        "hi" -> Locale("hi", "IN")
        "te" -> Locale("te", "IN")
        "ta" -> Locale("ta", "IN")
        "kn" -> Locale("kn", "IN")
        "ml" -> Locale("ml", "IN")
        "mr" -> Locale("mr", "IN")
        "gu" -> Locale("gu", "IN")
        "bn" -> Locale("bn", "IN")
        else -> Locale(language.lowercase(), "IN")
    }

    // ─── Main-Thread Dispatch Helper ───────────────────────

    private fun runOnMainThread(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            block()
        } else {
            mainHandler.post(block)
        }
    }

    // ─── React Native Methods ─────────────────────────────

    @ReactMethod
    fun initialize(promise: Promise) {
        Log.d(tag, "initialize: start")
        runOnMainThread {
            try {
                tts = TextToSpeech(reactApplicationContext) { status ->
                    if (status == TextToSpeech.SUCCESS) {
                        isInitialized = true
                        Log.d(tag, "initialize: success")
                        promise.resolve(true)
                    } else {
                        Log.e(tag, "initialize: failed with status=$status")
                        promise.reject("TTS_INIT_FAILED",
                            "Failed to initialize TextToSpeech (status=$status)")
                    }
                }
            } catch (e: Exception) {
                Log.e(tag, "initialize: error - ${e.message}", e)
                promise.reject("TTS_INIT_ERROR", "Failed to initialize TTS: ${e.message}", e)
            }
        }
    }

    @ReactMethod
    fun speak(text: String, language: String, promise: Promise) {
        if (!isInitialized || tts == null) {
            promise.reject("TTS_NOT_INITIALIZED", "TTS not initialized. Call initialize() first.")
            return
        }

        try {
            val locale = mapToLocale(language)

            // Check if language is available
            val available = tts!!.isLanguageAvailable(locale)
            if (available == TextToSpeech.LANG_NOT_SUPPORTED) {
                Log.w(tag, "Language $language not supported for TTS, falling back to English")
            }

            tts!!.language = locale
            tts!!.setSpeechRate(currentRate)

            val utteranceId = "utt_${System.currentTimeMillis()}"

            // Set up completion listener
            tts!!.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(uttId: String?) {
                    isSpeaking = true
                    Log.d(tag, "speak: started")
                }

                override fun onDone(uttId: String?) {
                    isSpeaking = false
                    Log.d(tag, "speak: completed")
                    promise.resolve(true)
                }

                override fun onError(uttId: String?) {
                    isSpeaking = false
                    Log.e(tag, "speak: error")
                    promise.reject("TTS_SPEAK_FAILED", "TTS speech failed")
                }

                override fun onStop(uttId: String?, interrupted: Boolean) {
                    isSpeaking = false
                    Log.d(tag, "speak: stopped (interrupted=$interrupted)")
                }
            })

            val result = tts!!.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)

            if (result == TextToSpeech.ERROR) {
                promise.reject("TTS_SPEAK_FAILED", "TTS speak returned error")
            }
            // Otherwise the promise resolves in the listener's onDone
        } catch (e: Exception) {
            Log.e(tag, "speak: error - ${e.message}", e)
            isSpeaking = false
            promise.reject("TTS_SPEAK_ERROR", "Failed to speak: ${e.message}", e)
        }
    }

    @ReactMethod
    fun stop() {
        Log.d(tag, "stop")
        isSpeaking = false
        try {
            tts?.stop()
        } catch (e: Exception) {
            Log.e(tag, "stop: error - ${e.message}")
        }
    }

    @ReactMethod
    fun isSpeaking(promise: Promise) {
        promise.resolve(isSpeaking)
    }

    @ReactMethod
    fun setRate(rate: Double) {
        currentRate = rate.toFloat()
        try {
            tts?.setSpeechRate(currentRate)
        } catch (e: Exception) {
            Log.e(tag, "setRate: error - ${e.message}")
        }
    }

    @ReactMethod
    fun destroy() {
        Log.d(tag, "destroy")
        isSpeaking = false
        isInitialized = false
        runOnMainThread {
            try {
                tts?.stop()
                tts?.shutdown()
                tts = null
            } catch (e: Exception) {
                Log.e(tag, "destroy: error - ${e.message}")
            }
        }
    }

    @ReactMethod
    fun isLanguageAvailable(language: String, promise: Promise) {
        try {
            val locale = mapToLocale(language)
            val available = tts?.isLanguageAvailable(locale) ?: TextToSpeech.LANG_NOT_SUPPORTED
            promise.resolve(available == TextToSpeech.LANG_COUNTRY_AVAILABLE ||
                available == TextToSpeech.LANG_AVAILABLE)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        isSpeaking = false
        isInitialized = false
        mainHandler.post {
            try {
                tts?.stop()
                tts?.shutdown()
                tts = null
            } catch (e: Exception) {
                Log.e(tag, "onCatalystInstanceDestroy: error - ${e.message}")
            }
        }
    }
}
