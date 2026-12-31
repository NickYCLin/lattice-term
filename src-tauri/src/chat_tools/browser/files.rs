use super::peer::Peer;
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{
    io::{Read, Write},
    path::Path,
    sync::OnceLock,
};
use tauri_plugin_dialog::DialogExt;

pub(crate) static APP: OnceLock<tauri::AppHandle> = OnceLock::new();
static PICKER: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
const LIMIT: usize = 4 * 1024 * 1024;
const CHANGED: &str = "分頁或檔案目標已變更，請重新確認。";
const INVALID: &str = "僅支援 4 MiB 內的 TXT、CSV、JSON、PDF、PNG、JPEG 檔案。";

fn mime(name: &str) -> Result<&'static str, String> {
    if name.len() > 180
        || name.starts_with('.')
        || name.ends_with([' ', '.'])
        || name.contains(['/', '\\', ':', '<', '>', '"', '|', '?', '*'])
        || name.chars().any(char::is_control)
    {
        return Err(INVALID.into());
    }
    let stem = name
        .split('.')
        .next()
        .unwrap_or_default()
        .trim()
        .to_ascii_uppercase();
    if matches!(
        stem.as_str(),
        "CON" | "NUL" | "AUX" | "PRN" | "CONIN$" | "CONOUT$"
    ) || ["COM", "LPT"].iter().any(|prefix| {
        stem.strip_prefix(prefix).is_some_and(|suffix| {
            suffix.len() == 1 && suffix.bytes().all(|byte| byte.is_ascii_digit())
        })
    }) {
        return Err(INVALID.into());
    }
    match name
        .rsplit_once('.')
        .map(|(_, extension)| extension.to_ascii_lowercase())
        .as_deref()
    {
        Some("txt") => Ok("text/plain"),
        Some("csv") => Ok("text/csv"),
        Some("json") => Ok("application/json"),
        Some("pdf") => Ok("application/pdf"),
        Some("png") => Ok("image/png"),
        Some("jpg" | "jpeg") => Ok("image/jpeg"),
        _ => Err(INVALID.into()),
    }
}

fn validate(kind: &str, bytes: &[u8]) -> Result<(), String> {
    if bytes.is_empty()
        || bytes.len() > LIMIT
        || !match kind {
            "image/png" => bytes.starts_with(b"\x89PNG\r\n\x1a\n"),
            "image/jpeg" => bytes.starts_with(&[255, 216, 255]),
            "application/pdf" => bytes.starts_with(b"%PDF-"),
            _ => std::str::from_utf8(bytes).is_ok() && !bytes.contains(&0),
        }
    {
        return Err(INVALID.into());
    }
    Ok(())
}

fn leaf(path: &Path) -> Result<&str, String> {
    if !path.is_absolute()
        || path
            .components()
            .any(|part| matches!(part, std::path::Component::ParentDir))
    {
        return Err(INVALID.into());
    }
    #[cfg(windows)]
    if !matches!(path.components().next(),Some(std::path::Component::Prefix(prefix)) if matches!(prefix.kind(),std::path::Prefix::Disk(_)))
    {
        return Err(INVALID.into());
    }
    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or(INVALID)?;
    mime(name)?;
    for parent in path.ancestors().skip(1) {
        let meta = parent.symlink_metadata().map_err(|_| INVALID)?;
        if !meta.is_dir() || linked(&meta) {
            return Err(INVALID.into());
        }
    }
    Ok(name)
}
fn linked(meta: &std::fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    meta.is_symlink()
}
fn read_upload(path: &Path) -> Result<Value, String> {
    let name = leaf(path)?;
    let kind = mime(name)?;
    let meta = path.symlink_metadata().map_err(|_| INVALID)?;
    if !meta.is_file() || linked(&meta) || meta.len() > LIMIT as u64 {
        return Err(INVALID.into());
    }
    let mut bytes = Vec::new();
    std::fs::File::open(path)
        .and_then(|file| file.take(LIMIT as u64 + 1).read_to_end(&mut bytes))
        .map_err(|_| INVALID)?;
    validate(kind, &bytes)?;
    Ok(json!({"name":name,"kind":kind,"data":STANDARD.encode(bytes)}))
}
fn save(path: &Path, encoded: &str) -> Result<usize, String> {
    let kind = mime(leaf(path)?)?;
    if encoded.len() > LIMIT.div_ceil(3) * 4 {
        return Err(INVALID.into());
    }
    let bytes = STANDARD.decode(encoded).map_err(|_| INVALID)?;
    validate(kind, &bytes)?;
    let error = "無法儲存，請選擇新的檔名與可寫入的資料夾。";
    let mut temp =
        tempfile::NamedTempFile::new_in(path.parent().ok_or(error)?).map_err(|_| error)?;
    temp.write_all(&bytes)
        .and_then(|_| temp.as_file().sync_all())
        .map_err(|_| error)?;
    temp.persist_noclobber(path).map_err(|_| error)?;
    Ok(bytes.len())
}

