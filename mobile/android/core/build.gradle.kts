// Pure JVM module: every AGNI algorithm lives here so it can be unit-tested on
// the JVM (fast, no emulator) and reused by the Android app.
plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
}

kotlin {
    jvmToolchain(17)
    explicitApi()
}

dependencies {
    implementation(libs.kotlinx.serialization.json)
    testImplementation(libs.kotlin.test.junit5)
    testImplementation(libs.kotlinx.serialization.json)
}

tasks.test {
    useJUnitPlatform()
    // Golden vectors are the single source of truth shared with iOS and web.
    systemProperty("agni.vectors", rootProject.file("../contracts/vectors").absolutePath)
    testLogging { events("passed", "failed", "skipped") }
}
