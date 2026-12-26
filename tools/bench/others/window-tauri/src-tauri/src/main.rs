// The small window in Tauri: the same page as in Electron, shown by the browser that Windows brings along.
#![windows_subsystem = "windows"]

use tauri::{WebviewUrl, WebviewWindowBuilder};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // Its own folder, so that nothing of the person at this computer is read or changed
            let data = std::env::current_exe()?.with_file_name("data");
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Small window")
                .inner_size(900.0, 600.0)
                .data_directory(data)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the window cannot open");
}
