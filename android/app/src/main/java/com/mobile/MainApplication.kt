package com.mobile

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.mobile.calllog.SimCallLogPackage
import com.mobile.media.MediaPickerPackage
import com.mobile.notifications.NotificationHelper
import com.mobile.notifications.PushNotificationPackage
import com.mobile.share.PropertySharePackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(SimCallLogPackage())
          add(PushNotificationPackage())
          add(MediaPickerPackage())
          add(PropertySharePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    NotificationHelper.ensureChannels(this)
    loadReactNative(this)
  }
}
