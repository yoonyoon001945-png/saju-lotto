// 윈도우에서 실행할 때 검은 명령 창이 뜨지 않게 한다
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    saju_lotto_lib::run()
}
