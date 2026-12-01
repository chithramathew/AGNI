package dev.agni.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

// AGNI palette: ember on charcoal. Same tokens as the iOS theme so the two apps
// look like one product.
val Ember = Color(0xFFFF6A1F)
val EmberSoft = Color(0xFFFFC24B)
val Charcoal = Color(0xFF120B06)
val CharcoalRaised = Color(0xFF1D1410)
val Sand = Color(0xFFF6EFE7)
val Sage = Color(0xFF3FB27F)
val Alert = Color(0xFFE5484D)

private val DarkColors = darkColorScheme(
    primary = Ember,
    onPrimary = Color(0xFF1A0F08),
    secondary = EmberSoft,
    background = Charcoal,
    onBackground = Sand,
    surface = CharcoalRaised,
    onSurface = Sand,
    surfaceVariant = Color(0xFF2A1E18),
    onSurfaceVariant = Color(0xFFD8C9BC),
    tertiary = Sage,
    error = Alert,
)

private val LightColors = lightColorScheme(
    primary = Color(0xFFB84A12),
    secondary = Color(0xFF9A6A00),
    background = Sand,
    onBackground = Color(0xFF1A120C),
    surface = Color(0xFFFFFBF7),
    onSurface = Color(0xFF1A120C),
    tertiary = Color(0xFF1E7A55),
    error = Color(0xFFB3261E),
)

private val AgniTypography = Typography(
    displaySmall = TextStyle(fontSize = 30.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.5).sp),
    headlineMedium = TextStyle(fontSize = 24.sp, fontWeight = FontWeight.SemiBold),
    titleLarge = TextStyle(fontSize = 19.sp, fontWeight = FontWeight.SemiBold),
    titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Medium),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 20.sp),
    labelLarge = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.2.sp),
    labelSmall = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.6.sp),
)

@Composable
fun AgniTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = AgniTypography,
        content = content,
    )
}
