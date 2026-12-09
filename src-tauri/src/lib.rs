// Life: native shell (desktop and Android). The whole app is the web UI in ../src; this file gives it a window,
// a data file on disk with automatic backups, and on a computer a tray icon, a sync folder, native dialogs
// and system notifications.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
#[cfg(desktop)]
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
#[cfg(desktop)]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
#[cfg(desktop)]
use tauri::WindowEvent;
use tauri::{AppHandle, Manager, State};
#[cfg(desktop)]
use tauri::{Emitter, RunEvent};
#[cfg(desktop)]
use tauri_plugin_autostart::{MacosLauncher, ManagerExt as _};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;

const DATA_FILE: &str = "life-data.json";
const CONFIG_FILE: &str = "config.json";
const SYNC_PREFIX: &str = "Life backup - ";
const KEEP_DAILY: usize = 30;
const KEEP_SAFETY: usize = 10;
#[cfg(desktop)]
const STARTED_HIDDEN_FLAG: &str = "--minimized";

/* ------------------------------------------------------------------ state */

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
struct Config {
    close_to_tray: bool,
    sync_folder: Option<String>,
    /// sync file name -> modified time (ms) already offered to the user
    sync_seen: HashMap<String, u64>,
}

impl Default for Config {
    fn default() -> Self {
        Self { close_to_tray: true, sync_folder: None, sync_seen: HashMap::new() }
    }
}

struct AppState {
    dir: PathBuf,
    device: String,
    /// modified time of the data file when Life started (ms, 0 if none)
    startup_modified: u64,
    config: Mutex<Config>,
    /// the sync-folder copy is behind the data file
    sync_dirty: AtomicBool,
    #[cfg_attr(mobile, allow(dead_code))]
    quitting: AtomicBool,
    io: Mutex<()>,
}

impl AppState {
    fn data_file(&self) -> PathBuf {
        self.dir.join(DATA_FILE)
    }
    fn backups_dir(&self) -> PathBuf {
        self.dir.join("backups")
    }
    fn sync_file_name(&self) -> String {
        format!("{SYNC_PREFIX}{}.json", self.device)
    }
    fn save_config(&self, cfg: &Config) -> Result<(), String> {
        let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
        write_atomic(&self.dir.join(CONFIG_FILE), json.as_bytes())
    }
    /// Copy the data file to this computer's file in the sync folder.
    fn mirror(&self) -> Result<(), String> {
        let folder = self.config.lock().unwrap().sync_folder.clone();
        let Some(folder) = folder else { return Ok(()) };
        let src = self.data_file();
        if !src.exists() {
            return Ok(());
        }
        let bytes = {
            let _io = self.io.lock().unwrap();
            fs::read(&src).map_err(|e| e.to_string())?
        };
        write_atomic(&Path::new(&folder).join(self.sync_file_name()), &bytes)?;
        self.sync_dirty.store(false, Ordering::SeqCst);
        Ok(())
    }
}

/* ---------------------------------------------------------------- helpers */

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn modified_ms(p: &Path) -> u64 {
    fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Write via a temporary file and rename, so a crash or power cut never leaves a half-written file.
fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    {
        let mut f = fs::File::create(&tmp).map_err(|e| format!("{}: {e}", tmp.display()))?;
        f.write_all(bytes).map_err(|e| e.to_string())?;
        f.sync_all().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, path).map_err(|e| format!("{}: {e}", path.display()))
}

fn is_valid_json(s: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(s).map(|v| v.is_object()).unwrap_or(false)
}

/// A bare file name: no folders, no "..".
fn safe_name(name: &str) -> Result<&str, String> {
    if name.is_empty() || name.contains(['/', '\\', ':']) || name.contains("..") {
        return Err("Invalid file name".into());
    }
    Ok(name)
}

