package com.scanmeapp

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import kotlin.concurrent.thread

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(DocumentScannerPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
    // Copie temporanee scadute mentre il telefono era spento, e nuova
    // programmazione: Android dimentica quella vecchia al riavvio.
    thread {
      TempStore.deleteExpired(this)
      TempStore.scheduleNext(this)
    }
  }
}