const SCRIPT: &str = include_str!("files.js");

pub(super) async fn step(
    peer: &Peer,
    args: &Value,
    expected: Option<&Value>,
    upload: Option<&Value>,
) -> Result<Value, String> {
    let tree = peer.send("Page.getFrameTree", json!({})).await?;
    let frame = &tree["frameTree"]["frame"];
    let full_url = format!(
        "{}{}",
        super::http_url(frame)?,
        frame["urlFragment"].as_str().unwrap_or_default()
    );
    let url = full_url.as_str();
    let loader = frame["loaderId"]
        .as_str()
        .filter(|id| !id.is_empty())
        .ok_or(CHANGED)?;
    if expected.is_some_and(|prior| prior["loader"] != loader || prior["url"] != url) {
        return Err(CHANGED.into());
    }
    let world = peer
        .send(
            "Page.createIsolatedWorld",
            json!({"frameId":frame["id"],"worldName":"LatticeTerm file selection"}),
        )
        .await?;
    let context = world["executionContextId"].as_u64().ok_or(CHANGED)?;
    let input = json!({"index":args["index"],"url":url,"action":args["action"],"expected":expected,"upload":upload,"limit":LIMIT});
    let params = json!({
        "expression":format!("({SCRIPT})({input})"),
        "contextId":context,"returnByValue":true,"awaitPromise":true
    });
    let result = peer
        .send("Runtime.evaluate", params)
        .await
        .map_err(|_| CHANGED)?;
    let value = &result["result"]["value"];
    if expected.is_none() {
        let link = value
            .as_str()
            .ok_or("請選擇檔案輸入欄位或同來源下載連結。")?;
        let parsed = reqwest::Url::parse(url).map_err(|_| CHANGED)?;
        let destination = reqwest::Url::parse(link).map_err(|_| CHANGED)?;
        if parsed.origin() != destination.origin()
            || link.len() > 4096
            || !destination.username().is_empty()
            || destination.password().is_some()
        {
            return Err(CHANGED.into());
        }
        return Ok(
            json!({"url":url,"loader":loader,"link":link,"origin":parsed.origin().ascii_serialization()}),
        );
    }
    if value.is_null() {
        return Err("檔案操作未確認，請檢查網頁、檔案大小及連結，不要自動重試。".into());
    }
    Ok(value.clone())
}

async fn on_tab(
    id: &str,
    args: &Value,
    expected: Option<&Value>,
    upload: Option<&Value>,
) -> Result<Value, String> {
    if args["mode"] != "embedded" {
        return super::routes::file_step(id, args, expected, upload).await;
    }
    if super::routes::status(id).await["active"] != "embedded" {
        return Err(CHANGED.into());
    }
    let slot = super::existing(id).await.ok_or(CHANGED)?;
    let guard = super::lock_slot(id, &slot).await.map_err(|_| CHANGED)?;
    let browser = guard.as_ref().ok_or(CHANGED)?;
    let tab = args["tabId"].as_str().ok_or(CHANGED)?;
    let page = super::selected_page(&super::targets(browser.port).await?, Some(tab))?;
    if !super::routes::shareable(&page) {
        return Err(CHANGED.into());
    }
    let mut peer = Peer::connect(None, &json!({"mode":"local","port":browser.port})).await?;
    peer.attach(tab).await?;
    step(&peer, args, expected, upload).await
}