fn device_name() -> String {
    let run = |program: &str, args: &[&str]| {
        std::process::Command::new(program).args(args).output().ok().filter(|o| o.status.success()).map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
    };
    // Each computer needs its own name, or two of them would share one file in the sync folder
    let raw = std::env::var("COMPUTERNAME")
        .ok()
        .or_else(|| if cfg!(target_os = "macos") { run("scutil", &["--get", "ComputerName"]) } else { None })
        .or_else(|| std::env::var("HOSTNAME").ok())
        .or_else(|| fs::read_to_string("/etc/hostname").ok())
        .filter(|s| !s.trim().is_empty())
        .or_else(|| run("hostname", &[]))
        .unwrap_or_else(|| "This computer".into());
    let clean: String = raw.trim().chars().filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | ' ' | '.')).collect();
    if clean.is_empty() { "This computer".into() } else { clean }
}

/// Files in `dir` whose names start with `prefix`, newest first.
fn list_files(dir: &Path, prefix: &str) -> Vec<(String, u64, u64)> {
    let mut out: Vec<(String, u64, u64)> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().to_string();
            let meta = e.metadata().ok()?;
            (meta.is_file() && name.starts_with(prefix) && name.ends_with(".json")).then(|| (name, meta.len(), modified_ms(&e.path())))
        })
        .collect();
    out.sort_by(|a, b| b.2.cmp(&a.2));
    out
}

fn prune(dir: &Path, prefix: &str, keep: usize) {
    for (name, _, _) in list_files(dir, prefix).into_iter().skip(keep) {
        let _ = fs::remove_file(dir.join(name));
    }
}

#[cfg(desktop)]
fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

/// Ask the page to save and quit; if it doesn't answer in time, quit anyway.
#[cfg(desktop)]
fn request_quit(app: &AppHandle) {
    let state = app.state::<AppState>();
    if state.quitting.swap(true, Ordering::SeqCst) {
        return;
    }
    let _ = app.emit("life://quit-requested", ());
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(4));
        let _ = handle.state::<AppState>().mirror();
        handle.exit(0);
    });
}

/* --------------------------------------------------------------- commands */

#[tauri::command]
fn load_data(state: State<AppState>) -> Result<Option<String>, String> {
    let _io = state.io.lock().unwrap();
    let main = state.data_file();
    if main.exists() {
        match fs::read_to_string(&main) {
            Ok(s) if is_valid_json(&s) => return Ok(Some(s)),
            _ => {}
        }
        // The data file is damaged: keep it aside, and fall back to the newest good copy
        let kept = state.dir.join(format!("life-data.damaged-{}.json", now_ms() / 1000));
        let _ = fs::rename(&main, &kept);
        let mut candidates = vec![state.dir.join("life-data.json.bak")];
        candidates.extend(list_files(&state.backups_dir(), "life-").into_iter().map(|(n, _, _)| state.backups_dir().join(n)));
        for c in candidates {
            let Ok(s) = fs::read_to_string(&c) else { continue };
            if !is_valid_json(&s) {
                continue;
            }
            let _ = write_atomic(&main, s.as_bytes());
            let from = if c.extension().map_or(false, |e| e == "bak") {
                "the copy saved just before it".to_string()
            } else {
                format!("the backup {}", c.file_name().unwrap_or_default().to_string_lossy())
            };
            *LOAD_WARNING.lock().unwrap() =
                Some(format!("Life’s data file was damaged, so your data was restored from {from}. The damaged file was kept as {}.", kept.display()));
            return Ok(Some(s));
        }
        *LOAD_WARNING.lock().unwrap() =
            Some(format!("Life’s data file was damaged and no backup could be read, so Life started empty. The damaged file was kept as {}.", kept.display()));
    }
    Ok(None)
}

static LOAD_WARNING: Mutex<Option<String>> = Mutex::new(None);

#[tauri::command]
fn take_load_warning() -> Option<String> {
    LOAD_WARNING.lock().unwrap().take()
}

