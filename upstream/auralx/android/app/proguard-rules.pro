# AuralX — keep the WebView bridge and the media session glue.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.muzii.auralx.** { *; }
-dontwarn org.json.**
