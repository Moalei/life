// Life — starts the app. Everything lives in lib.rs so the same code also runs on Android.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    life_lib::run()
}
