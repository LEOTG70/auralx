package com.muzii.auralx

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val Ink = Color(0xFF0B0C11)
private val Mint = Color(0xFF5EE7C4)
private val Muted = Color(0xFF9AA0B5)

class MainActivity : ComponentActivity() {

    private var webView: WebView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        ContextCompat.startForegroundService(
            this,
            Intent(this, PlaybackService::class.java)
        )

        AuralXBridge.command = { name -> runOnUiThread { sendCommand(name) } }

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Mint,
                    background = Ink,
                    surface = Color(0xFF12141C),
                    onPrimary = Ink,
                    onBackground = Color(0xFFF4F3F8),
                    onSurface = Color(0xFFF4F3F8)
                )
            ) {
                AuralXScreen(
                    onWebView = { webView = it },
                    onRetry = { webView?.reload() },
                    onBack = {
                        val view = webView
                        if (view?.canGoBack() == true) view.goBack() else finish()
                    }
                )
            }
        }

        // the lock screen reads what the player is doing once a second
        lifecycleScope.launch {
            while (true) {
                delay(1000)
                pollPlayerState()
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        webView?.reload()
    }

    override fun onDestroy() {
        AuralXBridge.command = null
        webView?.destroy()
        webView = null
        super.onDestroy()
    }

    /** Lock-screen / headset transport controls → the web player's own handlers. */
    private fun sendCommand(name: String) {
        val script = when (name) {
            "play", "pause", "toggle" -> "window.auralx && window.auralx.command('toggle')"
            "next" -> "window.auralx && window.auralx.command('next')"
            "prev" -> "window.auralx && window.auralx.command('prev')"
            else -> "window.auralx && window.auralx.command('$name')"
        }
        webView?.evaluateJavascript(script, null)
    }

    private fun pollPlayerState() {
        webView?.evaluateJavascript(
            "window.auralx ? JSON.stringify(window.auralx.getState()) : ''"
        ) { raw ->
            if (raw.isNullOrBlank() || raw == "null") return@evaluateJavascript
            runCatching {
                val json = org.json.JSONObject(raw.trim('"').replace("\\\"", "\""))
                AuralXBridge.state = AuralXBridge.PlayerState(
                    title = json.optString("title"),
                    artist = json.optString("artist"),
                    playing = json.optBoolean("playing")
                )
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun AuralXScreen(
    onWebView: (WebView) -> Unit,
    onRetry: () -> Unit,
    onBack: () -> Unit
) {
    var failed by remember { mutableStateOf(false) }
    var canGoBack by remember { mutableStateOf(false) }

    BackHandler(enabled = canGoBack) { onBack() }

    Scaffold(containerColor = Ink) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(Ink)
        ) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { context ->
                    WebView(context).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                        settings.apply {
                            javaScriptEnabled = true
                            domStorageEnabled = true
                            databaseEnabled = true
                            mediaPlaybackRequiresUserGesture = false // background play
                            cacheMode = WebSettings.LOAD_DEFAULT
                            loadWithOverviewMode = true
                            useWideViewPort = true
                            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                            userAgentString = "$userAgentString AuralX/1.4.0 (Android)"
                        }

                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(
                                view: WebView?,
                                request: WebResourceRequest?
                            ): Boolean {
                                val host = request?.url?.host.orEmpty()
                                return !(host.endsWith("auralx.app") || host.endsWith("mn-bots.workers.dev") || host == "localhost")
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                super.onPageFinished(view, url)
                                failed = false
                                canGoBack = view?.canGoBack() == true
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: android.webkit.WebResourceError?
                            ) {
                                if (request?.isForMainFrame == true) failed = true
                            }
                        }
                        webChromeClient = WebChromeClient()

                        loadUrl(BuildConfig.AURALX_URL)
                        onWebView(this)
                    }
                },
                update = { view -> canGoBack = view.canGoBack() }
            )

            if (failed) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Ink)
                        .padding(32.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "AuralX is offline",
                        color = Color(0xFFF4F3F8),
                        style = MaterialTheme.typography.headlineSmall,
                        textAlign = TextAlign.Center
                    )
                    Text(
                        text = "Your queue, likes and downloaded tracks are still on this device. " +
                            "Playback resumes the moment the connection does.",
                        color = Muted,
                        style = MaterialTheme.typography.bodyMedium,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 12.dp)
                    )
                    Button(
                        onClick = {
                            failed = false
                            onRetry()
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Mint, contentColor = Ink),
                        modifier = Modifier.padding(top = 24.dp)
                    ) {
                        Text("Try again")
                    }
                }
            }
        }
    }
}