pub(crate) async fn run(
    id: &str,
    action: &str,
    args: Value,
    permission: tokio::sync::watch::Receiver<bool>,
) -> Result<Value, String> {
    if args.as_object().is_none_or(|object| object.len() != 3) {
        return Err(CHANGED.into());
    }
    let app = APP.get().ok_or("桌面尚未就緒。")?;
    let mode = args["mode"].as_str().ok_or(CHANGED)?;
    let tab = args["tabId"].as_str().ok_or(CHANGED)?;
    let index = args["index"]
        .as_u64()
        .filter(|index| *index < 200)
        .ok_or(CHANGED)?;
    if !matches!(mode, "local" | "remote" | "sandbox" | "embedded")
        || tab.len() != 32
        || !tab.bytes().all(|byte| byte.is_ascii_hexdigit())
    {
        return Err(CHANGED.into());
    }
    let args = json!({"mode":mode,"tabId":tab,"index":index,"action":action});
    let guard = PICKER.try_lock().map_err(|_| "已有檔案操作等待確認。")?;
    let expected = on_tab(id, &args, None, None).await?;
    let origin = expected["origin"].as_str().ok_or(CHANGED)?;
    let uploading = action == "upload";
    let purpose = if uploading {
        "選取的檔案會交給此網站，網站可能立即上傳。"
    } else {
        "將讀取同網站的連結，另存為新檔，不覆寫現有檔案。"
    };
    let prompt =
        format!("{origin}\n{mode} · {tab} · DOM #{index}\n{purpose}\n{INVALID}\n是否繼續？");
    let consent = permission.clone();
    let selection = tokio::task::spawn_blocking(move || {
        let _guard = guard;
        if !app
            .dialog()
            .message(prompt)
            .title("LatticeTerm 瀏覽器檔案操作")
            .buttons(tauri_plugin_dialog::MessageDialogButtons::YesNo)
            .blocking_show()
            || consent.has_changed().unwrap_or(true)
        {
            return None;
        }
        let picker = app.dialog().file().add_filter(
            "4 MiB",
            &["txt", "csv", "json", "pdf", "png", "jpg", "jpeg"],
        );
        let file = if uploading {
            picker
                .set_title("選取要交給網站的檔案")
                .blocking_pick_file()
        } else {
            picker
                .set_title("另存新檔（請輸入副檔名）")
                .blocking_save_file()
        };
        file?.into_path().ok()
    })
    .await
    .map_err(|_| "無法選擇檔案。")?
    .ok_or("已取消檔案操作。")?;
    if permission.has_changed().unwrap_or(true) {
        return Err(CHANGED.into());
    }
    if uploading {
        let data = tokio::task::spawn_blocking(move || read_upload(&selection))
            .await
            .map_err(|_| INVALID)??;
        if permission.has_changed().unwrap_or(true) {
            return Err(CHANGED.into());
        }
        let result = on_tab(id, &args, Some(&expected), Some(&data)).await?;
        if result != true {
            return Err(CHANGED.into());
        }
        Ok(json!({"selected":true}))
    } else {
        leaf(&selection)?;
        if selection.try_exists().unwrap_or(true) {
            return Err("目的檔案已存在或無法存取。".into());
        }
        let result = on_tab(id, &args, Some(&expected), None).await?;
        if permission.has_changed().unwrap_or(true) {
            return Err(CHANGED.into());
        }
        let bytes = save(&selection, result.as_str().ok_or(INVALID)?)?;
        Ok(json!({"saved":true,"bytes":bytes}))
    }
}

#[cfg(test)]
mod tests {
    use super::super::{action, cdp, close, existing, fixture_server, lock_slot, routes, targets};
    use super::*;

