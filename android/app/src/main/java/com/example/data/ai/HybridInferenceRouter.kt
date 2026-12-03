package com.example.data.ai

import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.OnDeviceModelOption
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.withTimeout

private const val TAG = "HybridInferenceRouter"
private const val HYBRID_TIMEOUT_MS = 30_000L

data class HybridAssistResult(
    val text: String,
    val inferenceSource: String,
    val requestedMode: String,
    val cloudModel: String
)

/**
 * Single-turn Hybrid AI Inference router for AGNI EDU using Firebase AI Logic.
 *
 * Per Firebase Android Hybrid SDK guidelines, on-device Gemini Nano 4 runs
 * single-turn tasks (lesson summaries, quick explanations, practice questions)
 * via PREFER_ON_DEVICE with automatic cloud fallback, while multi-turn chat
 * remains on the cloud model in StudyPartnerService.
 */
@OptIn(PublicPreviewAPI::class)
object HybridInferenceRouter {

    private fun resolveMode(modeKey: String): InferenceMode = when (modeKey.uppercase()) {
        "ONLY_ON_DEVICE" -> InferenceMode.ONLY_ON_DEVICE
        "PREFER_IN_CLOUD" -> InferenceMode.PREFER_IN_CLOUD
        "ONLY_IN_CLOUD" -> InferenceMode.ONLY_IN_CLOUD
        else -> InferenceMode.PREFER_ON_DEVICE
    }

    private fun resolveTier(tierKey: String): OnDeviceModelOption = when (tierKey.uppercase()) {
        "PREVIEW" -> OnDeviceModelOption.PREVIEW
        "STABLE" -> OnDeviceModelOption.STABLE
        else -> OnDeviceModelOption.PREVIEW_FAST
    }

    suspend fun generateSingleTurn(
        prompt: String,
        systemPrompt: String = "You are AGNI Hybrid Tutor. Be concise, accurate, and encouraging."
    ): HybridAssistResult {
        val flags = RemoteConfigManager.flags.value
        if (!flags.aiEnabled) {
            throw IllegalStateException("AI features are currently disabled by Remote Config.")
        }

        val mode = resolveMode(flags.hybridMode)
        val tier = resolveTier(flags.onDeviceTier)

        val model = Firebase.ai(backend = GenerativeBackend.googleAI(), useLimitedUseAppCheckTokens = true).generativeModel(
            modelName = flags.cloudModel,
            generationConfig = generationConfig {
                temperature = 0.4f
                maxOutputTokens = 256
            },
            systemInstruction = content { text(systemPrompt) },
            onDeviceConfig = OnDeviceConfig(
                mode = mode,
                modelOption = tier
            )
        )

        return withTimeout(HYBRID_TIMEOUT_MS) {
            val response = model.generateContent(prompt)
            val text = response.text.orEmpty().trim()
            if (text.isBlank()) {
                throw IllegalStateException("Hybrid model returned an empty response.")
            }
            val sourceName = when (response.inferenceSource) {
                InferenceSource.ON_DEVICE -> "ON_DEVICE"
                InferenceSource.IN_CLOUD -> "IN_CLOUD"
                else -> "UNKNOWN"
            }
            Log.d(TAG, "Hybrid single-turn served by $sourceName (mode=${flags.hybridMode})")
            HybridAssistResult(
                text = text,
                inferenceSource = sourceName,
                requestedMode = flags.hybridMode,
                cloudModel = flags.cloudModel
            )
        }
    }
}
