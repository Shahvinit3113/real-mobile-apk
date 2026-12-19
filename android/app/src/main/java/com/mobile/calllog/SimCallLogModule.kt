package com.mobile.calllog

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.provider.CallLog
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.telephony.SubscriptionInfo
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.Executors

/**
 * Native Android module to inspect inserted SIM card(s) and query device CallLog.Calls
 * associated with those SIMs.
 */
class SimCallLogModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "SimCallLogModule"

    private data class SimInfoRecord(
        val subscriptionId: Int,
        val slotIndex: Int,
        val slotNumber: Int,
        val carrierName: String,
        val displayName: String,
        var phoneNumber: String?,
        val countryIso: String,
        val iccId: String,
        val isDefaultVoice: Boolean,
        val accountIds: MutableSet<String> = linkedSetOf(),
    )

    private fun hasPermission(permission: String): Boolean {
        return reactApplicationContext.checkSelfPermission(permission) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun canReadPhoneNumbers(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            hasPermission(Manifest.permission.READ_PHONE_NUMBERS) ||
                hasPermission(Manifest.permission.READ_PHONE_STATE)
        } else {
            hasPermission(Manifest.permission.READ_PHONE_STATE)
        }
    }

    private fun cleanPhoneNumber(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        if (trimmed.equals("unknown", ignoreCase = true) || trimmed == "-1" || trimmed == "-2") {
            return null
        }
        return trimmed
    }

    @SuppressLint("MissingPermission", "HardwareIds")
    private fun loadInsertedSims(): List<SimInfoRecord> {
        val result = mutableListOf<SimInfoRecord>()
        if (!hasPermission(Manifest.permission.READ_PHONE_STATE) &&
            !(Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && hasPermission(Manifest.permission.READ_PHONE_NUMBERS))
        ) {
            return result
        }

        val subManager =
            reactApplicationContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE)
                as? SubscriptionManager ?: return result
        val telephonyManager =
            reactApplicationContext.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        val telecomManager =
            reactApplicationContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

        val activeSubs: List<SubscriptionInfo> = try {
            subManager.activeSubscriptionInfoList ?: emptyList()
        } catch (_: SecurityException) {
            emptyList()
        } catch (_: Exception) {
            emptyList()
        }

        val defaultVoiceSubId = try {
            SubscriptionManager.getDefaultVoiceSubscriptionId()
        } catch (_: Exception) {
            SubscriptionManager.INVALID_SUBSCRIPTION_ID
        }

        for (sub in activeSubs.sortedBy { it.simSlotIndex }) {
            val subId = sub.subscriptionId
            val slotIndex = sub.simSlotIndex
            val carrierName = sub.carrierName?.toString()?.trim().orEmpty()
            val displayName = sub.displayName?.toString()?.trim().orEmpty()
                .ifEmpty { carrierName.ifEmpty { "SIM ${slotIndex + 1}" } }
            val iccId = try {
                sub.iccId?.trim().orEmpty()
            } catch (_: Exception) {
                ""
            }
            val countryIso = sub.countryIso?.trim().orEmpty()

            var phoneNumber: String? = null
            if (canReadPhoneNumbers()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    phoneNumber = try {
                        cleanPhoneNumber(subManager.getPhoneNumber(subId))
                    } catch (_: SecurityException) {
                        null
                    } catch (_: Exception) {
                        null
                    }
                }
                if (phoneNumber == null && telephonyManager != null) {
                    phoneNumber = try {
                        val subTm = telephonyManager.createForSubscriptionId(subId)
                        @Suppress("DEPRECATION")
                        cleanPhoneNumber(subTm.line1Number)
                    } catch (_: SecurityException) {
                        null
                    } catch (_: Exception) {
                        null
                    }
                }
                if (phoneNumber == null) {
                    @Suppress("DEPRECATION")
                    phoneNumber = try {
                        cleanPhoneNumber(sub.number)
                    } catch (_: Exception) {
                        null
                    }
                }
            }

            val accountIds = linkedSetOf<String>()
            accountIds.add(subId.toString())
            if (iccId.isNotEmpty()) {
                accountIds.add(iccId)
            }

            result.add(
                SimInfoRecord(
                    subscriptionId = subId,
                    slotIndex = slotIndex,
                    slotNumber = slotIndex + 1,
                    carrierName = carrierName.ifEmpty { displayName },
                    displayName = displayName,
                    phoneNumber = phoneNumber,
                    countryIso = countryIso,
                    iccId = iccId,
                    isDefaultVoice = subId == defaultVoiceSubId,
                    accountIds = accountIds,
                )
            )
        }

        // Pair Telecom PhoneAccountHandles with SubscriptionInfo so CallLog PHONE_ACCOUNT_ID matches reliably
        if (telecomManager != null && hasPermission(Manifest.permission.READ_PHONE_STATE)) {
            val handles: List<PhoneAccountHandle> = try {
                telecomManager.callCapablePhoneAccounts
            } catch (_: SecurityException) {
                emptyList()
            } catch (_: Exception) {
                emptyList()
            }

            for (handle in handles) {
                val handleId = handle.id?.trim().orEmpty()
                if (handleId.isEmpty()) continue

                val phoneAccount = try {
                    telecomManager.getPhoneAccount(handle)
                } catch (_: Exception) {
                    null
                }

                var matchedSim: SimInfoRecord? = null

                // Authoritative API 30+ mapping
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && telephonyManager != null) {
                    val mappedSubId = try {
                        telephonyManager.getSubscriptionId(handle)
                    } catch (_: Exception) {
                        SubscriptionManager.INVALID_SUBSCRIPTION_ID
                    }
                    if (mappedSubId != SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
                        matchedSim = result.firstOrNull { it.subscriptionId == mappedSubId }
                    }
                }

                // Fallback heuristic matching for API 24-29 or OEM-specific PhoneAccountHandle IDs
                if (matchedSim == null) {
                    matchedSim = result.firstOrNull { sim ->
                        handleId.equals(sim.subscriptionId.toString(), ignoreCase = true) ||
                            (sim.iccId.length >= 6 && handleId.contains(sim.iccId, ignoreCase = true))
                    }
                }

                if (matchedSim == null && phoneAccount != null) {
                    val label = phoneAccount.label?.toString()?.trim().orEmpty()
                    if (label.isNotEmpty()) {
                        val labelMatches = result.filter { sim ->
                            sim.displayName.equals(label, ignoreCase = true) ||
                                sim.carrierName.equals(label, ignoreCase = true)
                        }
                        if (labelMatches.size == 1) {
                            matchedSim = labelMatches.first()
                        }
                    }
                }

                if (matchedSim != null) {
                    matchedSim.accountIds.add(handleId)
                    if (matchedSim.phoneNumber == null && phoneAccount?.address != null) {
                        val addr = cleanPhoneNumber(phoneAccount.address.schemeSpecificPart)
                        if (addr != null) {
                            matchedSim.phoneNumber = addr
                        }
                    }
                }
            }
        }

        return result
    }

    private fun simToWritableMap(sim: SimInfoRecord): WritableMap {
        val map = Arguments.createMap()
        map.putInt("subscriptionId", sim.subscriptionId)
        map.putInt("slotIndex", sim.slotIndex)
        map.putInt("slotNumber", sim.slotNumber)
        map.putString("carrierName", sim.carrierName)
        map.putString("displayName", sim.displayName)
        if (sim.phoneNumber != null) {
            map.putString("phoneNumber", sim.phoneNumber)
        } else {
            map.putNull("phoneNumber")
        }
        map.putString("countryIso", sim.countryIso)
        map.putBoolean("isDefaultVoice", sim.isDefaultVoice)

        val idsArray = Arguments.createArray()
        sim.accountIds.forEach { idsArray.pushString(it) }
        map.putArray("accountIds", idsArray)
        return map
    }

    private fun isCellularComponent(componentName: String?): Boolean {
        if (componentName.isNullOrBlank()) return false
        val lower = componentName.lowercase()
        return lower.contains("telephonyconnectionservice") ||
            lower.contains("com.android.phone") ||
            lower.contains("com.android.server.telecom")
    }

    private fun findSimForCall(
        sims: List<SimInfoRecord>,
        phoneAccountId: String?,
        phoneAccountComponent: String?,
    ): SimInfoRecord? {
        if (sims.isEmpty()) return null
        val accId = phoneAccountId?.trim().orEmpty()
        if (accId.isNotEmpty()) {
            sims.firstOrNull { sim ->
                sim.accountIds.any { it.equals(accId, ignoreCase = true) }
            }?.let { return it }

            sims.firstOrNull { sim ->
                sim.iccId.length >= 6 &&
                    (accId.contains(sim.iccId, ignoreCase = true) ||
                        sim.iccId.contains(accId, ignoreCase = true))
            }?.let { return it }
        }

        if (sims.size == 1 && accId.isEmpty() &&
            (phoneAccountComponent.isNullOrBlank() || isCellularComponent(phoneAccountComponent))
        ) {
            return sims.first()
        }

        return null
    }

    private fun mapCallType(typeCode: Int): String {
        return when (typeCode) {
            CallLog.Calls.INCOMING_TYPE -> "incoming"
            CallLog.Calls.OUTGOING_TYPE -> "outgoing"
            CallLog.Calls.MISSED_TYPE -> "missed"
            CallLog.Calls.VOICEMAIL_TYPE -> "voicemail"
            CallLog.Calls.REJECTED_TYPE -> "rejected"
            CallLog.Calls.BLOCKED_TYPE -> "blocked"
            7 -> "answered_externally"
            else -> "unknown"
        }
    }

    @ReactMethod
    fun getInsertedSims(promise: Promise) {
        executor.execute {
            try {
                val sims = loadInsertedSims()
                val arr: WritableArray = Arguments.createArray()
                sims.forEach { arr.pushMap(simToWritableMap(it)) }
                promise.resolve(arr)
            } catch (e: SecurityException) {
                promise.reject("E_PERMISSION_DENIED", e.message, e)
            } catch (e: Exception) {
                promise.reject("E_SIM_INFO_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun getCallHistory(options: ReadableMap?, promise: Promise) {
        executor.execute {
            try {
                val hasCallLogPerm = hasPermission(Manifest.permission.READ_CALL_LOG)
                val hasPhoneStatePerm = hasPermission(Manifest.permission.READ_PHONE_STATE)
                val hasPhoneNumbersPerm =
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        hasPermission(Manifest.permission.READ_PHONE_NUMBERS)
                    } else {
                        hasPhoneStatePerm
                    }

                if (!hasCallLogPerm) {
                    promise.reject(
                        "E_PERMISSION_DENIED",
                        "READ_CALL_LOG permission is required to read call history."
                    )
                    return@execute
                }

                val requestedLimit = if (options != null && options.hasKey("limit")) {
                    options.getInt("limit")
                } else {
                    250
                }
                val limit = requestedLimit.coerceIn(1, 1000)
                val filterSubId: Int? =
                    if (options != null && options.hasKey("subscriptionId") && !options.isNull("subscriptionId")) {
                        options.getInt("subscriptionId")
                    } else {
                        null
                    }

                val sims = loadInsertedSims()
                val simsArray = Arguments.createArray()
                sims.forEach { simsArray.pushMap(simToWritableMap(it)) }

                val callsArray = Arguments.createArray()
                val projection = arrayOf(
                    CallLog.Calls._ID,
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.CACHED_NAME,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DATE,
                    CallLog.Calls.DURATION,
                    CallLog.Calls.PHONE_ACCOUNT_ID,
                    CallLog.Calls.PHONE_ACCOUNT_COMPONENT_NAME,
                    CallLog.Calls.NUMBER_PRESENTATION,
                    CallLog.Calls.CACHED_NUMBER_LABEL,
                )

                val cursor = reactApplicationContext.contentResolver.query(
                    CallLog.Calls.CONTENT_URI,
                    projection,
                    null,
                    null,
                    "${CallLog.Calls.DATE} DESC"
                )

                cursor?.use { c ->
                    val idxId = c.getColumnIndex(CallLog.Calls._ID)
                    val idxNumber = c.getColumnIndex(CallLog.Calls.NUMBER)
                    val idxName = c.getColumnIndex(CallLog.Calls.CACHED_NAME)
                    val idxType = c.getColumnIndex(CallLog.Calls.TYPE)
                    val idxDate = c.getColumnIndex(CallLog.Calls.DATE)
                    val idxDuration = c.getColumnIndex(CallLog.Calls.DURATION)
                    val idxAccountId = c.getColumnIndex(CallLog.Calls.PHONE_ACCOUNT_ID)
                    val idxAccountComponent = c.getColumnIndex(CallLog.Calls.PHONE_ACCOUNT_COMPONENT_NAME)
                    val idxPresentation = c.getColumnIndex(CallLog.Calls.NUMBER_PRESENTATION)
                    val idxNumberLabel = c.getColumnIndex(CallLog.Calls.CACHED_NUMBER_LABEL)

                    var collected = 0
                    while (c.moveToNext() && collected < limit) {
                        val id = if (idxId >= 0) c.getString(idxId).orEmpty() else collected.toString()
                        val rawNumber = if (idxNumber >= 0) c.getString(idxNumber).orEmpty().trim() else ""
                        val cachedName = if (idxName >= 0) c.getString(idxName)?.trim()?.takeIf { it.isNotEmpty() } else null
                        val typeCode = if (idxType >= 0) c.getInt(idxType) else 0
                        val dateMillis = if (idxDate >= 0) c.getLong(idxDate) else 0L
                        val durationSec = if (idxDuration >= 0) c.getInt(idxDuration) else 0
                        val phoneAccountId = if (idxAccountId >= 0) c.getString(idxAccountId)?.trim()?.takeIf { it.isNotEmpty() } else null
                        val phoneAccountComponent = if (idxAccountComponent >= 0) c.getString(idxAccountComponent)?.trim()?.takeIf { it.isNotEmpty() } else null
                        val presentation = if (idxPresentation >= 0) c.getInt(idxPresentation) else CallLog.Calls.PRESENTATION_ALLOWED
                        val cachedNumberLabel = if (idxNumberLabel >= 0) c.getString(idxNumberLabel)?.trim()?.takeIf { it.isNotEmpty() } else null

                        val matchedSim = findSimForCall(sims, phoneAccountId, phoneAccountComponent)
                        if (filterSubId != null && matchedSim?.subscriptionId != filterSubId) {
                            continue
                        }

                        val (cleanNum, formattedNum) = when (presentation) {
                            CallLog.Calls.PRESENTATION_RESTRICTED -> "" to "Private Number"
                            CallLog.Calls.PRESENTATION_UNKNOWN -> "" to "Unknown Caller"
                            CallLog.Calls.PRESENTATION_PAYPHONE -> "" to "Payphone"
                            else -> rawNumber to rawNumber.ifEmpty { "Unknown Caller" }
                        }

                        val item = Arguments.createMap()
                        item.putString("id", id)
                        item.putString("number", cleanNum)
                        item.putString("formattedNumber", formattedNum)
                        if (cachedName != null) item.putString("cachedName", cachedName) else item.putNull("cachedName")
                        item.putString("type", mapCallType(typeCode))
                        item.putDouble("date", dateMillis.toDouble())
                        item.putInt("duration", durationSec)
                        if (phoneAccountId != null) item.putString("phoneAccountId", phoneAccountId) else item.putNull("phoneAccountId")
                        if (phoneAccountComponent != null) item.putString("phoneAccountComponentName", phoneAccountComponent) else item.putNull("phoneAccountComponentName")
                        if (cachedNumberLabel != null) item.putString("cachedNumberLabel", cachedNumberLabel) else item.putNull("cachedNumberLabel")
                        item.putInt("numberPresentation", presentation)

                        val isSim = matchedSim != null || isCellularComponent(phoneAccountComponent)
                        item.putBoolean("isSimCall", isSim)

                        if (matchedSim != null) {
                            item.putInt("simSlot", matchedSim.slotNumber)
                            item.putInt("subscriptionId", matchedSim.subscriptionId)
                            item.putString("simDisplayName", matchedSim.displayName)
                            if (matchedSim.phoneNumber != null) {
                                item.putString("simPhoneNumber", matchedSim.phoneNumber)
                            } else {
                                item.putNull("simPhoneNumber")
                            }
                        } else {
                            item.putNull("simSlot")
                            item.putNull("subscriptionId")
                            item.putNull("simDisplayName")
                            item.putNull("simPhoneNumber")
                        }

                        callsArray.pushMap(item)
                        collected++
                    }
                }

                val permsMap = Arguments.createMap()
                permsMap.putBoolean("readCallLog", hasCallLogPerm)
                permsMap.putBoolean("readPhoneState", hasPhoneStatePerm)
                permsMap.putBoolean("readPhoneNumbers", hasPhoneNumbersPerm)

                val response = Arguments.createMap()
                response.putArray("sims", simsArray)
                response.putArray("calls", callsArray)
                response.putMap("permissions", permsMap)
                promise.resolve(response)
            } catch (e: SecurityException) {
                promise.reject("E_PERMISSION_DENIED", e.message, e)
            } catch (e: Exception) {
                promise.reject("E_CALL_LOG_FAILED", e.message, e)
            }
        }
    }
}
