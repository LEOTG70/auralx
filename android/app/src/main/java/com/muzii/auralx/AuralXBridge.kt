package com.muzii.auralx

/**
 * The bridge between the web player (window.auralx) and the native shell.
 *
 * The web app publishes its state — title, artist, playing — and accepts the
 * commands the lock screen and headset buttons send back down.
 */
object AuralXBridge {

    data class PlayerState(
        val title: String = "",
        val artist: String = "",
        val playing: Boolean = false
    )

    @Volatile
    var state: PlayerState = PlayerState()

    /** Called by [MainActivity] so transport controls can drive the WebView. */
    @Volatile
    var command: ((String) -> Unit)? = null

    fun send(name: String) {
        command?.invoke(name)
    }
}
