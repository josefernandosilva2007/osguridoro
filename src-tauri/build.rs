fn main() {
    // Recent MinGW ships a second default manifest. Keep the one from Tauri.
    if std::env::var("TARGET").as_deref() == Ok("x86_64-pc-windows-gnu") {
        if let Ok(out) = std::process::Command::new("gcc").arg("-dumpspecs").output() {
            let specs = String::from_utf8_lossy(&out.stdout);
            if let Some(line) = specs.lines().skip_while(|l| *l != "*endfile:").nth(1) {
                let default = "%{!shared:%:if-exists(default-manifest.o%s)}";
                if line.contains(default) {
                    let path = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap())
                        .join("tauri.specs");
                    std::fs::write(
                        &path,
                        format!("*endfile:\n{}\n\n", line.replace(default, "")),
                    )
                    .unwrap();
                    println!("cargo:rustc-link-arg=-specs={}", path.display());
                }
            }
        }
    }
    tauri_build::build()
}
