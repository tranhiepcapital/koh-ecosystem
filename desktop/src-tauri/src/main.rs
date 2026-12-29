// Nhân bản địa Tauri 2 cho Koh OS.exe và 16 tệp Koh *.exe
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::Manager;

#[derive(Serialize)]
struct HostInfo {
    os: String,
    arch: String,
    exe_name: String,
    app_id: Option<String>,
    root_dir: String,
    cpu_threads: usize,
}

#[derive(Serialize)]
struct InstalledApp {
    name: String,
    group: String,
    about: String,
    exe_path: String,
}

// Ánh xạ tên tệp .exe sang mã ứng dụng khi mở độc lập từng app Koh *.exe
fn map_exe_to_app_id(stem: &str) -> Option<&'static str> {
    match stem.to_lowercase().as_str() {
        "koh mail" | "koh-mail" => Some("thu-dien-tu"),
        "koh office" | "koh-office" => Some("van-phong"),
        "koh pdf" | "koh-pdf" => Some("tai-lieu-pdf"),
        "koh cleaner" | "koh-cleaner" => Some("don-dep-he-thong"),
        "koh key" | "koh-key" => Some("bo-go-viet"),
        "koh pc monitor" | "koh-pc-monitor" => Some("giam-sat-may"),
        "koh drive" | "koh-drive" => Some("dong-bo-dam-may"),
        "koh internet" | "koh-internet" => Some("trinh-duyet-ho-so"),
        "koh convert" | "koh-convert" => Some("chuyen-doi"),
        "koh files" | "koh-files" => Some("quan-ly-tep"),
        "koh light" | "koh-light" => Some("chinh-sua-anh"),
        "koh proxy" | "koh-proxy" => Some("may-chu-proxy"),
        "koh remote" | "koh-remote" => Some("dieu-khien-tu-xa"),
        "koh video" | "koh-video" => Some("bien-tap-phim"),
        "koh zip" | "koh-zip" => Some("nen-giai-nen"),
        "koh music" | "koh-music" => Some("trinh-phat-nhac"),
        _ => None,
    }
}

fn current_app_context() -> (String, Option<String>, PathBuf) {
    let exe = env::current_exe().unwrap_or_else(|_| PathBuf::from("Koh OS.exe"));
    let stem = exe
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Koh OS")
        .to_string();
    let dir = exe
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| PathBuf::from("."));

    // Cho phép truyền tham số --app=<id> hoặc tự nhận diện theo tên tệp Koh *.exe
    let arg_app = env::args().find_map(|a| a.strip_prefix("--app=").map(|s| s.to_string()));
    let app_id = arg_app.or_else(|| map_exe_to_app_id(&stem).map(|s| s.to_string()));
    (stem, app_id, dir)
}

#[tauri::command]
fn get_host_info() -> HostInfo {
    let (exe_name, app_id, dir) = current_app_context();
    HostInfo {
        os: env::consts::OS.to_string(),
        arch: env::consts::ARCH.to_string(),
        exe_name,
        app_id,
        root_dir: dir.to_string_lossy().to_string(),
        cpu_threads: std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(1),
    }
}

#[tauri::command]
fn list_installed_apps() -> Vec<InstalledApp> {
    let (_, _, dir) = current_app_context();
    let mut results = Vec::new();
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                let manifest = path.join("koh-app.json");
                if manifest.exists() {
                    if let Ok(raw) = fs::read_to_string(&manifest) {
                        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) {
                            let name = path
                                .file_name()
                                .and_then(|s| s.to_str())
                                .unwrap_or("Koh App")
                                .to_string();
                            let exe_path = path.join(format!("{}.exe", name));
                            results.push(InstalledApp {
                                name,
                                group: v["group"].as_str().unwrap_or("Công cụ").to_string(),
                                about: v["about"].as_str().unwrap_or("").to_string(),
                                exe_path: exe_path.to_string_lossy().to_string(),
                            });
                        }
                    }
                }
            }
        }
    }
    results
}

