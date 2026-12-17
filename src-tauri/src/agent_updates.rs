//! Read-only CLI version checks. Never run an installer or a conversation.
use serde::Serialize;
use std::{
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliUpdate {
    id: String,
    label: String,
    current_version: Option<String>,
    latest_version: Option<String>,
    status: &'static str,
    source_url: String,
    updatable: bool,
}

fn package(id: &str) -> Option<&'static str> {
    Some(match id {
        "codex" => "@openai/codex",
        "claude" => "@anthropic-ai/claude-code",
        "gemini" => "@google/gemini-cli",
        "opencode" => "opencode-ai",
        "copilot" => "@github/copilot",
        "qwen" => "@qwen-code/qwen-code",
        _ => return None,
    })
}

// The CLI's own updater, used when it was not installed through npm (for
// example Claude Code's native installer or a Homebrew/standalone build).
// Running `npm install -g` over those fails with EEXIST or installs a second
// copy that PATH never reaches.
fn self_update_args(id: &str) -> Option<&'static [&'static str]> {
    Some(match id {
        "claude" | "codex" | "copilot" | "qwen" => &["update"],
        "opencode" => &["upgrade"],
        _ => return None,
    })
}

fn installed_by_npm(path: &Path, package: &str) -> bool {
    let resolved = path.canonicalize().unwrap_or_else(|_| path.to_path_buf());
    if resolved
        .components()
        .any(|part| part.as_os_str() == "node_modules")
    {
        return true;
    }
    // Windows npm shims (`codex.cmd`) sit next to the global node_modules.
    resolved
        .parent()
        .is_some_and(|dir| dir.join("node_modules").join(package).is_dir())
}

#[cfg(windows)]
fn winget_codex(id: &str, path: &Path) -> bool {
    if id != "codex" {
        return false;
    }
    // find_executable resolves the WinGet Links symlink to its portable package.
    let Some(package) = path.parent() else {
        return false;
    };
    package.file_name().is_some_and(|name| {
        name.eq_ignore_ascii_case("OpenAI.Codex_Microsoft.Winget.Source_8wekyb3d8bbwe")
    }) && package
        .parent()
        .and_then(Path::file_name)
        .is_some_and(|name| name.eq_ignore_ascii_case("Packages"))
        && package
            .parent()
            .and_then(Path::parent)
            .and_then(Path::file_name)
            .is_some_and(|name| name.eq_ignore_ascii_case("WinGet"))
        && path
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("exe"))
}

#[cfg(windows)]
fn winget_command(action: &str) -> Result<(PathBuf, Vec<String>), String> {
    let exe = crate::agent::find_executable("winget.exe")
        .ok_or_else(|| "找不到 WinGet，請確認已安裝應用程式安裝程式。".to_string())?;
    let mut args = vec![
        action,
        "--id",
        "OpenAI.Codex",
        "--exact",
        "--source",
        "winget",
        "--disable-interactivity",
    ];
    if action == "show" {
        args.push("--versions");
    }
    Ok((exe, args.into_iter().map(String::from).collect()))
}

#[cfg(windows)]
fn winget_version(output: &str) -> Option<[u64; 3]> {
    output.lines().filter_map(|line| version(line.trim())).max()
}

#[cfg(windows)]
async fn winget_latest() -> Option<[u64; 3]> {
    let (exe, args) = winget_command("show").ok()?;
    let mut command = tokio::process::Command::new(exe);
    command
        .args(args)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(0x08000000)
        .kill_on_drop(true);
    let output = tokio::time::timeout(Duration::from_secs(20), command.output())
        .await
        .ok()?
        .ok()?;
    if !output.status.success() {
        return None;
    }
    winget_version(&String::from_utf8_lossy(&output.stdout))
}

/// Program and arguments that update this CLI the same way it was installed.
fn update_command(id: &str, installed: Option<&Path>) -> Result<(PathBuf, Vec<String>), String> {
    let definition = crate::agent::install_definition(id);
    let npm = || -> Result<(PathBuf, Vec<String>), String> {
        let executable = definition
            .executable
            .as_deref()
            .ok_or_else(|| "此助理未提供直接更新指令，請參閱官方說明。".to_string())?;
        let path = crate::agent::find_executable(executable)
            .ok_or_else(|| format!("找不到執行檔 {executable}，無法執行更新。"))?;
        Ok((path, definition.arguments.clone()))
    };
    let (Some(path), Some(package)) = (installed, package(id)) else {
        return npm();
    };
    #[cfg(windows)]
    if winget_codex(id, path) {
        return winget_command("upgrade");
    }
    if installed_by_npm(path, package) {
        return npm();
    }
    match self_update_args(id) {
        Some(args) => Ok((
            path.to_path_buf(),
            args.iter().map(|arg| arg.to_string()).collect(),
        )),
        None => Err(format!(
            "這個助理不是用 npm 安裝的，請用原本的安裝方式更新：{}",
            definition.source_url
        )),
    }
}

