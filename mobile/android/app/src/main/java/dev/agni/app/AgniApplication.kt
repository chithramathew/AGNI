package dev.agni.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import dev.agni.app.ai.HybridAiEngine
import dev.agni.app.data.local.AgniDatabase
import dev.agni.app.data.remote.FirebaseServices
import dev.agni.app.data.repo.AgniRepository
import dev.agni.app.data.seed.CurriculumSource
import dev.agni.app.work.SyncWorker
import java.util.UUID
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Manual dependency graph — one file, no annotation processor, no hidden magic.
 *
 * Startup order matters: Firebase → App Check → Remote Config → sync. Nothing
 * optional (analytics, crash reporting, messaging) is initialised here.
 */
class AgniApplication : Application() {

    lateinit var database: AgniDatabase
        private set
    lateinit var curriculum: CurriculumSource
        private set
    lateinit var repository: AgniRepository
        private set
    lateinit var firebase: FirebaseServices
        private set
    lateinit var aiEngine: HybridAiEngine
        private set

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var flags = dev.agni.app.data.remote.Flags()

    override fun onCreate() {
        super.onCreate()
        instance = this

        firebase = FirebaseServices(this)
        firebase.initAppCheck()

        database = AgniDatabase.build(this)
        curriculum = CurriculumSource(this)

        val deviceId = database.openHelper.readableDatabase.let { _ ->
            // Stable per-install identifier, kept in the local meta table only.
            UUID.nameUUIDFromBytes((applicationInfo.packageName + installMarker()).toByteArray()).toString()
        }

        repository = AgniRepository(database, curriculum, deviceId, appVersion = BuildConfig.VERSION_NAME)
        aiEngine = HybridAiEngine(
            repository = repository,
            firebase = firebase,
            flagsProvider = { flags },
            onlineProvider = { isOnline() },
        )

        SyncWorker.schedule(this)
        createNotificationChannel()

        appScope.launch {
            flags = firebase.refreshFlags()
            aiEngine.setBudget(flags.cloudDailyBudget)
        }
    }

    private fun installMarker(): String =
        getSharedPreferences("agni_install", MODE_PRIVATE).let { prefs ->
            prefs.getString("install_id", null) ?: UUID.randomUUID().toString().also {
                prefs.edit().putString("install_id", it).apply()
            }
        }

    fun isOnline(): Boolean {
        val manager = getSystemService(android.net.ConnectivityManager::class.java)
        val network = manager.activeNetwork ?: return false
        val capabilities = manager.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val channel = NotificationChannel(
            CHANNEL_REMINDERS,
            getString(R.string.app_name) + " reminders",
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply { description = "Study reminders you opted into" }
        getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
    }

    companion object {
        const val CHANNEL_REMINDERS = "agni_reminders"

        lateinit var instance: AgniApplication
            private set
    }
}
