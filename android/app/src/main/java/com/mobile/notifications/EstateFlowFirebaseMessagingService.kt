package com.mobile.notifications

import android.util.Log
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject

class EstateFlowFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d("EstateFlowFCM", "onNewToken received (${token.take(16)}...)")
        PushNotificationModule.emitNewToken(token)
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        Log.d("EstateFlowFCM", "onMessageReceived id=${remoteMessage.messageId} from=${remoteMessage.from}")

        val data = remoteMessage.data
        val title = remoteMessage.notification?.title
            ?: data["title"]
            ?: "EstateFlow Update"
        val body = remoteMessage.notification?.body
            ?: data["body"]
            ?: data["message"]
            ?: ""
        val category = data["category"] ?: "system"
        val targetTab = data["targetTab"] ?: when (category.lowercase()) {
            "leads", "lead" -> "LEADS"
            "visits", "visit" -> "VISITS"
            "followups", "followup" -> "FOLLOW_UPS"
            "deals", "deal" -> "DEALS_COMMISSIONS"
            else -> "NOTIFICATIONS"
        }
        val entityUid = data["entityUid"]
        val channelId = remoteMessage.notification?.channelId ?: data["channelId"] ?: category

        val notificationId = (remoteMessage.messageId?.hashCode() ?: System.currentTimeMillis().toInt())
        NotificationHelper.showNotification(
            context = applicationContext,
            notificationId = notificationId,
            title = title,
            body = body,
            channelId = channelId,
            targetTab = targetTab,
            entityUid = entityUid,
            category = category,
            extraData = data,
        )

        val payload = mutableMapOf(
            "title" to title,
            "body" to body,
            "category" to category,
            "targetTab" to targetTab,
            "channelId" to NotificationHelper.resolveChannelId(channelId),
        )
        if (!entityUid.isNullOrBlank()) payload["entityUid"] = entityUid
        remoteMessage.messageId?.let { payload["messageId"] = it }
        data["notificationUid"]?.let { payload["notificationUid"] = it }
        if (data.isNotEmpty()) payload["dataJson"] = JSONObject(data).toString()

        PushNotificationModule.emitNotificationReceived(payload)
    }
}
