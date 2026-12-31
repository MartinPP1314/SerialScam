#[cfg(not(target_os = "android"))]
use std::ffi::{CStr, CString, c_char};
use std::ptr;

// Las pruebas de integración reciben una cadena UTF-8 propiedad de Rust.
#[cfg(not(target_os = "android"))]
/// # Safety
/// El llamante mantiene una cadena C válida durante la llamada y libera el resultado con serialscan_free.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn serialscan_call(raw: *const c_char) -> *mut c_char {
    if raw.is_null() {
        return ptr::null_mut();
    }
    // SAFETY: el préstamo se limita a esta llamada de Koffi.
    let input = unsafe { CStr::from_ptr(raw) }.to_str().unwrap_or_default();
    CString::new(crate::call(input)).map_or(ptr::null_mut(), CString::into_raw)
}

/// # Safety
/// Solo se puede entregar una vez el puntero devuelto por serialscan_call.
#[cfg(not(target_os = "android"))]
#[unsafe(no_mangle)]
pub unsafe extern "C" fn serialscan_free(raw: *mut c_char) {
    if !raw.is_null() {
        // SAFETY: se recupera el mismo puntero sin alterar su longitud.
        drop(unsafe { CString::from_raw(raw) });
    }
}

#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
pub extern "system" fn Java_cl_serialscan_engine_SerialScanEngineModule_invoke(
    mut env: jni::JNIEnv<'_>,
    _this: jni::objects::JObject<'_>,
    raw: jni::objects::JString<'_>,
) -> jni::sys::jstring {
    let Ok(input) = env.get_string(&raw) else {
        return ptr::null_mut();
    };
    let text: String = input.into();
    env.new_string(crate::call(&text))
        .map_or(ptr::null_mut(), |s| s.into_raw())
}
