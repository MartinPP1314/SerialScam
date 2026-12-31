package cl.serialscan.engine

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SerialScanEngineModule : Module() {
  companion object {
    init { System.loadLibrary("serialscan") }
  }

  private external fun invoke(input: String): String
  override fun definition() = ModuleDefinition {
    Name("SerialScanEngine")
    Function("buildInfo") {
      val context = requireNotNull(appContext.reactContext)
      val id = context.packageName
      @Suppress("DEPRECATION")
      val info = context.packageManager.getPackageInfo(id, 0)
      @Suppress("DEPRECATION")
      mapOf("id" to id, "version" to info.versionName, "code" to info.versionCode)
    }
    Function("run") { input: String -> invoke(input) }
    AsyncFunction("process") { input: String -> invoke(input) }
  }
}
