package com.muzii.auralx

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
private val Panel = Color(0xFF12141C)
private val Mint = Color(0xFF5EE7C4)
private val Muted = Color(0xFF9AA0B5)

class MainActivity : ComponentActivity() {

    private var webView: WebView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        ContextCompat.startForegroundService(this, Intent(this, PlaybackService::class.java))
        AuralXBridge.command = { name -> runOnUiThread { sendCommand(name) } }

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Mint,
                    background = Ink,
                    surface = Panel,
                    onPrimary = Ink,
                    onBackground = Color(0xFFF4F3F8),
                    onSurface = Color(0xFFF4F3F8)
                )
            ) {
                val prefs = remember { getSharedPreferences("auralx", MODE_PRIVATE) }
                var serverUrl by remember {
                    mutableStateOf(prefs.getString("server_url", null) ?: BuildConfig.AURALX_URL)
                }
                var needsSetup by remember { mutableStateOf(isUnconfigured(serverUrl)) }
                var failed by remember { mutableStateOf(false) }

                if (needsSetup) {
                    ServerSetup(
                        initial = if (isUnconfigured(serverUrl)) "" else serverUrl,
                        onSave = { url ->
                            prefs.edit().putString("server_url", url).apply()
                            serverUrl = url
                            needsSetup = false
                            failed = false
                            webView?.loadUrl(url)
                        }
                    )
                } else {
                    AuralXScreen(
                        url = serverUrl,
                        failed = failed,
                        onFailed = { failed = it },
                        onWebView = { webView = it },
                        onRetry = {
                            failed = false
                            webView?.reload()
                        },
                        onChangeServer = {
                            needsSetup = true
                        },
                        onBack = {
                            val view = webView
                            if (view?.canGoBack() == true) view.goBack() else finish()
                        }
                    )
                }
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

    /** True while the APK still points at the shipped placeholder instead of a real server. */
    private fun isUnconfigured(url: String): Boolean {
        val host = runCatching { Uri.parse(url).host }.getOrNull() ?: return true
        return host.isBlank() || host.equals("auralx.app", ignoreCase = true)
    }
}

/** First-run screen: point the app at wherever AuralX is deployed. */
@Composable
private fun ServerSetup(initial: String, onSave: (String) -> Unit) {
    var value by remember { mutableStateOf(initial) }
    val valid = runCatching { Uri.parse(value.trim()).scheme in listOf("https", "http") }.getOrDefault(false)

    Scaffold(containerColor = Ink) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 28.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = "Point AuralX at your server",
                color = Color(0xFFF4F3F8),
                style = MaterialTheme.typography.headlineSmall
            )
            Text(
                text = "This build ships without a hard-coded address, so the app works wherever you " +
                    "deployed it — Cloudflare Workers, Vercel, Netlify or your own box.",
                color = Muted,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 12.dp)
            )

            OutlinedTextField(
                value = value,
                onValueChange = { value = it },
                singleLine = true,
                label = { Text("Server URL") },
                placeholder = { Text("https://auralx.your-account.workers.dev/") },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = Mint,
                    unfocusedBorderColor = Muted.copy(alpha = 0.4f),
                    focusedLabelColor = Mint,
                    cursorColor = Mint
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 24.dp)
            )

            Button(
                onClick = { onSave(value.trim().let { if (it.endsWith("/")) it else "$it/" }) },
                enabled = valid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Mint,
                    contentColor = Ink,
                    disabledContainerColor = Panel,
                    disabledContentColor = Muted
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 20.dp)
                    .height(52.dp)
            ) {
                Text("Open AuralX")
            }

            Text(
                text = "You can change this later from the app — the URL is stored on the device only.",
                color = Muted.copy(alpha = 0.7f),
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Start,
                modifier = Modifier.padding(top = 16.dp)
            )
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun AuralXScreen(
    url: String,
    failed: Boolean,
    onFailed: (Boolean) -> Unit,
    onWebView: (WebView) -> Unit,
    onRetry: () -> Unit,
    onChangeServer: () -> Unit,
    onBack: () -> Unit
) {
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
                                val isOurs = host.endsWith("auralx.app") ||
                                    host.endsWith("mn-bots.workers.dev") ||
                                    host == "localhost"
                                return !isOurs
                            }

                            override fun onPageFinished(view: WebView?, finishedUrl: String?) {
                                super.onPageFinished(view, finishedUrl)
                                onFailed(false)
                                canGoBack = view?.canGoBack() == true
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: android.webkit.WebResourceError?
                            ) {
                                if (request?.isForMainFrame == true) onFailed(true)
                            }
                        }
                        webChromeClient = WebChromeClient()

                        loadUrl(url)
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
                        text = "AuralX can't reach the server",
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
                        onClick = onRetry,
                        colors = ButtonDefaults.buttonColors(containerColor = Mint, contentColor = Ink),
                        modifier = Modifier.padding(top = 24.dp)
                    ) {
                        Text("Try again")
                    }
                    Button(
                        onClick = onChangeServer,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Panel,
                            contentColor = Mint
                        ),
                        modifier = Modifier.padding(top = 12.dp)
                    ) {
                        Text("Change server URL")
                    }
                }
            }
        }
    }
}
