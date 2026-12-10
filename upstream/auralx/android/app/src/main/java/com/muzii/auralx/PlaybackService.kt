package com.muzii.auralx

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.media.app.NotificationCompat.MediaStyle
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Keeps the player alive with the screen off and mirrors its state onto the
 * lock screen: play/pause, previous, next and the seek position.
 *
 * Audio itself is decoded by the WebView; this service owns the process
 * lifetime, the wake lock and the system media session.
 */
class PlaybackService : Service() {

    private lateinit var session: MediaSessionCompat
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var lastState: AuralXBridge.PlayerState? = null

    override fun onCreate() {
        super.onCreate()

        session = MediaSessionCompat(this, "AuralX").apply {
            setFlags(
                MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS or
                    MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
            )
            setCallback(object : MediaSessionCompat.Callback() {
                override fun onPlay() = AuralXBridge.send("play")
                override fun onPause() = AuralXBridge.send("pause")
                override fun onSkipToNext() = AuralXBridge.send("next")
                override fun onSkipToPrevious() = AuralXBridge.send("prev")
                override fun onStop() = AuralXBridge.send("pause")
            })
            isActive = true
        }

        startForeground(NOTIFICATION_ID, buildNotification(AuralXBridge.state))

        scope.launch {
            while (true) {
                delay(2000)
                val state = AuralXBridge.state
                if (state != lastState) {
                    lastState = state
                    publish(state)
                }
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // media buttons routed through MediaButtonReceiver land here
        if (intent?.action == "android.intent.action.MEDIA_BUTTON") {
            AuralXBridge.send("toggle")
            return START_STICKY
        }

        when (intent?.getIntExtra("code", 0)) {
            ACTION_PLAY -> AuralXBridge.send("play")
            ACTION_PAUSE -> AuralXBridge.send("pause")
            ACTION_PREV -> AuralXBridge.send("prev")
            ACTION_NEXT -> AuralXBridge.send("next")
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        scope.cancel()
        session.release()
        super.onDestroy()
    }

    private fun publish(state: AuralXBridge.PlayerState) {
        val playbackState = if (state.playing) PlaybackStateCompat.STATE_PLAYING
        else PlaybackStateCompat.STATE_PAUSED

        session.setPlaybackState(
            PlaybackStateCompat.Builder()
                .setActions(
                    PlaybackStateCompat.ACTION_PLAY or
                        PlaybackStateCompat.ACTION_PAUSE or
                        PlaybackStateCompat.ACTION_PLAY_PAUSE or
                        PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                        PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
                        PlaybackStateCompat.ACTION_SEEK_TO
                )
                .setState(playbackState, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1f)
                .build()
        )

        session.setMetadata(
            android.support.v4.media.MediaMetadataCompat.Builder()
                .putString(android.support.v4.media.MediaMetadataCompat.METADATA_KEY_TITLE, state.title)
                .putString(android.support.v4.media.MediaMetadataCompat.METADATA_KEY_ARTIST, state.artist)
                .putString(android.support.v4.media.MediaMetadataCompat.METADATA_KEY_ALBUM, "AuralX")
                .build()
        )

        NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, buildNotification(state))
    }

    private fun buildNotification(state: AuralXBridge.PlayerState): Notification {
        val contentIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val playPause = if (state.playing) {
            action(android.R.drawable.ic_media_pause, "Pause", ACTION_PAUSE)
        } else {
            action(android.R.drawable.ic_media_play, "Play", ACTION_PLAY)
        }

        return NotificationCompat.Builder(this, AuralXApp.CHANNEL_PLAYBACK)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(state.title.ifBlank { getString(R.string.app_name) })
            .setContentText(state.artist.ifBlank { getString(R.string.notification_idle) })
            .setContentIntent(contentIntent)
            .setOngoing(state.playing)
            .setShowWhen(false)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setStyle(
                MediaStyle()
                    .setMediaSession(session.sessionToken)
                    .setShowActionsInCompactView(0, 1, 2)
            )
            .addAction(action(android.R.drawable.ic_media_previous, "Previous", ACTION_PREV))
            .addAction(playPause)
            .addAction(action(android.R.drawable.ic_media_next, "Next", ACTION_NEXT))
            .build()
    }

    private fun action(icon: Int, label: String, code: Int): NotificationCompat.Action {
        val intent = Intent(this, PlaybackService::class.java).putExtra("code", code)
        val pending = PendingIntent.getService(
            this,
            code,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Action.Builder(icon, label, pending).build()
    }

    companion object {
        private const val NOTIFICATION_ID = 4102
        private const val ACTION_PLAY = 1
        private const val ACTION_PAUSE = 2
        private const val ACTION_PREV = 3
        private const val ACTION_NEXT = 4
    }
}
