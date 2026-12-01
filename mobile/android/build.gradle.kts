// Root build: only the plugins every module needs. Android and Compose plugins
// are declared by :app itself, so the pure-Kotlin gate
// (`gradlew -Pagni.coreOnly=true :core:test`) resolves without the Android SDK.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.ksp) apply false
    alias(libs.plugins.compose.compiler) apply false
}
