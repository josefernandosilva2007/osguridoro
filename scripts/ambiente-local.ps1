# Ative com dot sourcing na cópia original do projeto.
$buildRoot = 'D:\osGuridoro-build'
if (!(Test-Path "$buildRoot\cargo\bin\cargo.exe") -or !(Test-Path "$buildRoot\mingw64\bin\gcc.exe")) {
    throw "Ambiente isolado ausente. Use os pré-requisitos do README."
}
$env:TEMP = $env:TMP = $buildRoot
$env:RUSTUP_HOME = "$buildRoot\rustup"
$env:CARGO_HOME = "$buildRoot\cargo"
$env:CARGO_TARGET_DIR = "$buildRoot\target"
$env:npm_config_cache = "$buildRoot\cache"
$env:Path = "$env:CARGO_HOME\bin;$buildRoot\mingw64\bin;$env:Path"
