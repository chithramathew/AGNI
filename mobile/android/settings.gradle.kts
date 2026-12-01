pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "agni-android"

include(":core")

// The Android application module needs the Android SDK. Pure-Kotlin CI gates
// (and the algorithm test suite) run without it:
//     ./gradlew -Pagni.coreOnly=true :core:test
if (providers.gradleProperty("agni.coreOnly").orNull != "true") {
    include(":app")
}
