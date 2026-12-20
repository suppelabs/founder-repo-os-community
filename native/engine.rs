// JavaScriptCore C API. Context and callback stay on the calling thread.
// Input files cross the boundary as UTF-16 values, never as source.
use std::{ffi::c_void, ptr::null_mut};
type Ref = *mut c_void;
type Callback = unsafe extern "C" fn(Ref, Ref, Ref, usize, *const Ref, *mut Ref) -> Ref;
#[link(name = "JavaScriptCore", kind = "framework")]
extern "C" {
    fn JSGlobalContextCreate(class: Ref) -> Ref;
    fn JSGlobalContextRelease(ctx: Ref);
    fn JSContextGetGlobalObject(ctx: Ref) -> Ref;
    fn JSObjectMakeFunctionWithCallback(ctx: Ref, name: Ref, f: Callback) -> Ref;
    fn JSObjectSetProperty(ctx: Ref, obj: Ref, name: Ref, val: Ref, attr: u32, error: *mut Ref);
    fn JSStringCreateWithCharacters(chars: *const u16, len: usize) -> Ref;
    fn JSStringGetCharactersPtr(s: Ref) -> *const u16;
    fn JSStringGetLength(s: Ref) -> usize;
    fn JSStringRelease(s: Ref);
    fn JSValueMakeString(ctx: Ref, s: Ref) -> Ref;
    fn JSValueToStringCopy(ctx: Ref, val: Ref, error: *mut Ref) -> Ref;
    fn JSEvaluateScript(
        ctx: Ref,
        source: Ref,
        obj: Ref,
        url: Ref,
        line: i32,
        error: *mut Ref,
    ) -> Ref;
}
unsafe fn string(s: &str) -> Ref {
    let data: Vec<u16> = if s.is_ascii() {
        s.as_bytes().iter().map(|&byte| u16::from(byte)).collect()
    } else {
        s.encode_utf16().collect()
    };
    JSStringCreateWithCharacters(data.as_ptr(), data.len())
}
unsafe fn copy(ctx: Ref, v: Ref) -> String {
    if v.is_null() {
        return String::new();
    }
    let s = JSValueToStringCopy(ctx, v, null_mut());
    if s.is_null() {
        return String::new();
    }
    let n = JSStringGetLength(s);
    let text = if n == 0 {
        String::new()
    } else {
        String::from_utf16_lossy(std::slice::from_raw_parts(JSStringGetCharactersPtr(s), n))
    };
    JSStringRelease(s);
    text
}
unsafe extern "C" fn callback(
    ctx: Ref,
    _: Ref,
    _: Ref,
    n: usize,
    args: *const Ref,
    _: *mut Ref,
) -> Ref {
    let result = if n == 2 {
        super::request(&copy(ctx, *args), &copy(ctx, *args.add(1)))
    } else {
        String::new()
    };
    let s = string(&result);
    let v = JSValueMakeString(ctx, s);
    JSStringRelease(s);
    v
}
pub fn evaluate(code: &str) -> Result<String, String> {
    unsafe {
        let ctx = JSGlobalContextCreate(null_mut());
        if ctx.is_null() {
            return Err("Unable to initialize JavaScriptCore".into());
        }
        let mut err = null_mut();
        let name = string("_io");
        let fun = JSObjectMakeFunctionWithCallback(ctx, name, callback);
        JSObjectSetProperty(ctx, JSContextGetGlobalObject(ctx), name, fun, 7, &mut err);
        JSStringRelease(name);
        let src = string(code);
        let v = JSEvaluateScript(ctx, src, null_mut(), null_mut(), 1, &mut err);
        JSStringRelease(src);
        let result = if err.is_null() && !v.is_null() {
            Ok(copy(ctx, v))
        } else {
            Err(copy(ctx, err))
        };
        JSGlobalContextRelease(ctx);
        result
    }
}