/// Save the app's data. `today` (YYYY-MM-DD, the user's local date) names the daily backup.
/// `final` also refreshes the sync-folder copy right away (used when quitting).
#[tauri::command]
fn save_data(state: State<AppState>, json: String, today: String, r#final: bool) -> Result<(), String> {
    if !json.is_empty() {
        if !is_valid_json(&json) {
            return Err("refusing to save invalid data".into());
        }
        let _io = state.io.lock().unwrap();
        let main = state.data_file();
        let tmp = main.with_extension("tmp");
        {
            let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
            f.write_all(json.as_bytes()).map_err(|e| e.to_string())?;
            f.sync_all().map_err(|e| e.to_string())?;
        }
        // keep the previous version as .bak, then move the new one into place
        if main.exists() {
            let _ = fs::rename(&main, state.dir.join("life-data.json.bak"));
        }
        fs::rename(&tmp, &main).map_err(|e| e.to_string())?;

        // one backup per day
        let day: String = today.chars().filter(|c| c.is_ascii_digit() || *c == '-').take(10).collect();
        if !day.is_empty() {
            let bdir = state.backups_dir();
            let daily = bdir.join(format!("life-{day}.json"));
            if !daily.exists() {
                let _ = fs::create_dir_all(&bdir);
                if write_atomic(&daily, json.as_bytes()).is_ok() {
                    prune(&bdir, "life-2", KEEP_DAILY);
                }
            }
        }
        state.sync_dirty.store(true, Ordering::SeqCst);
    }
    if r#final {
        state.mirror()?;
    }
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileInfo {
    name: String,
    size: u64,
    modified: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DataInfo {
    device: String,
    data_dir: String,
    data_file: String,
    backups_dir: String,
    backups: Vec<FileInfo>,
}

#[tauri::command]
fn data_info(state: State<AppState>) -> DataInfo {
    DataInfo {
        device: state.device.clone(),
        data_dir: state.dir.display().to_string(),
        data_file: state.data_file().display().to_string(),
        backups_dir: state.backups_dir().display().to_string(),
        backups: list_files(&state.backups_dir(), "life-").into_iter().map(|(name, size, modified)| FileInfo { name, size, modified }).collect(),
    }
}

#[tauri::command]
fn read_backup(state: State<AppState>, name: String) -> Result<String, String> {
    fs::read_to_string(state.backups_dir().join(safe_name(&name)?)).map_err(|e| e.to_string())
}

/// A copy of the current data taken before something replaces it (e.g. an import).
#[tauri::command]
fn write_safety_backup(state: State<AppState>, json: String, label: String) -> Result<String, String> {
    let label: String = label.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect();
    let bdir = state.backups_dir();
    fs::create_dir_all(&bdir).map_err(|e| e.to_string())?;
    let name = format!("life-{label}-{}.json", now_ms() / 1000);
    write_atomic(&bdir.join(&name), json.as_bytes())?;
    prune(&bdir, &format!("life-{label}-"), KEEP_SAFETY);
    Ok(name)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ConfigOut {
    close_to_tray: bool,
    sync_folder: Option<String>,
    autostart: bool,
}

fn config_out(app: &AppHandle, cfg: &Config) -> ConfigOut {
    ConfigOut {
        close_to_tray: cfg.close_to_tray,
        sync_folder: cfg.sync_folder.clone(),
        autostart: autostart_on(app),
    }
}

#[cfg(desktop)]
fn autostart_on(app: &AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}
#[cfg(mobile)]
fn autostart_on(_app: &AppHandle) -> bool {
    false
}

#[tauri::command]
fn get_config(app: AppHandle, state: State<AppState>) -> ConfigOut {
    let cfg = state.config.lock().unwrap().clone();
    config_out(&app, &cfg)
}

#[tauri::command]
fn set_config(app: AppHandle, state: State<AppState>, config: serde_json::Map<String, serde_json::Value>) -> Result<ConfigOut, String> {
    #[cfg(desktop)]
    if let Some(on) = config.get("autostart").and_then(|v| v.as_bool()) {
        let al = app.autolaunch();
        let res = if on { al.enable() } else { al.disable() };
        res.map_err(|e| format!("Couldn’t change the start-up setting: {e}"))?;
    }
    let mut new_folder = false;
    let cfg = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(on) = config.get("closeToTray").and_then(|v| v.as_bool()) {
            cfg.close_to_tray = on;
        }
        if let Some(v) = config.get("syncFolder") {
            match v.as_str() {
                Some(p) => {
                    let p = Path::new(p);
                    if !p.is_dir() {
                        return Err("That folder can’t be found.".into());
                    }
                    // make sure we can write there
                    let probe = p.join(".life-write-test");
                    fs::write(&probe, b"ok").map_err(|e| format!("Life can’t save to that folder: {e}"))?;
                    let _ = fs::remove_file(probe);
                    cfg.sync_folder = Some(p.display().to_string());
                    new_folder = true;
                }
                None => cfg.sync_folder = None,
            }
        }
        state.save_config(&cfg)?;
        cfg.clone()
    };
    if new_folder {
        state.mirror()?;
    }
    Ok(config_out(&app, &cfg))
}

#[cfg(desktop)]
#[tauri::command]
async fn pick_folder(app: AppHandle) -> Option<String> {
    app.dialog().file().set_title("Choose a sync folder").blocking_pick_folder().and_then(|p| p.into_path().ok()).map(|p| p.display().to_string())
}
#[cfg(mobile)]
#[tauri::command]
async fn pick_folder() -> Option<String> {
    None // a phone has no shared sync folder: use Export / Import instead
}

#[tauri::command]
async fn save_text_file(app: AppHandle, filename: String, contents: String, ext: String) -> Result<Option<String>, String> {
    let (label, exts): (&str, Vec<&str>) = match ext.as_str() {
        "json" => ("Life backup", vec!["json"]),
        "csv" => ("Spreadsheet (CSV)", vec!["csv"]),
        "ics" => ("Calendar file", vec!["ics"]),
        other => ("File", vec![other]),
    };
    let picked = app.dialog().file().set_file_name(&filename).add_filter(label, &exts).blocking_save_file();
    let Some(picked) = picked else { return Ok(None) };
    #[cfg(desktop)]
    {
        let Ok(path) = picked.into_path() else { return Ok(None) };
        write_atomic(&path, contents.as_bytes())?;
        Ok(Some(path.display().to_string()))
    }
    // On Android the "path" is a content:// address the system hands out, which only the fs plugin can write to
    #[cfg(mobile)]
    {
        use std::io::Write;
        use tauri_plugin_fs::{FsExt, OpenOptions};
        let mut opts = OpenOptions::new();
        opts.write(true).truncate(true).create(true);
        let shown = picked.to_string();
        let mut file = app.fs().open(picked, opts).map_err(|e| format!("Could not open the file: {e}"))?;
        file.write_all(contents.as_bytes()).map_err(|e| format!("Could not save the file: {e}"))?;
        Ok(Some(shown))
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SyncFile {
    name: String,
    device: String,
    modified: u64,
    size: u64,
    mine: bool,
}

fn sync_files(state: &AppState) -> Result<Vec<SyncFile>, String> {
    let folder = state.config.lock().unwrap().sync_folder.clone().ok_or("No sync folder is set.")?;
    let dir = Path::new(&folder);
    if !dir.is_dir() {
        return Err("The sync folder isn’t available.".into());
    }
    let mine = state.sync_file_name();
    Ok(list_files(dir, SYNC_PREFIX)
        .into_iter()
        .map(|(name, size, modified)| SyncFile {
            device: name.trim_start_matches(SYNC_PREFIX).trim_end_matches(".json").to_string(),
            mine: name == mine,
            name,
            size,
            modified,
        })
        .collect())
}

#[tauri::command]
fn list_sync_files(state: State<AppState>) -> Result<Vec<SyncFile>, String> {
    sync_files(&state)
}

#[tauri::command]
fn read_sync_file(state: State<AppState>, name: String) -> Result<String, String> {
    let folder = state.config.lock().unwrap().sync_folder.clone().ok_or("No sync folder is set.")?;
    fs::read_to_string(Path::new(&folder).join(safe_name(&name)?)).map_err(|e| e.to_string())
}

/// Copies from other computers that are newer than this computer's data and haven't been offered yet.
#[tauri::command]
fn sync_updates(state: State<AppState>) -> Result<Vec<SyncFile>, String> {
    if state.config.lock().unwrap().sync_folder.is_none() {
        return Ok(vec![]);
    }
    let seen = state.config.lock().unwrap().sync_seen.clone();
    Ok(sync_files(&state)?
        .into_iter()
        .filter(|f| !f.mine && f.modified > state.startup_modified.max(seen.get(&f.name).copied().unwrap_or(0)))
        .collect())
}

#[tauri::command]
fn mark_sync_seen(state: State<AppState>, name: String, modified: u64) -> Result<(), String> {
    let mut cfg = state.config.lock().unwrap();
    cfg.sync_seen.insert(name, modified);
    state.save_config(&cfg)
}

#[tauri::command]
fn open_path(app: AppHandle, path: String) -> Result<(), String> {
    app.opener().open_path(path, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    let lower = url.to_ascii_lowercase();
    if !(lower.starts_with("https://") || lower.starts_with("http://") || lower.starts_with("mailto:")) {
        return Err("Only web and email links can be opened".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// On Android 13+ notifications need the user's yes first. Returns false if they said no.
#[cfg(mobile)]
fn notifications_allowed(app: &AppHandle) -> bool {
    use tauri_plugin_notification::PermissionState;
    let n = app.notification();
    match n.permission_state() {
        Ok(PermissionState::Granted) => true,
        _ => matches!(n.request_permission(), Ok(PermissionState::Granted)),
    }
}

#[tauri::command]
async fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    #[cfg(mobile)]
    if !notifications_allowed(&app) {
        return Err("Notifications are turned off for Life in your phone's settings.".into());
    }
    let mut n = app.notification().builder().title(title);
    if !body.is_empty() {
        n = n.body(body);
    }
    n.show().map_err(|e| e.to_string())
}

/// Only read on a phone; the computer apps ignore it.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
#[cfg_attr(desktop, allow(dead_code))]
struct Planned {
    id: i32,
    title: String,
    body: String,
    /// when it should appear, in ms since 1970
    at: i64,
}

/// Phone only: hand the next few days of reminders to the system so they still appear while Life is closed.
/// Replaces whatever was scheduled before.
#[tauri::command]
async fn schedule_notifications(_app: AppHandle, _items: Vec<Planned>) -> Result<(), String> {
    #[cfg(mobile)]
    {
        use tauri_plugin_notification::{PermissionState, Schedule};
        let n = _app.notification();
        // nothing to show: only clear old ones, and never ask the user for permission for nothing
        if _items.is_empty() {
            if matches!(n.permission_state(), Ok(PermissionState::Granted)) {
                let _ = n.cancel_all();
            }
            return Ok(());
        }
        if !notifications_allowed(&_app) {
            return Ok(());
        }
        let _ = n.cancel_all();
        for it in _items {
            let Ok(date) = time::OffsetDateTime::from_unix_timestamp_nanos(it.at as i128 * 1_000_000) else { continue };
            let _ = n
                .builder()
                .id(it.id)
                .title(it.title)
                .body(it.body)
                .schedule(Schedule::At { date, repeating: false, allow_while_idle: true })
                .show();
        }
    }
    Ok(())
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    let _ = app.state::<AppState>().mirror();
    app.exit(0);
}

/* ------------------------------------------------------------------ setup */

/// Windows shows notifications only for apps it knows by name. A portable app has no installer to register
/// one, so register Life for the current user (no admin rights needed).
#[cfg(windows)]
fn register_for_notifications(id: &str, dir: &Path) {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    let icon = dir.join("icon.png");
    if !icon.exists() {
        let _ = fs::write(&icon, include_bytes!("../icons/128x128@2x.png"));
    }
    if let Ok((key, _)) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(format!("Software\\Classes\\AppUserModelId\\{id}")) {
        let _ = key.set_value("DisplayName", &"Life");
        let _ = key.set_value("IconUri", &icon.display().to_string());
        let _ = key.set_value("IconBackgroundColor", &"FFCB492C");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder
        // a second launch just brings the running window forward
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                // Life draws its own title bar, so never bring back a saved window frame either
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::all()
                        & !tauri_plugin_window_state::StateFlags::VISIBLE
                        & !tauri_plugin_window_state::StateFlags::DECORATIONS,
                )
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec![STARTED_HIDDEN_FLAG])));
    // the fs plugin is how the phone writes to the place the user picks in the save dialog
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_fs::init());
    let builder = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            #[cfg(desktop)]
            let dir = app.path().data_dir()?.join("Life");
            #[cfg(mobile)]
            let dir = app.path().app_data_dir()?;
            fs::create_dir_all(&dir)?;
            let config: Config = fs::read_to_string(dir.join(CONFIG_FILE)).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
            #[cfg(windows)]
            register_for_notifications(&app.config().identifier, &dir);
            app.manage(AppState {
                startup_modified: modified_ms(&dir.join(DATA_FILE)),
                dir,
                device: device_name(),
                config: Mutex::new(config),
                sync_dirty: AtomicBool::new(false),
                quitting: AtomicBool::new(false),
                io: Mutex::new(()),
            });

            // Keep the sync-folder copy fresh (at most every 20 seconds while you work)
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_secs(20));
                let state = handle.state::<AppState>();
                if state.sync_dirty.load(Ordering::SeqCst) {
                    let _ = state.mirror();
                }
            });

            #[cfg(desktop)]
            setup_desktop(app)?;
            Ok(())
        })
        .on_window_event(|_window, _event| {
            #[cfg(desktop)]
            if let WindowEvent::CloseRequested { api, .. } = _event {
                let window = _window;
                let app = window.app_handle();
                let state = app.state::<AppState>();
                if state.quitting.load(Ordering::SeqCst) {
                    return;
                }
                api.prevent_close();
                let has_tray = app.tray_by_id("life").is_some();
                if state.config.lock().unwrap().close_to_tray && has_tray {
                    let _ = window.hide();
                    let _ = state.mirror();
                } else {
                    request_quit(app);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            load_data,
            take_load_warning,
            save_data,
            data_info,
            read_backup,
            write_safety_backup,
            get_config,
            set_config,
            pick_folder,
            save_text_file,
            list_sync_files,
            read_sync_file,
            sync_updates,
            mark_sync_seen,
            open_path,
            open_url,
            notify,
            schedule_notifications,
            quit_app,
        ]);
    builder.build(tauri::generate_context!()).expect("error while starting Life").run(|_app, _event| {
        #[cfg(desktop)]
        match _event {
            // Quitting from outside the window (⌘Q, the Dock, logging out) still saves first
            RunEvent::ExitRequested { api, .. } if !_app.state::<AppState>().quitting.load(Ordering::SeqCst) => {
                api.prevent_exit();
                request_quit(_app);
            }
            // Clicking Life in the Dock brings back a window that was closed to the menu bar
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => show_main(_app),
            _ => {}
        }
    });
}

/// Tray icon and first-window handling: only on a computer.
#[cfg(desktop)]
fn setup_desktop(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    // Tray icon: open / quit (and a left click opens the window)
    let open = MenuItem::with_id(app, "open", "Open Life", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Life", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &PredefinedMenuItem::separator(app)?, &quit])?;
    let mut tray = TrayIconBuilder::with_id("life").tooltip("Life").menu(&menu).show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    let _ = tray
        .on_menu_event(|app, e| match e.id.as_ref() {
            "open" => show_main(app),
            "quit" => request_quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                show_main(tray.app_handle());
            }
        })
        .build(app); // no tray on some Linux desktops: Life still works, it just quits on close

    if !std::env::args().any(|a| a == STARTED_HIDDEN_FLAG) {
        show_main(app.handle());
    }
    Ok(())
}
