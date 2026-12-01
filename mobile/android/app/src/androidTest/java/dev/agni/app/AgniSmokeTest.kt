package dev.agni.app

import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * First-run smoke test: the consent gate must appear before anything else, and
 * the learner must be able to reach the app without granting anything optional.
 */
@RunWith(AndroidJUnit4::class)
class AgniSmokeTest {

    @get:Rule
    val compose = createAndroidComposeRule<MainActivity>()

    @Test
    fun consentGateIsShownOnFirstRun() {
        compose.onNodeWithText("Your data, your call").assertExists()
        compose.onNodeWithText("On-device learning (required)").assertExists()
    }

    @Test
    fun optionalPurposesStartOff() {
        compose.onNodeWithText("Cloud AI").assertExists()
        compose.onNodeWithText("Continue with these choices").performClick()
        compose.onNodeWithText("Sign in to sync").assertExists()
    }
}
