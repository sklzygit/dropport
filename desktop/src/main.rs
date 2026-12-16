use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
fn probe(window: tauri::WebviewWindow, x: f64, y: f64) {
    if !std::env::args().any(|a| a == "--smoke") {
        return;
    }
    let data = serde_json::json!({"position":{"x":x,"y":y},"paths":["/demo/example.png","/demo/skip.txt"]});
    for event in ["tauri://drag-enter", "tauri://drag-drop"] {
        window.emit_to("main", event, &data).unwrap();
    }
}

#[tauri::command]
fn passed(app: tauri::AppHandle) {
    if std::env::args().any(|a| a == "--smoke") {
        println!("DropPort native routing passed");
        app.exit(0);
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![probe, passed])
        .setup(|app| {
            let smoke = std::env::args().any(|a| a == "--smoke");
            let url = if smoke {
                "index.html?smoke"
            } else {
                "index.html"
            };
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App(url.into()))
                .title("DropPort")
                .inner_size(1050., 760.)
                .visible(!smoke)
                .build()?;
            if smoke {
                let handle = app.app_handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(20));
                    eprintln!("DropPort smoke timeout");
                    handle.exit(1);
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Tauri failed");
}