// Accept only stable three-part versions. Preview/nightly builds must not be
// mistaken for an old stable release or silently downgraded.
fn version(text: &str) -> Option<[u64; 3]> {
    let mut parts = text.strip_prefix('v').unwrap_or(text).split('.');
    let result = [
        parts.next()?.parse().ok()?,
        parts.next()?.parse().ok()?,
        parts.next()?.parse().ok()?,
    ];
    parts.next().is_none().then_some(result)
}

fn output_version(text: &str) -> Option<String> {
    text.split_whitespace()
        .find(|word| version(word).is_some())
        .map(|word| word.trim_start_matches('v').to_string())
}

async fn installed_version(path: &Path) -> Option<String> {
    let (program, args) = crate::agent::launch_parts(path);
    let mut command = tokio::process::Command::new(program);
    command
        .args(args)
        .arg("--version")
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let output = tokio::time::timeout(Duration::from_secs(8), command.output())
        .await
        .ok()?
        .ok()?;
    if !output.status.success() {
        return None;
    }
    output_version(&String::from_utf8_lossy(&output.stdout))
}

pub async fn check() -> Result<Vec<CliUpdate>, String> {
    let catalog = tauri::async_runtime::spawn_blocking(crate::agent::catalog)
        .await
        .map_err(|_| "Cannot inspect installed CLIs.".to_string())?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "Cannot create the CLI update client.".to_string())?;
    let mut tasks = tokio::task::JoinSet::new();
    for definition in catalog.into_iter().filter(|item| item.installed) {
        let client = client.clone();
        tasks.spawn(async move {
            let updatable = update_command(
                &definition.id,
                definition.installed_path.as_deref().map(Path::new),
            )
            .is_ok();
            let mut result = CliUpdate {
                id: definition.id.clone(),
                label: definition.label,
                current_version: None,
                latest_version: None,
                status: "manual",
                source_url: definition.install.source_url,
                updatable,
            };
            let Some(package) = package(&definition.id) else {
                return result;
            };
            result.status = "error";
            let Some(path) = definition.installed_path else {
                return result;
            };
            result.current_version = installed_version(Path::new(&path)).await;
            let Some(current) = result.current_version.as_deref().and_then(version) else {
                return result;
            };
            #[cfg(windows)]
            if winget_codex(&definition.id, Path::new(&path)) {
                if let Some(latest @ [major, minor, patch]) = winget_latest().await {
                    result.latest_version = Some(format!("{major}.{minor}.{patch}"));
                    result.status = if latest > current {
                        "available"
                    } else {
                        "current"
                    };
                }
                return result;
            }
            // Fixed public package names only; no account data or local paths
            // are sent to the registry, and no npm configuration is read.
            let response = client
                .get(format!("https://registry.npmjs.org/{package}/latest"))
                .send()
                .await;
            let Ok(response) = response.and_then(reqwest::Response::error_for_status) else {
                return result;
            };
            let Ok(body) = response.json::<serde_json::Value>().await else {
                return result;
            };
            let Some(latest_text) = body["version"].as_str() else {
                return result;
            };
            let Some(latest) = version(latest_text) else {
                return result;
            };
            result.latest_version = Some(latest_text.to_string());
            result.status = if latest > current {
                "available"
            } else {
                "current"
            };
            result
        });
    }
    let mut results = Vec::new();
    while let Some(result) = tasks.join_next().await {
        results.push(result.map_err(|_| "A CLI update check could not finish.".to_string())?);
    }
    results.sort_by(|a, b| a.label.cmp(&b.label));
    Ok(results)
}

fn program_display(path: &Path, arguments: &[String]) -> String {
    let name = path
        .file_stem()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    std::iter::once(name)
        .chain(arguments.iter().cloned())
        .collect::<Vec<_>>()
        .join(" ")
}

