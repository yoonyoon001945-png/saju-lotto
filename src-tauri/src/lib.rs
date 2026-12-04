// PC 실행 파일: 화면은 웹 코드 그대로, 동행복권 통신만 앱 전용 기능(plugin-http)으로 한다.

/// 화면을 그리는 Microsoft Edge WebView2 가 없으면(오래된 윈도우 10 등) 안내 창을 띄우고,
/// '예'를 누르면 Microsoft 공식 설치 파일(Evergreen Bootstrapper, 약 2MB) 받는 주소를 연다.
#[cfg(windows)]
fn ask_install_webview2() {
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, IDYES, MB_ICONINFORMATION, MB_YESNO, SW_SHOWNORMAL};

    let w = |s: &str| s.encode_utf16().chain(std::iter::once(0)).collect::<Vec<u16>>();
    let text = w("사주 로또를 실행하려면 Microsoft Edge WebView2 가 필요해요.\n(화면을 그리는 Microsoft 구성 요소예요. 윈도우 11에는 기본으로 들어 있어요)\n\n'예'를 누르면 Microsoft 공식 설치 파일(약 2MB)을 내려받아요.\n받은 파일을 실행해 설치한 뒤, 사주 로또를 다시 켜 주세요.");
    let title = w("사주 로또");
    let answer = unsafe { MessageBoxW(std::ptr::null_mut(), text.as_ptr(), title.as_ptr(), MB_YESNO | MB_ICONINFORMATION) };
    if answer == IDYES {
        let op = w("open");
        let url = w("https://go.microsoft.com/fwlink/p/?LinkId=2124703");
        unsafe { ShellExecuteW(std::ptr::null_mut(), op.as_ptr(), url.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL) };
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    if tauri::webview_version().is_err() {
        ask_install_webview2();
        return;
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .run(tauri::generate_context!())
        .expect("사주 로또를 시작하지 못했어요");
}
