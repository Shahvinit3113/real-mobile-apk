package com.mobile.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Build
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.mobile.MainActivity
import com.mobile.R
import org.json.JSONObject

object NotificationHelper {
    const val CHANNEL_GENERAL = "estateflow_general"
    const val CHANNEL_LEADS = "estateflow_leads"
    const val CHANNEL_VISITS = "estateflow_visits"
    const val CHANNEL_FOLLOWUPS = "estateflow_followups"

    const val EXTRA_FROM_NOTIFICATION = "ef_from_notification"
    const val EXTRA_TITLE = "ef_title"
    const val EXTRA_BODY = "ef_body"
    const val EXTRA_CHANNEL_ID = "ef_channel_id"
    const val EXTRA_TARGET_TAB = "ef_target_tab"
    const val EXTRA_ENTITY_UID = "ef_entity_uid"
    const val EXTRA_CATEGORY = "ef_category"
    const val EXTRA_NOTIFICATION_ID = "ef_notification_id"
    const val EXTRA_DATA_JSON = "ef_data_json"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val channels = listOf(
            NotificationChannel(
                CHANNEL_GENERAL,
                "General & System Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "General updates and workspace notifications"
                enableVibration(true)
            },
            NotificationChannel(
                CHANNEL_LEADS,
                "Lead Inquiries & Assignments",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alerts when new leads arrive or are assigned to you"
                enableVibration(true)
            },
            NotificationChannel(
                CHANNEL_VISITS,
                "Site Visit Reminders",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Scheduled client property visit alerts and reminders"
                enableVibration(true)
            },
            NotificationChannel(
                CHANNEL_FOLLOWUPS,
                "Follow-up Reminders",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Reminders for upcoming and overdue client follow-ups"
                enableVibration(true)
            },
        )

        channels.forEach { manager.createNotificationChannel(it) }
    }

    fun resolveChannelId(categoryOrChannel: String?): String {
        return when (categoryOrChannel?.lowercase()) {
            CHANNEL_LEADS, "leads", "lead" -> CHANNEL_LEADS
            CHANNEL_VISITS, "visits", "visit" -> CHANNEL_VISITS
            CHANNEL_FOLLOWUPS, "followups", "follow-ups", "followup" -> CHANNEL_FOLLOWUPS
            else -> CHANNEL_GENERAL
        }
    }

    fun showNotification(
        context: Context,
        notificationId: Int,
        title: String,
        body: String,
        channelId: String? = null,
        targetTab: String? = null,
        entityUid: String? = null,
        category: String? = null,
        extraData: Map<String, String> = emptyMap(),
    ) {
        ensureChannels(context)
        val resolvedChannel = resolveChannelId(channelId ?: category)

        val tapIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_FROM_NOTIFICATION, true)
            putExtra(EXTRA_TITLE, title)
            putExtra(EXTRA_BODY, body)
            putExtra(EXTRA_CHANNEL_ID, resolvedChannel)
            putExtra(EXTRA_NOTIFICATION_ID, notificationId.toString())
            if (!targetTab.isNullOrBlank()) putExtra(EXTRA_TARGET_TAB, targetTab)
            if (!entityUid.isNullOrBlank()) putExtra(EXTRA_ENTITY_UID, entityUid)
            if (!category.isNullOrBlank()) putExtra(EXTRA_CATEGORY, category)
            if (extraData.isNotEmpty()) {
                putExtra(EXTRA_DATA_JSON, JSONObject(extraData).toString())
            }
        }

        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val largeIcon = try {
            BitmapFactory.decodeResource(context.resources, R.mipmap.ic_launcher)
        } catch (_: Exception) {
            null
        }

        val builder = NotificationCompat.Builder(context, resolvedChannel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title.ifBlank { "EstateFlow" })
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        if (largeIcon != null) {
            builder.setLargeIcon(largeIcon)
        }

        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        manager?.notify(notificationId, builder.build())
    }

    fun extractPayloadFromIntent(intent: Intent?): Map<String, String>? {
        val extras = intent?.extras ?: return null
        val isOurNotification = extras.getBoolean(EXTRA_FROM_NOTIFICATION, false)
        val hasGoogleMsgId = !extras.getString("google.message_id").isNullOrBlank()
        val hasTargetTab = !extras.getString("targetTab").isNullOrBlank() ||
            !extras.getString(EXTRA_TARGET_TAB).isNullOrBlank()

        if (!isOurNotification && !hasGoogleMsgId && !hasTargetTab) {
            return null
        }

        val map = mutableMapOf<String, String>()
        extras.getString(EXTRA_TITLE)?.let { map["title"] = it }
        extras.getString(EXTRA_BODY)?.let { map["body"] = it }
        extras.getString(EXTRA_CHANNEL_ID)?.let { map["channelId"] = it }
        (extras.getString(EXTRA_TARGET_TAB) ?: extras.getString("targetTab"))?.let {
            map["targetTab"] = it
        }
        (extras.getString(EXTRA_ENTITY_UID) ?: extras.getString("entityUid"))?.let {
            map["entityUid"] = it
        }
        (extras.getString(EXTRA_CATEGORY) ?: extras.getString("category"))?.let {
            map["category"] = it
        }
        extras.getString(EXTRA_DATA_JSON)?.let { map["dataJson"] = it }
        extras.getString("google.message_id")?.let { map["messageId"] = it }
        extras.getString("notificationUid")?.let { map["notificationUid"] = it }
        return map
    }

    fun mapToWritableMap(payload: Map<String, String>): WritableMap {
        val writable = Arguments.createMap()
        payload.forEach { (k, v) -> writable.putString(k, v) }
        return writable
    }
}