/// npm prints dozens of log lines on failure; keep the tail and, for the
/// common permission error, say what to do instead of only what broke.
fn failure_message(detail: &str, command: &str) -> String {
    let lines: Vec<&str> = detail.lines().collect();
    let tail = lines[lines.len().saturating_sub(8)..].join("\n");
    if detail.lines().any(|line| {
        let line = line.trim().to_ascii_lowercase();
        line.contains("npm error 'node'") || line.contains("'node' is not recognized")
    }) {
        format!("更新失敗：安裝腳本找不到 Node.js。請確認 Node.js 已安裝，並檢查 Windows PATH 是否過長。\n{tail}")
    } else if detail.lines().any(|line| {
        let line = line.trim().to_ascii_uppercase();
        !line.contains("WARN CLEANUP")
            && ((line.starts_with("NPM ERROR")
                && (line.contains("EACCES") || line.contains("EPERM")))
                || line.starts_with("EACCES:")
                || line.starts_with("EPERM:"))
    }) {
        let elevate = if cfg!(windows) {
            "以系統管理員身分開啟終端機"
        } else {
            "在終端機用 sudo"
        };
        format!("更新失敗：沒有權限寫入安裝目錄。請{elevate}執行 {command}\n{tail}")
    } else {
        format!("更新失敗: {tail}")
    }
}

// cmd.exe cannot expand an oversized PATH even though CreateProcess and
// PowerShell can. npm uses cmd.exe for lifecycle scripts, so compact only
// this npm child's PATH; never change the user's environment or the CLI's
// interactive sessions. Keep relative/unexpanded entries and ordering.
#[cfg(windows)]
fn npm_script_path(path: &std::ffi::OsStr, limit: usize) -> Result<std::ffi::OsString, String> {
    use std::os::windows::ffi::OsStrExt;
    if path.encode_wide().count() <= limit {
        return Ok(path.to_owned());
    }
    let mut seen = std::collections::HashSet::new();
    let paths: Vec<_> = std::env::split_paths(path)
        .filter(|entry| {
            let text = entry.as_os_str().to_string_lossy();
            // Keep UNC paths without probing a potentially unavailable host.
            // Preserve inaccessible entries too: only discard confirmed missing
            // local directories, never infer that an access error means absent.
            if entry.is_absolute()
                && !text.contains('%')
                && !text.starts_with(r"\\")
                && matches!(std::fs::metadata(entry), Err(error) if error.kind() == std::io::ErrorKind::NotFound)
            {
                return false;
            }
            seen.insert(text.to_lowercase())
        })
        .collect();
    let compact =
        std::env::join_paths(paths).map_err(|_| "無法準備 npm 更新環境的 PATH。".to_string())?;
    if compact.encode_wide().count() > limit {
        return Err("Windows PATH 過長，npm 安裝腳本無法啟動。請整理 PATH 後再更新。".into());
    }
    Ok(compact)
}

