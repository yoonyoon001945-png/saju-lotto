// PC 설치판: 화면은 웹 코드 그대로, 동행복권 통신만 앱 전용 기능(plugin-http)으로 한다.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .run(tauri::generate_context!())
        .expect("사주 로또를 시작하지 못했어요");
}