    #[test]
    fn selected_files_are_bounded_and_never_overwritten() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("範例.txt");
        assert_eq!(save(&path, "YWJj").unwrap(), 3);
        assert!(save(&path, "eHl6").is_err());
        assert_eq!(
            read_upload(&path).unwrap(),
            json!({"name":"範例.txt","kind":"text/plain","data":"YWJj"})
        );
        for name in [
            "NUL.txt",
            "a/b.txt",
            "CON.log.txt",
            "foo:bar.txt",
            "a.exe",
            ".env.txt",
            "../a.txt",
        ] {
            assert!(mime(name).is_err());
        }
        assert!(save(&directory.path().join("bad.png"), "YWJj").is_err());
        assert!(validate("text/plain", &vec![65; LIMIT + 1]).is_err());
        assert!(save(Path::new("relative.txt"), "YWJj").is_err());
    }

    #[tokio::test]
    #[ignore = "Uses a temporary Chromium profile and loopback fixture"]
    async fn transfer_on_embedded_and_shared_tab() -> Result<(), String> {
        crate::install_rustls_crypto_provider();
        let id = "test-file-transfer";
        let (port, http) = fixture_server().await;
        let result=async {
            let url=format!("http://127.0.0.1:{port}/");
            action(id,"navigate",json!({"url":url})).await?;
            let slot = existing(id).await.unwrap();
            let browser_port = lock_slot(id, &slot).await?.as_ref().unwrap().port;
            let page=targets(browser_port).await?.remove(0);
            let tab=&page["id"];
            for mode in ["embedded","local"] {
                let grant=json!({"mode":mode,"port":browser_port,"tabId":tab,"url":url});
                if mode=="local" {
                    routes::configure(None,id,"discover",&grant).await?;
                    routes::configure(None,id,"attach",&grant).await?;
                }
                let setup=r#"document.body.innerHTML='<input type=file><a href="/demo.txt">get</a><a href="https://example.invalid/">other</a>';document.querySelector('input').onchange=event=>document.title=event.target.files[0].name"#;
                cdp(browser_port,&page,"Runtime.evaluate",json!({"expression":setup})).await?;
                let mut args=json!({"mode":mode,"tabId":tab,"index":0,"action":"upload"});
                let expected=on_tab(id,&args,None,None).await?;
                let data=json!({"name":"demo.txt","kind":"text/plain","data":"YWJj"});
                assert_eq!(on_tab(id,&args,Some(&expected),Some(&data)).await?,true);
                let check=cdp(browser_port,&page,"Runtime.evaluate",json!({"expression":"document.querySelector('input').files[0].text().then(text=>document.title+text)","awaitPromise":true,"returnByValue":true})).await?;
                assert_eq!(check["result"]["value"],"demo.txtabc");
                assert!(on_tab(id,&args,Some(&expected),Some(&data)).await.is_err());
                args["action"]=json!("download");
                args["index"]=json!(2);
                assert!(on_tab(id,&args,None,None).await.is_err());
                args["index"]=json!(1);
                let expected=on_tab(id,&args,None,None).await?;
                let encoded=on_tab(id,&args,Some(&expected),None).await?;
                let bytes=STANDARD.decode(encoded.as_str().unwrap()).unwrap();
                assert!(bytes.starts_with(b"<title>Scoped browser fixture"));
                cdp(browser_port,&page,"Runtime.evaluate",json!({"expression":"document.querySelector('a').href='/changed'"})).await?;
                assert!(on_tab(id,&args,Some(&expected),None).await.is_err());
                let mut stale=expected.clone();
                stale["loader"]=json!("old");
                assert!(on_tab(id,&args,Some(&stale),None).await.is_err());
                if mode=="local" {
                    routes::configure(None,id,"revoke",&grant).await?;
                    assert!(on_tab(id,&args,Some(&expected),None).await.is_err());
                }
            }
            Ok(())
        }.await;
        close(id).await;
        http.abort();
        result
    }
}