#[tauri::command]
fn launch_exe(path: String) -> Result<(), String> {
    Command::new(&path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Không thể khởi chạy {}: {}", path, e))
}

#[tauri::command]
fn open_folder(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    let res = Command::new("explorer").arg(&path).spawn();
    #[cfg(target_os = "macos")]
    let res = Command::new("open").arg(&path).spawn();
    #[cfg(target_os = "linux")]
    let res = Command::new("xdg-open").arg(&path).spawn();
    res.map(|_| ())
        .map_err(|e| format!("Không mở được thư mục: {}", e))
}

#[tauri::command]
fn scan_media_folder(folder: String) -> Result<Vec<String>, String> {
    let mut files = Vec::new();
    let entries = fs::read_dir(&folder).map_err(|e| format!("Không đọc được thư mục: {}", e))?;
    for entry in entries.flatten() {
        let p = entry.path();
        if let Some(ext) = p.extension().and_then(|s| s.to_str()) {
            let e = ext.to_lowercase();
            if matches!(
                e.as_str(),
                "jpg" | "jpeg" | "png" | "webp" | "dng" | "cr2" | "cr3" | "nef" | "arw" | "mp4" | "webm" | "mov"
            ) {
                files.push(p.to_string_lossy().to_string());
            }
        }
    }
    Ok(files)
}

#[tauri::command]
fn export_video_ffmpeg(input: String, output: String, start: f64, duration: f64) -> Result<String, String> {
    let status = Command::new("ffmpeg")
        .args([
            "-y",
            "-ss",
            &format!("{:.3}", start),
            "-i",
            &input,
            "-t",
            &format!("{:.3}", duration),
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-c:a",
            "aac",
            &output,
        ])
        .status()
        .map_err(|e| format!("Không gọi được ffmpeg trên máy: {}", e))?;
    if status.success() {
        Ok(output)
    } else {
        Err(format!("ffmpeg thoát với mã lỗi {:?}", status.code()))
    }
}

#[tauri::command]
fn get_pc_monitor_snapshot() -> Result<serde_json::Value, String> {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
$os = Get-CimInstance Win32_OperatingSystem
$ramTotal = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
$ramUsed = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB, 1)
$procs = Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 8 | ForEach-Object { @{ name=$_.ProcessName; ram_mb=[math]::Round($_.WorkingSet64/1MB,1); cpu_sec=[math]::Round($_.CPU,1) } }
$disks = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object { @{ name=$_.DeviceID; free_gb=[math]::Round($_.FreeSpace/1GB,1); total_gb=[math]::Round($_.Size/1GB,1) } }
@{ cpu_percent=[int]$cpu; ram_used_gb=$ramUsed; ram_total_gb=$ramTotal; top_processes=$procs; disks=$disks } | ConvertTo-Json -Depth 4 -Compress
"#;
        let out = Command::new("powershell")
            .args(["-NoProfile", "-Command", script])
            .output()
            .map_err(|e| format!("Lỗi đọc thông số Windows: {}", e))?;
        let text = String::from_utf8_lossy(&out.stdout);
        return serde_json::from_str(&text)
            .map_err(|e| format!("Lỗi phân tích JSON thông số: {}", e));
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(serde_json::json!({
            "cpu_percent": 0,
            "ram_used_gb": 0,
            "ram_total_gb": 0,
            "top_processes": [],
            "disks": []
        }))
    }
}

#[tauri::command]
fn extract_zip_native(archive: String, dest: String) -> Result<String, String> {
    let status = Command::new("tar")
        .args(["-xf", &archive, "-C", &dest])
        .status()
        .map_err(|e| format!("Không chạy được tar bản địa: {}", e))?;
    if status.success() {
        Ok(dest)
    } else {
        Err(format!("Giải nén thất bại (mã {:?})", status.code()))
    }
}

#[tauri::command]
fn scan_windows_temp() -> Result<serde_json::Value, String> {
    let dir = env::temp_dir();
    let mut file_count: usize = 0;
    let mut total_bytes: u64 = 0;
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    file_count += 1;
                    total_bytes = total_bytes.saturating_add(meta.len());
                }
            }
        }
    }
    Ok(serde_json::json!({
        "path": dir.to_string_lossy(),
        "file_count": file_count,
        "total_bytes": total_bytes
    }))
}

#[tauri::command]
fn launch_browser_profile(profile_name: String, url: String) -> Result<(), String> {
    let safe: String = profile_name
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '_' })
        .collect();
    let data_dir = env::temp_dir().join(format!("koh_profile_{}", safe));
    let _ = fs::create_dir_all(&data_dir);
    #[cfg(target_os = "windows")]
    {
        let browsers = [
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        ];
        for b in browsers {
            if std::path::Path::new(b).exists() {
                Command::new(b)
                    .arg(format!("--user-data-dir={}", data_dir.to_string_lossy()))
                    .arg(&url)
                    .spawn()
                    .map_err(|e| format!("Không mở được trình duyệt: {}", e))?;
                return Ok(());
            }
        }
    }
    Err("Không tìm thấy trình duyệt Chrome/Edge bản địa".to_string())
}

fn main() {
    let (exe_name, app_id, _) = current_app_context();
    tauri::Builder::default()
        .setup(move |app| {
            if let Some(win) = app.get_webview_window("main") {
                if let Some(ref id) = app_id {
                    let _ = win.set_title(&exe_name);
                    let _ = win.eval(&format!("window.__KOH_STANDALONE_APP__ = {:?};", id));
                } else {
                    let _ = win.set_title("Koh Ecosystem");
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_host_info,
            list_installed_apps,
            launch_exe,
            open_folder,
            scan_media_folder,
            export_video_ffmpeg,
            get_pc_monitor_snapshot,
            extract_zip_native,
            scan_windows_temp,
            launch_browser_profile
        ])
        .run(tauri::generate_context!())
        .expect("Lỗi khởi chạy Koh Ecosystem");
}
