# AGNI release rules. The app ships no reflection-heavy stack except Firebase and
# Room, both of which publish their own consumer rules.
-keepattributes Signature, *Annotation*, InnerClasses, EnclosingMethod
-keep class dev.agni.core.** { *; }
-keepclassmembers class dev.agni.app.data.local.** { *; }
# Never log or retain PII in release builds.
-assumenosideeffects class android.util.Log {
    public static *** d(...);
    public static *** v(...);
    public static *** i(...);
}
