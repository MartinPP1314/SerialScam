package cl.serialscan.zoom

import androidx.camera.core.CameraSelector
import androidx.camera.lifecycle.ProcessCameraProvider
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SerialScanZoomModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SerialScanZoom")

    // Called after CameraView is ready. Reuse the running provider, without
    // opening a second camera or rebinding the barcode and photo use cases.
    AsyncFunction<Map<String, Double>>("read") {
      val context = checkNotNull(appContext.reactContext)
      val provider = ProcessCameraProvider.getInstance(context).get()
      val info = provider.getCameraInfo(CameraSelector.DEFAULT_BACK_CAMERA)
      val state = checkNotNull(info.zoomState.value)
      mapOf("torch" to (if (info.hasFlashUnit()) 1.0 else 0.0), "max" to state.maxZoomRatio.toDouble(), "ratio" to state.zoomRatio.toDouble())
    }
  }
}
