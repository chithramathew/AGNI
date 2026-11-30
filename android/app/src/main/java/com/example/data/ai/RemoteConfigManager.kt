package com.example.data.ai

import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.remoteconfig.remoteConfig
import com.google.firebase.remoteconfig.remoteConfigSettings
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

private const val TAG = "RemoteConfigManager"

data class AgniRemoteFlags(
    val aiEnabled: Boolean = true,
    val hybridMode: String = "PREFER_ON_DEVICE",
    val onDeviceTier: String = "PREVIEW_FAST",
    val cloudModel: String = "gemini-4-hydrogen"
)

/**
 * Offline-safe Firebase Remote Config wrapper for AGNI AI routing.
 * Falls back to local defaults whenever the network or Firebase is unavailable.
 */
object RemoteConfigManager {
    private val _flags = MutableStateFlow(AgniRemoteFlags())
    val flags: StateFlow<AgniRemoteFlags> = _flags.asStateFlow()

    fun init() {
        try {
            val rc = Firebase.remoteConfig
            val settings = remoteConfigSettings {
                minimumFetchIntervalInSeconds = 3600L
            }
            rc.setConfigSettingsAsync(settings)
            rc.setDefaultsAsync(
                mapOf(
                    "ai_enabled" to true,
                    "ai_hybrid_mode" to "PREFER_ON_DEVICE",
                    "ai_on_device_tier" to "PREVIEW_FAST",
                    "ai_cloud_model" to "gemini-4-hydrogen"
                )
            )
            refreshFromCache()
            rc.fetchAndActivate().addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    refreshFromCache()
                    Log.d(TAG, "Remote Config fetched and activated: ${_flags.value}")
                } else {
                    Log.w(TAG, "Remote Config fetch failed; retaining local defaults.", task.exception)
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "Remote Config unavailable; using local defaults.", e)
        }
    }

    private fun refreshFromCache() {
        val rc = Firebase.remoteConfig
        _flags.value = AgniRemoteFlags(
            aiEnabled = rc.getBoolean("ai_enabled"),
            hybridMode = rc.getString("ai_hybrid_mode").ifBlank { "PREFER_ON_DEVICE" },
            onDeviceTier = rc.getString("ai_on_device_tier").ifBlank { "PREVIEW_FAST" },
            cloudModel = rc.getString("ai_cloud_model").ifBlank { "gemini-4-hydrogen" }
        )
    }
}
