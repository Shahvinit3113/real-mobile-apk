package com.mobile.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class LocalReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val title = intent.getStringExtra(NotificationHelper.EXTRA_TITLE) ?: "CRM Reminder"
        val body = intent.getStringExtra(NotificationHelper.EXTRA_BODY) ?: "You have a scheduled task."
        val channelId = intent.getStringExtra(NotificationHelper.EXTRA_CHANNEL_ID)
        val targetTab = intent.getStringExtra(NotificationHelper.EXTRA_TARGET_TAB)
        val entityUid = intent.getStringExtra(NotificationHelper.EXTRA_ENTITY_UID)
        val category = intent.getStringExtra(NotificationHelper.EXTRA_CATEGORY)
        val id = intent.getIntExtra(
            NotificationHelper.EXTRA_NOTIFICATION_ID,
            System.currentTimeMillis().toInt()
        )

        NotificationHelper.showNotification(
            context = context.applicationContext,
            notificationId = id,
            title = title,
            body = body,
            channelId = channelId,
            targetTab = targetTab,
            entityUid = entityUid,
            category = category,
        )
    }
}
