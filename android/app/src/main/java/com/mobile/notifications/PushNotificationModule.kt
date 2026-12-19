package com.mobile.notifications

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.firebase.messaging.FirebaseMessaging

class PushNotificationModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        activeInstance = this
        NotificationHelper.ensureChannels(reactContext.applicationContext)
    }

    override fun getName(): String = "PushNotificationModule"

    companion object {
        const val EVENT_NOTIFICATION_RECEIVED = "onPushNotificationReceived"
        const val EVENT_NOTIFICATION_OPENED = "onPushNotificationOpened"
        const val EVENT_TOKEN_REFRESH = "onFcmTokenRefresh"

        @Volatile
        private var activeInstance: PushNotificationModule? = null

        @Volatile
        private var pendingInitialPayload: Map<String, String>? = null

        fun handleActivityIntent(intent: Intent?, isColdStart: Boolean) {
            val payload = NotificationHelper.extractPayloadFromIntent(intent) ?: return
            val instance = activeInstance
            if (isColdStart || instance == null || !instance.reactApplicationContext.hasActiveReactInstance()) {
                pendingInitialPayload = payload
            } else {
                emitNotificationOpened(payload)
            }
        }

        fun emitNotificationReceived(payload: Map<String, String>) {
            val instance = activeInstance ?: return
            val ctx = instance.reactApplicationContext
            if (!ctx.hasActiveReactInstance()) return
            ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(EVENT_NOTIFICATION_RECEIVED, NotificationHelper.mapToWritableMap(payload))
        }

        fun emitNotificationOpened(payload: Map<String, String>) {
            val instance = activeInstance ?: return
            val ctx = instance.reactApplicationContext
            if (!ctx.hasActiveReactInstance()) {
                pendingInitialPayload = payload
                return
            }
            ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(EVENT_NOTIFICATION_OPENED, NotificationHelper.mapToWritableMap(payload))
        }

        fun emitNewToken(token: String) {
            val instance = activeInstance ?: return
            val ctx = instance.reactApplicationContext
            if (!ctx.hasActiveReactInstance()) return
            val map = Arguments.createMap().apply { putString("token", token) }
            ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(EVENT_TOKEN_REFRESH, map)
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for React Native NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for React Native NativeEventEmitter
    }

    @ReactMethod
    fun getDeviceName(promise: Promise) {
        try {
            val manufacturer = Build.MANUFACTURER?.trim().orEmpty()
            val model = Build.MODEL?.trim().orEmpty()
            val name = when {
                model.isNotEmpty() && manufacturer.isNotEmpty() &&
                    !model.lowercase().startsWith(manufacturer.lowercase()) -> "$manufacturer $model"
                model.isNotEmpty() -> model
                manufacturer.isNotEmpty() -> manufacturer
                else -> "Android Device"
            }
            promise.resolve(name)
        } catch (_: Exception) {
            promise.resolve("Android Device")
        }
    }

    @ReactMethod
    fun areNotificationsEnabled(promise: Promise) {
        try {
            val enabled = NotificationManagerCompat.from(reactApplicationContext).areNotificationsEnabled()
            promise.resolve(enabled)
        } catch (e: Exception) {
            promise.reject("E_NOTIF_CHECK_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun isBatteryOptimizationIgnored(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
                promise.resolve(true)
                return
            }
            val pm = reactApplicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
            val ignored = pm?.isIgnoringBatteryOptimizations(reactApplicationContext.packageName) ?: true
            promise.resolve(ignored)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun hasPromptedBatteryOptimization(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(
                "estateflow_push_prefs",
                Context.MODE_PRIVATE
            )
            promise.resolve(prefs.getBoolean("battery_opt_prompted_v1", false))
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun markPromptedBatteryOptimization(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(
                "estateflow_push_prefs",
                Context.MODE_PRIVATE
            )
            prefs.edit().putBoolean("battery_opt_prompted_v1", true).apply()
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openBatteryOptimizationSettings(promise: Promise) {
        try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.parse("package:${reactApplicationContext.packageName}")
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactApplicationContext.startActivity(intent)
            promise.resolve(true)
        } catch (_: Exception) {
            try {
                val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.parse("package:${reactApplicationContext.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactApplicationContext.startActivity(fallback)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("E_OPEN_BATTERY_SETTINGS_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun getFcmToken(promise: Promise) {
        try {
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token -> promise.resolve(token) }
                .addOnFailureListener { err ->
                    promise.reject("E_FCM_TOKEN_FAILED", err.message, err)
                }
        } catch (e: Exception) {
            promise.reject("E_FCM_TOKEN_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun deleteFcmToken(promise: Promise) {
        try {
            FirebaseMessaging.getInstance().deleteToken()
                .addOnSuccessListener { promise.resolve(true) }
                .addOnFailureListener { err ->
                    promise.reject("E_FCM_DELETE_FAILED", err.message, err)
                }
        } catch (e: Exception) {
            promise.reject("E_FCM_DELETE_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun subscribeToTopic(topic: String, promise: Promise) {
        try {
            FirebaseMessaging.getInstance().subscribeToTopic(topic)
                .addOnSuccessListener { promise.resolve(true) }
                .addOnFailureListener { err ->
                    promise.reject("E_TOPIC_SUBSCRIBE_FAILED", err.message, err)
                }
        } catch (e: Exception) {
            promise.reject("E_TOPIC_SUBSCRIBE_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun unsubscribeFromTopic(topic: String, promise: Promise) {
        try {
            FirebaseMessaging.getInstance().unsubscribeFromTopic(topic)
                .addOnSuccessListener { promise.resolve(true) }
                .addOnFailureListener { err ->
                    promise.reject("E_TOPIC_UNSUBSCRIBE_FAILED", err.message, err)
                }
        } catch (e: Exception) {
            promise.reject("E_TOPIC_UNSUBSCRIBE_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun getInitialNotification(promise: Promise) {
        val payload = pendingInitialPayload
        pendingInitialPayload = null
        if (payload != null) {
            promise.resolve(NotificationHelper.mapToWritableMap(payload))
        } else {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun showLocalNotification(options: ReadableMap, promise: Promise) {
        try {
            val title = if (options.hasKey("title")) options.getString("title").orEmpty() else "EstateFlow"
            val body = if (options.hasKey("body")) options.getString("body").orEmpty() else ""
            val channelId = if (options.hasKey("channelId")) options.getString("channelId") else null
            val targetTab = if (options.hasKey("targetTab")) options.getString("targetTab") else null
            val entityUid = if (options.hasKey("entityUid")) options.getString("entityUid") else null
            val category = if (options.hasKey("category")) options.getString("category") else null
            val idStr = if (options.hasKey("id")) options.getString("id") else null
            val notificationId = idStr?.hashCode() ?: System.currentTimeMillis().toInt()

            NotificationHelper.showNotification(
                context = reactApplicationContext.applicationContext,
                notificationId = notificationId,
                title = title,
                body = body,
                channelId = channelId,
                targetTab = targetTab,
                entityUid = entityUid,
                category = category,
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("E_LOCAL_NOTIF_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun scheduleReminder(options: ReadableMap, promise: Promise) {
        try {
            val id = if (options.hasKey("id")) options.getString("id").orEmpty() else ""
            if (id.isBlank()) {
                promise.reject("E_INVALID_REMINDER", "Reminder id is required.")
                return
            }
            val triggerAtMillis = if (options.hasKey("triggerAtMillis")) {
                options.getDouble("triggerAtMillis").toLong()
            } else {
                0L
            }
            if (triggerAtMillis <= System.currentTimeMillis()) {
                promise.resolve(false)
                return
            }

            val title = if (options.hasKey("title")) options.getString("title").orEmpty() else "CRM Reminder"
            val body = if (options.hasKey("body")) options.getString("body").orEmpty() else ""
            val channelId = if (options.hasKey("channelId")) options.getString("channelId") else NotificationHelper.CHANNEL_FOLLOWUPS
            val targetTab = if (options.hasKey("targetTab")) options.getString("targetTab") else "FOLLOW_UPS"
            val entityUid = if (options.hasKey("entityUid")) options.getString("entityUid") else null
            val category = if (options.hasKey("category")) options.getString("category") else "followups"

            val reqCode = id.hashCode()
            val intent = Intent(reactApplicationContext, LocalReminderReceiver::class.java).apply {
                putExtra(NotificationHelper.EXTRA_NOTIFICATION_ID, reqCode)
                putExtra(NotificationHelper.EXTRA_TITLE, title)
                putExtra(NotificationHelper.EXTRA_BODY, body)
                putExtra(NotificationHelper.EXTRA_CHANNEL_ID, channelId)
                putExtra(NotificationHelper.EXTRA_TARGET_TAB, targetTab)
                putExtra(NotificationHelper.EXTRA_CATEGORY, category)
                if (!entityUid.isNullOrBlank()) {
                    putExtra(NotificationHelper.EXTRA_ENTITY_UID, entityUid)
                }
            }

            val pendingIntent = PendingIntent.getBroadcast(
                reactApplicationContext,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val alarmManager =
                reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            if (alarmManager == null) {
                promise.reject("E_ALARM_UNAVAILABLE", "AlarmManager service unavailable.")
                return
            }
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("E_SCHEDULE_REMINDER_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun cancelReminder(id: String, promise: Promise) {
        try {
            val reqCode = id.hashCode()
            val intent = Intent(reactApplicationContext, LocalReminderReceiver::class.java)
            val pendingIntent = PendingIntent.getBroadcast(
                reactApplicationContext,
                reqCode,
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pendingIntent != null) {
                val alarmManager =
                    reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
                alarmManager?.cancel(pendingIntent)
                pendingIntent.cancel()
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("E_CANCEL_REMINDER_FAILED", e.message, e)
        }
    }
}
