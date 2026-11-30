package com.example.ui.theme

import android.app.Activity
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

private val AgniDarkColorScheme = darkColorScheme(
    primary = AgniBrand,
    onPrimary = AgniBrandInk,
    primaryContainer = AgniCard2,
    onPrimaryContainer = AgniBrand2,
    secondary = AgniBrand2,
    onSecondary = AgniBrandInk,
    secondaryContainer = AgniLine,
    onSecondaryContainer = AgniText,
    tertiary = AgniGreen,
    onTertiary = AgniBrandInk,
    background = AgniBg,
    onBackground = AgniText,
    surface = AgniCard,
    onSurface = AgniText,
    surfaceVariant = AgniCard2,
    onSurfaceVariant = AgniMuted,
    outline = AgniLine,
    outlineVariant = AgniLine2,
    error = AgniRed,
    onError = AgniBrandInk
)

val AgniShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(20.dp)
)

@Composable
fun AgniEduTheme(
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window ?: return@SideEffect
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false
            WindowCompat.getInsetsController(window, view).isAppearanceLightNavigationBars = false
        }
    }

    MaterialTheme(
        colorScheme = AgniDarkColorScheme,
        typography = AgniTypography,
        shapes = AgniShapes,
        content = content
    )
}