pub async fn update(id: &str) -> Result<String, String> {
    let owned_id = id.to_string();
    let (exe_path, arguments) = tauri::async_runtime::spawn_blocking(move || {
        let installed = crate::agent::catalog()
            .into_iter()
            .find(|item| item.id == owned_id)
            .and_then(|item| item.installed_path);
        update_command(&owned_id, installed.as_deref().map(Path::new))
    })
    .await
    .map_err(|_| "無法檢查已安裝的助理。".to_string())??;
    let (program, prefix_args) = crate::agent::launch_parts(&exe_path);
    let mut command = tokio::process::Command::new(program);
    #[cfg(windows)]
    if exe_path
        .file_stem()
        .is_some_and(|name| name.eq_ignore_ascii_case("npm"))
    {
        if let Some(path) = std::env::var_os("PATH") {
            // Leave headroom for npm's per-package node_modules/.bin entries.
            command.env("PATH", npm_script_path(&path, 7000)?);
        }
    }
    command
        .args(prefix_args)
        .args(&arguments)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let output = tokio::time::timeout(Duration::from_secs(180), command.output())
        .await
        .map_err(|_| "更新執行逾時，請檢查網路連線或稍後再試。".to_string())?
        .map_err(|err| format!("無法啟動更新程序: {err}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        let detail = if !stderr.trim().is_empty() {
            stderr.trim().to_string()
        } else if !stdout.trim().is_empty() {
            stdout.trim().to_string()
        } else {
            format!("退出代碼: {:?}", output.status.code())
        };
        return Err(failure_message(
            &detail,
            &program_display(&exe_path, &arguments),
        ));
    }
    Ok(format!("{id} 更新成功"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(windows)]
    #[test]
    fn winget_codex_uses_its_own_stable_channel() {
        let exe = Path::new(
            r"C:\WinGet\Packages\OpenAI.Codex_Microsoft.Winget.Source_8wekyb3d8bbwe\codex-x86_64-pc-windows-msvc.exe",
        );
        assert!(winget_codex("codex", exe));
        assert!(!winget_codex("claude", exe));
        assert!(!winget_codex("codex", Path::new(r"C:\npm\codex.cmd")));
        assert!(!winget_codex(
            "codex",
            Path::new(r"C:\WindowsApps\OpenAI.Codex\codex.exe")
        ));
        assert_eq!(
            winget_version(
                "Codex CLI [OpenAI.Codex]\r\n版本\r\n---\r\n0.9.0\r\n0.11.0-beta\r\n0.10.0\r\n"
            ),
            Some([0, 10, 0])
        );
        assert_eq!(winget_version("error 1.2.3"), None);
    }

    #[test]
    fn parses_real_cli_output_without_treating_previews_as_stable() {
        assert_eq!(
            output_version("codex-cli 0.114.0\n"),
            Some("0.114.0".into())
        );
        assert_eq!(output_version("2.1.3 (Claude Code)"), Some("2.1.3".into()));
        assert_eq!(output_version("v1.2.3"), Some("1.2.3".into()));
        assert_eq!(output_version("0.114.0-alpha.2"), None);
        assert_eq!(output_version("failed to launch"), None);
        assert!(version("1.10.0") > version("1.9.9"));
        assert_eq!(version("1.2.3.4"), None);
    }

    #[test]
    fn only_reviewed_packages_use_registry_checks() {
        assert_eq!(package("codex"), Some("@openai/codex"));
        assert_eq!(package("droid"), None);
        assert_eq!(package("custom"), None);
    }

    #[test]
    fn native_installs_use_their_own_updater_instead_of_npm() {
        let root = std::env::temp_dir().join(format!("lt-update-{}", std::process::id()));
        let native = root
            .join("share")
            .join("claude")
            .join("versions")
            .join("2.1.0");
        let npm_bin = root
            .join("lib")
            .join("node_modules")
            .join("@openai")
            .join("codex")
            .join("bin");
        let shim_dir = root.join("npm");
        std::fs::create_dir_all(native.parent().unwrap()).unwrap();
        std::fs::create_dir_all(&npm_bin).unwrap();
        std::fs::create_dir_all(shim_dir.join("node_modules").join("@openai").join("codex"))
            .unwrap();
        std::fs::write(&native, "").unwrap();
        std::fs::write(npm_bin.join("codex.js"), "").unwrap();
        std::fs::write(shim_dir.join("codex.cmd"), "").unwrap();

        assert!(!installed_by_npm(&native, "@anthropic-ai/claude-code"));
        assert!(installed_by_npm(&npm_bin.join("codex.js"), "@openai/codex"));
        assert!(installed_by_npm(
            &shim_dir.join("codex.cmd"),
            "@openai/codex"
        ));

        let (program, args) = update_command("claude", Some(&native)).unwrap();
        assert_eq!(program, native);
        assert_eq!(args, ["update"]);
        let error = update_command("gemini", Some(&native)).unwrap_err();
        assert!(error.contains("npm"));

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn permission_errors_say_how_to_retry_and_keep_only_the_tail() {
        let log = (1..=20)
            .map(|line| format!("npm error line {line}"))
            .chain(["npm error code EACCES".to_string()])
            .collect::<Vec<_>>()
            .join("\n");
        let message = failure_message(&log, "npm install -g @openai/codex");
        assert!(message.contains("npm install -g @openai/codex"));
        assert!(message.contains("EACCES"));
        assert!(!message.contains("line 1\n"));
        assert_eq!(failure_message("boom", "codex update"), "更新失敗: boom");
        let cleanup_failure =
            "npm warn cleanup Error: EPERM\nnpm error command failed\nnpm error 'node' not found";
        let message = failure_message(cleanup_failure, "npm install -g x");
        assert!(message.contains("找不到 Node.js"));
        assert!(!message.contains("沒有權限寫入"));
        assert_eq!(
            program_display(
                Path::new("/usr/bin/npm"),
                &["install".into(), "-g".into(), "x".into()]
            ),
            "npm install -g x"
        );
    }

    #[cfg(windows)]
    #[test]
    fn oversized_npm_path_preserves_existing_order_and_is_bounded() {
        let root = std::env::temp_dir();
        let missing = root.join("lattice-update-missing-path-test");
        let relative = PathBuf::from("relative-bin");
        let path = std::env::join_paths([&root, &missing, &root, &relative]).unwrap();
        let unchanged = npm_script_path(&path, 7000).unwrap();
        assert_eq!(unchanged, path);
        let compact = npm_script_path(&path, path.len() - 1).unwrap();
        assert_eq!(
            std::env::split_paths(&compact).collect::<Vec<_>>(),
            vec![root, relative]
        );
        assert!(npm_script_path(&path, 1).is_err());
    }

    #[tokio::test]
    async fn update_rejects_unsupported_or_unknown_cli() {
        assert!(update("unknown-cli").await.is_err());
    }
}
