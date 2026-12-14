//! Explicit, revocable access to connections owned by the desktop window.
//!
//! Saved-profile connections delegate to the desktop's normal login and trust
//! checks. No supplied host, credential or host-key approval crosses MCP.
//! A desktop grant is bound to one already trusted live session.
//! Commands and absolute paths stay here; the daemon sees only redacted views.
//! SFTP path checks assume a cooperative trusted server. They are not a chroot
//! and cannot defeat another remote process changing directories between calls.

mod chat;
mod file_queries;
mod fleet;
mod foreground;
pub use chat::{ChatBridge, ChatRequest, DesktopChatAction};
pub use foreground::{DesktopAgentAction, DesktopPromptMode};
#[cfg(test)]
mod loopback_tests;
mod operation_tracking;
mod paths;
mod remote_files;
mod remote_jobs;
mod saved_connect;
mod screen_input;
mod ssh_jobs;
pub(crate) use fleet::intersect_scopes as intersect_fleet_scopes;
#[cfg(windows)]
pub(crate) use fleet::valid_windows_workspace_path;
pub use fleet::{FleetAction, FleetPlatform, FleetWorkspace};
pub(crate) use saved_connect::{connect_from_desktop, ConnectFuture};
pub use screen_input::ScreenAction;

use crate::domain::{ConnectionProfile, Environment, Protocol};
use crate::mcp_screen::{ScreenBackend, ScreenKey};
use crate::sftp::SftpRegistry;
use crate::ssh::SshRegistry;
use base64::Engine as _;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::{watch, Semaphore};

const MAX_GRANTS: usize = 64;
const MAX_RETIRED: usize = 256;
const MAX_OPERATIONS: usize = 256;
const OPERATION_RETENTION: Duration = Duration::from_secs(15 * 60);
const MAX_CALLS: usize = 8;
/// How long a proposed command waits for a person. Nobody answering is a
/// refusal: the command never reaches the host.
const APPROVAL_TIMEOUT: Duration = Duration::from_secs(120);
/// Enough to see every waiting card at once, few enough that a client
/// cannot bury a real request under a pile of its own.
const MAX_PENDING_APPROVALS: usize = 8;
const MAX_COMMAND_BYTES: usize = 4096;
/// The longest stretch the user may waive the card for, and the ceiling the
/// window's own choice is clamped to.
const MAX_QUIET_MINUTES: u32 = 120;
/// One minute on its own channel, the same ceiling a saved plan may ask for.
const AD_HOC_TIMEOUT_MS: u32 = 60_000;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
pub enum Backend {
    /// An explicitly shared, already running local Agent Fleet PTY.
    DesktopAgent,
    DesktopChat,
    Ssh,
    Sftp,
    /// Screen backends have independent capabilities; RDP may offer a
    /// read-only staging drive but never a shell or arbitrary file access.
    Rdp,
    Vnc,
    /// Remote can also advertise separately authorized command/file channels.
    Remote,
}

impl Backend {
    pub fn is_screen(self) -> bool {
        matches!(self, Self::Rdp | Self::Vnc | Self::Remote)
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Scope {
    Metrics,
    List,
    Exec,
    /// A command the model wrote itself. Every call waits for the person at
    /// the desktop; the grant alone never runs anything.
    Command,
    Upload,
    Download,
    /// One still picture of the shared screen, on request. Never a stream,
    /// and never keyboard or pointer input.
    Screen,
    Input,
    FleetObserve,
    FleetRead,
    FleetControl,
    FleetLaunch,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Scopes {
    #[serde(default)]
    pub metrics: bool,
    #[serde(default)]
    pub list: bool,
    #[serde(default)]
    pub exec: bool,
    #[serde(default)]
    pub command: bool,
    #[serde(default)]
    pub upload: bool,
    #[serde(default)]
    pub download: bool,
    #[serde(default)]
    pub screen: bool,
    #[serde(default)]
    pub input: bool,
    #[serde(default)]
    pub fleet_observe: bool,
    #[serde(default)]
    pub fleet_read: bool,
    #[serde(default)]
    pub fleet_control: bool,
    #[serde(default)]
    pub fleet_launch: bool,
}

impl Scopes {
    pub fn allows(&self, scope: Scope) -> bool {
        match scope {
            Scope::Metrics => self.metrics,
            Scope::List => self.list,
            Scope::Exec => self.exec,
            Scope::Command => self.command,
            Scope::Upload => self.upload,
            Scope::Download => self.download,
            Scope::Screen => self.screen,
            Scope::Input => self.input,
            Scope::FleetObserve => self.fleet_observe,
            Scope::FleetRead => self.fleet_read,
            Scope::FleetControl => self.fleet_control,
            Scope::FleetLaunch => self.fleet_launch,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ExecPlan {
    pub id: String,
    pub label: String,
    pub command: String,
    pub timeout_ms: u32,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RootRequest {
    pub id: String,
    pub label: String,
    pub remote_path: String,
    #[serde(default)]
    pub local_path: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct GrantRequest {
    pub session_id: String,
    pub backend: Backend,
    pub label: String,
    pub scopes: Scopes,
    #[serde(default)]
    pub exec_plans: Vec<ExecPlan>,
    #[serde(default)]
    pub roots: Vec<RootRequest>,
    #[serde(default)]
    pub fleet: Option<FleetWorkspace>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NamedView {
    pub id: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TargetView {
    pub id: String,
    pub label: String,
    pub backend: Backend,
    pub scopes: Scopes,
    pub plans: Vec<NamedView>,
    pub roots: Vec<NamedView>,
    pub connected: bool,
    #[serde(default)]
    pub command_shells: Vec<lattice_remote::command_protocol::CommandShell>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum TransferDirection {
    Upload,
    Download,
}

pub(crate) const MAX_BATCH_UPLOAD_FILES: usize = 64;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BatchUploadFile {
    local_path: String,
    remote_path: String,
}

/// The most entries the connection book will describe in one reply, so a
/// large book cannot turn one call into an unbounded payload.
const MAX_BOOK_ENTRIES: usize = 500;

/// One entry of the connection book as an external client may see it.
///
/// Deliberately without hostname, account, port, device identity or relay
/// address: naming the places this person works is enough to ask for one by
/// name; opening one delegates to the desktop's saved login and trust checks.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SavedConnectionView {
    pub id: String,
    pub name: String,
    pub protocol: Protocol,
    pub group: String,
    pub tags: Vec<String>,
    pub environment: Environment,
    pub favorite: bool,
    /// A session for this entry is open, so the remote tools can act on it.
    pub connected: bool,
    /// The grant to use while that session lasts; absent when not connected.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub jump_profile_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub jump_name: Option<String>,
}

/// Reads the saved connection book. The desktop implements this over its own
/// profile storage; headless builds and tests leave it unset, which reports
/// the book as unavailable rather than as an empty book.
pub trait ConnectionBook: Send + Sync {
    fn profiles(&self) -> Vec<ConnectionProfile>;
    fn database(&self, _action: crate::database::DatabaseAction) -> CredentialReadFuture {
        Box::pin(async { Err(ServiceError::unavailable()) })
    }
    fn read_credential(&self, _profile_id: String) -> CredentialReadFuture {
        Box::pin(async { Err(ServiceError::credential_unavailable()) })
    }
    fn connect(&self, _profile: ConnectionProfile) -> ConnectFuture {
        Box::pin(async { Err(ServiceError::unavailable()) })
    }
}

#[cfg(test)]
mod database_tests;

pub type CredentialReadFuture =
    std::pin::Pin<Box<dyn std::future::Future<Output = Result<Value, ServiceError>> + Send>>;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum DesktopOperation {
    ListConnections,
    ListSavedConnections,
    Database {
        action: crate::database::DatabaseAction,
    },
    ReadSavedCredential {
        profile_id: String,
    },
    DesktopChat {
        target_id: String,
        action: DesktopChatAction,
    },
    DesktopAgent {
        target_id: String,
        action: DesktopAgentAction,
    },
    ConnectSaved {
        profile_id: String,
        request_id: String,
    },
    Fleet {
        target_id: String,
        action: FleetAction,
    },
    GetMetrics {
        target_id: String,
    },
    CaptureScreen {
        target_id: String,
    },
    ScreenInput {
        target_id: String,
        snapshot_id: String,
        frame_id: u64,
        action: ScreenAction,
        request_id: String,
    },
    ListDirectory {
        target_id: String,
        root_id: String,
        path: String,
    },
    ReadText {
        target_id: String,
        root_id: String,
        path: String,
        #[serde(default)]
        offset: u64,
        #[serde(default = "file_queries::default_page_bytes")]
        max_bytes: u32,
        expected_sha256: Option<String>,
    },
    FindFiles {
        target_id: String,
        root_id: String,
        #[serde(default)]
        path: String,
        name_contains: String,
        #[serde(default = "file_queries::default_depth")]
        max_depth: u8,
        #[serde(default = "file_queries::default_matches")]
        max_results: u16,
    },
    Exec {
        target_id: String,
        plan_id: String,
        request_id: String,
    },
    ExecCommand {
        target_id: String,
        command: String,
        request_id: String,
    },
    ExecSudo {
        target_id: String,
        argv: Vec<String>,
        request_id: String,
    },
    RemoteCommand {
        target_id: String,
        shell: lattice_remote::command_protocol::CommandShell,
        command: String,
        directory: String,
        request_id: String,
    },
    RemoteFileTransfer {
        target_id: String,
        direction: TransferDirection,
        local_path: String,
        remote_path: String,
        request_id: String,
    },
    RdpStageFile {
        target_id: String,
        local_path: String,
        name: String,
        request_id: String,
    },
    Transfer {
        target_id: String,
        root_id: String,
        direction: TransferDirection,
        local_path: String,
        remote_path: String,
        request_id: String,
    },
    UploadBatch {
        target_id: String,
        root_id: String,
        files: Vec<BatchUploadFile>,
        request_id: String,
    },
    Cancel {
        target_id: String,
        operation_id: String,
        request_id: String,
    },
    OperationStatus {
        target_id: String,
        operation_id: String,
    },
    ListOperations {
        target_id: String,
    },
}

impl DesktopOperation {
    /// Every operation this build understands, by its wire `type`. The
    /// background service announces its own list when a client greets it,
    /// because a service started before an upgrade closes the connection on
    /// an operation it cannot parse.
    pub const KINDS: &'static [&'static str] = &[
        "desktopAgent",
        "desktopChat",
        "listConnections",
        "listSavedConnections",
        "database",
        "readSavedCredential",
        "connectSaved",
        "fleet",
        "getMetrics",
        "captureScreen",
        "screenInput",
        "listDirectory",
        "readText",
        "findFiles",
        "exec",
        "execCommand",
        "execSudo",
        "remoteCommand",
        "remoteFileTransfer",
        "rdpStageFile",
        "transfer",
        "uploadBatch",
        "cancel",
        "operationStatus",
        "listOperations",
    ];

    /// What a service on bridge protocol 3 understood before it announced
    /// its list. Operations added since then must be checked, not assumed.
    pub const PROTOCOL_3_KINDS: &'static [&'static str] = &[
        "listConnections",
        "fleet",
        "getMetrics",
        "captureScreen",
        "screenInput",
        "listDirectory",
        "exec",
        "transfer",
        "cancel",
        "operationStatus",
    ];

    pub fn kind(&self) -> &'static str {
        match self {
            Self::DesktopAgent { .. } => "desktopAgent",
            Self::DesktopChat { .. } => "desktopChat",
            Self::ListConnections => "listConnections",
            Self::ListSavedConnections => "listSavedConnections",
            Self::Database { .. } => "database",
            Self::ReadSavedCredential { .. } => "readSavedCredential",
            Self::ConnectSaved { .. } => "connectSaved",
            Self::Fleet { .. } => "fleet",
            Self::GetMetrics { .. } => "getMetrics",
            Self::CaptureScreen { .. } => "captureScreen",
            Self::ScreenInput { .. } => "screenInput",
            Self::ListDirectory { .. } => "listDirectory",
            Self::ReadText { .. } => "readText",
            Self::FindFiles { .. } => "findFiles",
            Self::Exec { .. } => "exec",
            Self::ExecCommand { .. } => "execCommand",
            Self::ExecSudo { .. } => "execSudo",
            Self::RemoteCommand { .. } => "remoteCommand",
            Self::RemoteFileTransfer { .. } => "remoteFileTransfer",
            Self::RdpStageFile { .. } => "rdpStageFile",
            Self::Transfer { .. } => "transfer",
            Self::UploadBatch { .. } => "uploadBatch",
            Self::Cancel { .. } => "cancel",
            Self::OperationStatus { .. } => "operationStatus",
            Self::ListOperations { .. } => "listOperations",
        }
    }

    pub fn target_id(&self) -> Option<&str> {
        match self {
            Self::ListConnections
            | Self::Database { .. }
            | Self::ListSavedConnections
            | Self::ReadSavedCredential { .. }
            | Self::ConnectSaved { .. } => None,
            Self::DesktopChat { target_id, .. }
            | Self::DesktopAgent { target_id, .. }
            | Self::Fleet { target_id, .. }
            | Self::GetMetrics { target_id }
            | Self::CaptureScreen { target_id }
            | Self::ScreenInput { target_id, .. }
            | Self::ListDirectory { target_id, .. }
            | Self::ReadText { target_id, .. }
            | Self::FindFiles { target_id, .. }
            | Self::Exec { target_id, .. }
            | Self::ExecCommand { target_id, .. }
            | Self::ExecSudo { target_id, .. }
            | Self::RemoteCommand { target_id, .. }
            | Self::RemoteFileTransfer { target_id, .. }
            | Self::RdpStageFile { target_id, .. }
            | Self::Transfer { target_id, .. }
            | Self::UploadBatch { target_id, .. }
            | Self::Cancel { target_id, .. }
            | Self::ListOperations { target_id }
            | Self::OperationStatus { target_id, .. } => Some(target_id),
        }
    }

    pub fn required_scope(&self) -> Option<Scope> {
        match self {
            Self::DesktopAgent { action, .. } => Some(action.scope()),
            Self::DesktopChat { action, .. } => Some(action.scope()),
            Self::Fleet { action, .. } => Some(action.scope()),
            Self::GetMetrics { .. } => Some(Scope::Metrics),
            Self::CaptureScreen { .. } => Some(Scope::Screen),
            Self::ScreenInput { .. } => Some(Scope::Input),
            Self::ListDirectory { .. } | Self::FindFiles { .. } => Some(Scope::List),
            Self::ReadText { .. } => Some(Scope::Download),
            Self::Exec { .. } => Some(Scope::Exec),
            Self::ExecCommand { .. } | Self::ExecSudo { .. } => Some(Scope::Command),
            Self::RemoteCommand { .. } => Some(Scope::Command),
            Self::RdpStageFile { .. } => Some(Scope::Upload),
            Self::UploadBatch { .. } => Some(Scope::Upload),
            Self::Transfer {
                direction: TransferDirection::Upload,
                ..
            }
            | Self::RemoteFileTransfer {
                direction: TransferDirection::Upload,
                ..
            } => Some(Scope::Upload),
            Self::Transfer {
                direction: TransferDirection::Download,
                ..
            }
            | Self::RemoteFileTransfer {
                direction: TransferDirection::Download,
                ..
            } => Some(Scope::Download),
            // Cancellation/status require ownership of the original operation.
            Self::ListConnections
            | Self::Database { .. }
            | Self::ListSavedConnections
            | Self::ReadSavedCredential { .. }
            | Self::ConnectSaved { .. }
            | Self::Cancel { .. }
            | Self::ListOperations { .. }
            | Self::OperationStatus { .. } => None,
        }
    }

    pub(crate) fn scopes_allow(&self, scopes: &Scopes) -> bool {
        self.required_scope()
            .is_none_or(|scope| scopes.allows(scope))
            && (!matches!(self, Self::UploadBatch { .. }) || scopes.allows(Scope::Download))
    }

    fn request_id(&self) -> Option<&str> {
        match self {
            Self::DesktopAgent { action, .. } => action.request_id(),
            Self::DesktopChat { action, .. } => action.request_id(),
            Self::Fleet { action, .. } => action.request_id(),
            Self::ScreenInput { request_id, .. }
            | Self::ConnectSaved { request_id, .. }
            | Self::Exec { request_id, .. }
            | Self::ExecCommand { request_id, .. }
            | Self::ExecSudo { request_id, .. }
            | Self::RemoteCommand { request_id, .. }
            | Self::RemoteFileTransfer { request_id, .. }
            | Self::RdpStageFile { request_id, .. }
            | Self::Transfer { request_id, .. }
            | Self::UploadBatch { request_id, .. }
            | Self::Cancel { request_id, .. } => Some(request_id),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ServiceError {
    pub code: String,
    pub message: String,
}

impl ServiceError {
    pub(crate) fn credential_unavailable() -> Self {
        Self::new("needs_user_action", "Open this saved connection in LatticeTerm, save its login and enable MCP credential access. Unlock the credential store if needed. No connection attempt is required.")
    }
    pub(crate) fn new(code: &str, message: &str) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
        }
    }

    pub(crate) fn invalid() -> Self {
        Self::new(
            "invalid_request",
            "The operation or approved configuration is invalid.",
        )
    }

    pub(crate) fn denied() -> Self {
        Self::new(
            "not_authorized",
            "This connection or operation is not shared, or its grant was revoked.",
        )
    }

    pub(crate) fn unavailable() -> Self {
        Self::new(
            "needs_user_action",
            "Connect and verify this session in LatticeTerm before sharing it.",
        )
    }

    /// The connection went offline or reconnected; its grant is gone.
    pub(crate) fn reconnected() -> Self {
        Self::new(
            "needs_user_action",
            "This connection went offline or reconnected. Call list_authorized_connections for its current targetId.",
        )
    }

    fn failed() -> Self {
        Self::new(
            "operation_failed",
            "The remote operation failed; inspect the connection in LatticeTerm.",
        )
    }
}

impl std::fmt::Display for ServiceError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(&self.message)
    }
}

impl std::error::Error for ServiceError {}

struct Grant {
    fleet: Option<FleetWorkspace>,
    view: TargetView,
    session_id: String,
    identity: usize,
    plans: Vec<ExecPlan>,
    roots: Vec<paths::Root>,
    /// Until when this grant may skip the approval card, if the user asked
    /// for a quiet stretch. It is never stored and dies with the grant.
    quiet_until: Mutex<Option<Instant>>,
    revoked: watch::Sender<bool>,
}

/// A command waiting for the person at the desktop, as the window shows it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PendingCommandView {
    pub operation_id: String,
    pub target_id: String,
    pub target_label: String,
    pub client: String,
    pub command: String,
    pub timeout_ms: u32,
    pub expires_in_ms: u64,
    #[serde(default)]
    pub requires_each_approval: bool,
    #[serde(default)]
    pub accepts_sudo_password: bool,
}

/// A grant that is currently skipping the card, as the settings page shows it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QuietWindowView {
    pub target_id: String,
    pub seconds_left: u64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum CommandDecision {
    Approve,
    Deny,
}

struct PendingApproval {
    target_id: String,
    target_label: String,
    client: String,
    command: String,
    requires_each_approval: bool,
    accepts_sudo_password: bool,
    sudo_password: Option<ssh_jobs::SudoInput>,
    requested_at: Instant,
    decision: watch::Sender<Option<CommandDecision>>,
}

impl PendingApproval {
    fn view(&self, operation_id: &str) -> PendingCommandView {
        PendingCommandView {
            operation_id: operation_id.to_string(),
            target_id: self.target_id.clone(),
            target_label: self.target_label.clone(),
            client: self.client.clone(),
            command: self.command.clone(),
            requires_each_approval: self.requires_each_approval,
            accepts_sudo_password: self.accepts_sudo_password,
            timeout_ms: AD_HOC_TIMEOUT_MS,
            expires_in_ms: APPROVAL_TIMEOUT
                .saturating_sub(self.requested_at.elapsed())
                .as_millis() as u64,
        }
    }
}

struct OperationRecord {
    id: String,
    client: String,
    request_id: String,
    target_id: String,
    fingerprint: String,
    kind: &'static str,
    started_at: Instant,
    progress: Option<Value>,
    finished_at: Option<Instant>,
    result: Option<Result<Value, ServiceError>>,
    cancel: watch::Sender<bool>,
}

#[derive(Clone)]
struct ScreenReceipt {
    id: String,
    frame_id: u64,
    width: u32,
    height: u32,
    digest: String,
    /// A coarse grey picture of the frame. A screen with a blinking caret or
    /// a ticking clock never hashes the same twice, so exact bytes alone
    /// would make input impossible; this still tells that screen from a
    /// different one.
    signature: Option<Vec<u8>>,
    issued: Instant,
    source: ScreenKey,
}

/// Cells per side of the signature. Each cell of a 1280x720 screen covers
/// about 53x30 pixels: a caret barely moves one, a new window moves most.
const SIGNATURE_CELLS: usize = 24;
/// Averaged over the whole picture, this much change is still the same
/// screen: a caret or a clock digit lands far below it.
const SIGNATURE_MEAN_TOLERANCE: u32 = 3;
/// And only this many cells may change sharply. A caret or a clock digit
/// moves one; a notification banner or a small dialog covers several times
/// that, and must still be refused even though the average stays low.
const SIGNATURE_CHANGED_CELLS: usize = 4;
const SIGNATURE_CELL_TOLERANCE: u8 = 32;

/// Averages a JPEG frame into `SIGNATURE_CELLS` squared grey cells. `None`
/// when the frame cannot be read, which falls back to exact bytes.
fn screen_signature(bytes: &[u8]) -> Option<Vec<u8>> {
    let options = zune_jpeg::zune_core::options::DecoderOptions::default()
        .jpeg_set_out_colorspace(zune_jpeg::zune_core::colorspace::ColorSpace::Luma);
    let mut decoder =
        zune_jpeg::JpegDecoder::new_with_options(std::io::Cursor::new(bytes), options);
    let pixels = decoder.decode().ok()?;
    let (width, height) = decoder.dimensions()?;
    if width == 0 || height == 0 || pixels.len() < width * height {
        return None;
    }
    let mut cells = vec![0u8; SIGNATURE_CELLS * SIGNATURE_CELLS];
    for (index, cell) in cells.iter_mut().enumerate() {
        let (cell_x, cell_y) = (index % SIGNATURE_CELLS, index / SIGNATURE_CELLS);
        let x0 = cell_x * width / SIGNATURE_CELLS;
        let x1 = ((cell_x + 1) * width / SIGNATURE_CELLS)
            .max(x0 + 1)
            .min(width);
        let y0 = cell_y * height / SIGNATURE_CELLS;
        let y1 = ((cell_y + 1) * height / SIGNATURE_CELLS)
            .max(y0 + 1)
            .min(height);
        let mut total = 0u64;
        for y in y0..y1 {
            for x in x0..x1 {
                total += u64::from(pixels[y * width + x]);
            }
        }
        let count = ((x1 - x0) * (y1 - y0)) as u64;
        *cell = (total / count.max(1)) as u8;
    }
    Some(cells)
}

/// Whether two signatures show the same screen.
fn same_screen(seen: &[u8], now: &[u8]) -> bool {
    if seen.len() != now.len() || seen.is_empty() {
        return false;
    }
    let mut total = 0u32;
    let mut changed = 0usize;
    for (before, after) in seen.iter().zip(now) {
        let difference = before.abs_diff(*after);
        total += u32::from(difference);
        if difference > SIGNATURE_CELL_TOLERANCE {
            changed += 1;
        }
    }
    total / seen.len() as u32 <= SIGNATURE_MEAN_TOLERANCE && changed <= SIGNATURE_CHANGED_CELLS
}

/// After the person uses the remote window themselves, MCP input stays out of
/// the way this long. The screen is still readable; only the pointer and keys
/// wait, so the two never fight over one cursor.
const TAKEOVER_PAUSE: Duration = Duration::from_secs(30);
/// Revoking a connection by hand keeps it out of MCP's reach this long. Every
/// live connection is otherwise offered automatically, so without a pause the
/// next call would simply hand it back.
const REVOKE_PAUSE: Duration = Duration::from_secs(10 * 60);

#[derive(Default)]
struct State {
    grants: HashMap<String, Arc<Grant>>,
    operations: HashMap<String, OperationRecord>,
    /// Commands a client proposed, still waiting for a person.
    approvals: HashMap<String, PendingApproval>,
    /// When each target last handed over a picture.
    captures: HashMap<String, Instant>,
    screen_receipts: HashMap<(String, String), ScreenReceipt>,
    /// Connections the person put out of MCP's reach for a while, by taking
    /// the pointer back or by revoking. Keyed by the live connection itself,
    /// so reconnecting does not clear it.
    paused: HashMap<(Backend, String), Paused>,
    /// Grants dropped after their connection went away, newest last, so a
    /// client still holding one learns to list again instead of a refusal.
    retired: std::collections::VecDeque<String>,
}

#[derive(Clone, Copy)]
struct Paused {
    until: Instant,
    /// A takeover only pauses the pointer and keys; the screen stays readable.
    input_only: bool,
}

pub struct DesktopService {
    pub chat: Arc<ChatBridge>,
    foreground: Option<(
        Arc<crate::agent::AgentRegistry>,
        Arc<dyn crate::agent::AgentSink>,
    )>,
    ssh: Arc<SshRegistry>,
    sftp: Arc<SftpRegistry>,
    rdp: Arc<crate::rdp::RdpRegistry>,
    vnc: Arc<crate::vnc::VncRegistry>,
    remote: Arc<crate::remote::RemoteRegistry>,
    screens: Arc<crate::mcp_screen::ScreenFrames>,
    state: Arc<Mutex<State>>,
    calls: Arc<Semaphore>,
    /// Bumped whenever the waiting list changes, so the window can redraw
    /// without polling.
    approvals: watch::Sender<u64>,
    /// The saved connection book, when the desktop offers one.
    book: Option<Arc<dyn ConnectionBook>>,
    /// Whether external clients may read that book. On by default, like the
    /// connections the person opens: the book names places to work and
    /// carries no host, account or credential. Turning it off is a choice
    /// they make, and it takes effect at once.
    book_shared: Arc<AtomicBool>,
    connecting: tokio::sync::Mutex<()>,
    paired_sftp: tokio::sync::Mutex<HashMap<String, Option<String>>>,
    /// SSH connections the person told the card to stop asking about.
    /// Loaded from [`crate::mcp_command_trust`] and kept in step with it.
    trusted_command_profiles: Arc<Mutex<std::collections::HashSet<String>>>,
    /// Every SSH connection skips the card, chosen in Settings.
    trust_all_commands: Arc<AtomicBool>,
    allow_remote_operations: Arc<AtomicBool>,
}

fn ssh_trust_key(profile_id: &str, username: &str, host: &str, port: u16) -> String {
    if profile_id.is_empty() {
        format!("ssh:{username}@{host}:{port}")
    } else {
        profile_id.to_string()
    }
}

impl DesktopService {
    /// Shell and file access only. Screens stay unavailable until
    /// [`Self::with_screens`] names the registries that own them.
    pub fn new(ssh: Arc<SshRegistry>, sftp: Arc<SftpRegistry>) -> Self {
        Self {
            foreground: None,
            chat: Arc::new(ChatBridge::default()),
            ssh,
            sftp,
            rdp: Arc::new(crate::rdp::RdpRegistry::new()),
            vnc: Arc::new(crate::vnc::VncRegistry::new()),
            remote: Arc::new(crate::remote::RemoteRegistry::new()),
            screens: Arc::new(crate::mcp_screen::ScreenFrames::default()),
            state: Arc::new(Mutex::new(State::default())),
            calls: Arc::new(Semaphore::new(MAX_CALLS)),
            approvals: watch::channel(0).0,
            book: None,
            book_shared: Arc::new(AtomicBool::new(true)),
            connecting: tokio::sync::Mutex::new(()),
            paired_sftp: tokio::sync::Mutex::new(HashMap::new()),
            trusted_command_profiles: Arc::new(Mutex::new(std::collections::HashSet::new())),
            trust_all_commands: Arc::new(AtomicBool::new(false)),
            allow_remote_operations: Arc::new(AtomicBool::new(true)),
        }
    }

    /// Lets every SSH connection's commands skip the card, or asks again.
    pub fn set_trust_all_commands(&self, trusted: bool) {
        self.trust_all_commands.store(trusted, Ordering::Relaxed);
        self.notify_approvals();
    }

    /// Controls cards only; host capabilities and operation checks still apply.
    pub fn set_allow_remote_operations(&self, allowed: bool) {
        self.allow_remote_operations
            .store(allowed, Ordering::Relaxed);
        self.notify_approvals();
    }

    /// Replaces the saved connections whose commands skip the card.
    pub fn set_trusted_command_profiles(&self, profiles: Vec<String>) {
        if let Ok(mut trusted) = self.trusted_command_profiles.lock() {
            *trusted = profiles.into_iter().collect();
        }
        self.notify_approvals();
    }

    /// The SSH connection behind a waiting proposal, so the window can
    /// remember "always allow" against the connection rather than one session.
    pub fn pending_command_profile(&self, operation_id: &str) -> Option<(String, String)> {
        let state = self.state.lock().ok()?;
        let pending = state.approvals.get(operation_id)?;
        let grant = state.grants.get(&pending.target_id)?;
        if pending.requires_each_approval || grant.view.backend != Backend::Ssh {
            return None;
        }
        let profile = self.ssh_trust_key(&grant.session_id)?;
        Some((profile, pending.target_label.clone()))
    }

    /// The saved profile when there is one, otherwise the account, host and
    /// port the person typed in, so a hand-opened connection can be trusted.
    fn ssh_trust_key(&self, session_id: &str) -> Option<String> {
        let session = self
            .ssh
            .list()
            .into_iter()
            .find(|session| session.session_id == session_id)?;
        Some(ssh_trust_key(
            &session.profile_id,
            &session.username,
            &session.host,
            session.port,
        ))
    }

    fn command_trusted(&self, grant: &Grant) -> bool {
        if grant.view.backend != Backend::Ssh {
            return false;
        }
        if self.trust_all_commands.load(Ordering::Relaxed) {
            return true;
        }
        let Some(profile) = self.ssh_trust_key(&grant.session_id) else {
            return false;
        };
        self.trusted_command_profiles
            .lock()
            .map(|trusted| trusted.contains(&profile))
            .unwrap_or(false)
    }

    pub fn with_screens(
        mut self,
        rdp: Arc<crate::rdp::RdpRegistry>,
        vnc: Arc<crate::vnc::VncRegistry>,
        remote: Arc<crate::remote::RemoteRegistry>,
        screens: Arc<crate::mcp_screen::ScreenFrames>,
    ) -> Self {
        self.rdp = rdp;
        self.vnc = vnc;
        self.remote = remote;
        self.screens = screens;
        self
    }

    /// Names the connection book an external client may read once the person
    /// allows it. Without this the book reports as unavailable, never empty.
    pub fn with_connection_book(mut self, book: Arc<dyn ConnectionBook>) -> Self {
        self.book = Some(book);
        self
    }

    pub fn share_connection_book(&self, shared: bool) {
        self.book_shared.store(shared, Ordering::Relaxed);
    }

    pub fn connection_book_shared(&self) -> bool {
        self.book_shared.load(Ordering::Relaxed)
    }

    /// Every open session, paired with the book entry it was opened from.
    fn live_profiles(&self) -> Vec<(String, Backend, String)> {
        let mut live = Vec::new();
        for session in self.ssh.list() {
            live.push((session.profile_id, Backend::Ssh, session.session_id));
        }
        for session in self.sftp.list() {
            live.push((session.profile_id, Backend::Sftp, session.session_id));
        }
        for session in self.rdp.list() {
            live.push((session.profile_id, Backend::Rdp, session.session_id));
        }
        for session in self.vnc.list() {
            live.push((session.profile_id, Backend::Vnc, session.session_id));
        }
        for session in self.remote.list() {
            live.push((session.profile_id, Backend::Remote, session.session_id));
        }
        live
    }

    /// The connection book, reduced to what asking for a place by name needs,
    /// plus the grant to use for the entries already open.
    fn saved_connections(&self) -> Result<(Vec<SavedConnectionView>, bool), ServiceError> {
        if !self.book_shared.load(Ordering::Relaxed) {
            return Err(ServiceError::denied());
        }
        let Some(book) = self.book.as_ref() else {
            return Err(ServiceError::unavailable());
        };
        let live: Vec<_> = self
            .live_profiles()
            .into_iter()
            .filter(|(_, backend, session)| self.identity(*backend, session).is_some())
            .collect();
        let state = self.state.lock().map_err(|_| ServiceError::failed())?;
        let mut profiles = book.profiles();
        let names: HashMap<_, _> = profiles
            .iter()
            .map(|profile| (profile.id.clone(), profile.name.clone()))
            .collect();
        profiles.retain(|profile| {
            profile
                .retired_to
                .as_ref()
                .is_none_or(|id| !names.contains_key(id))
        });
        profiles.sort_by(|left, right| {
            left.name
                .cmp(&right.name)
                .then_with(|| left.id.cmp(&right.id))
        });
        let truncated = profiles.len() > MAX_BOOK_ENTRIES;
        profiles.truncate(MAX_BOOK_ENTRIES);
        let views = profiles
            .into_iter()
            .map(|profile| {
                let target_id = live
                    .iter()
                    .filter(|(id, backend, session_id)| {
                        *id == profile.id
                            && self.session_matches_profile(&profile, *backend, session_id)
                    })
                    .find_map(|(_, backend, session_id)| {
                        state
                            .grants
                            .values()
                            .find(|grant| {
                                grant.view.backend == *backend
                                    && grant.session_id == *session_id
                                    && self.connected(grant)
                            })
                            .map(|grant| grant.view.id.clone())
                    });
                let connected = live.iter().any(|(id, _, _)| *id == profile.id);
                SavedConnectionView {
                    jump_name: profile
                        .jump_profile_id
                        .as_ref()
                        .and_then(|id| names.get(id).cloned()),
                    jump_profile_id: profile.jump_profile_id,
                    id: profile.id,
                    name: profile.name,
                    protocol: profile.protocol,
                    group: profile.group,
                    tags: profile.tags,
                    environment: profile.environment,
                    favorite: profile.favorite,
                    connected,
                    target_id,
                }
            })
            .collect();
        Ok((views, truncated))
    }

    fn identity(&self, backend: Backend, session_id: &str) -> Option<usize> {
        match backend {
            Backend::DesktopAgent => self.foreground.as_ref()?.0.session_identity(session_id),
            Backend::DesktopChat => self.chat.identity(session_id),
            Backend::Ssh => self
                .ssh
                .session_handle(session_id)
                .filter(|handle| !handle.is_closed())
                .map(|handle| Arc::as_ptr(&handle) as usize),
            Backend::Sftp => self
                .sftp
                .connected_session(session_id)
                .map(|handle| Arc::as_ptr(&handle) as usize),
            // One run of one screen session, as its own registry sees it.
            // A reconnection under the same id is a different run, so the
            // grant goes offline rather than following the new screen.
            Backend::Rdp => self
                .rdp
                .screen_generation(session_id)
                .map(|generation| generation as usize),
            Backend::Vnc => self
                .vnc
                .screen_generation(session_id)
                .map(|generation| generation as usize),
            Backend::Remote => self
                .remote
                .fleet_generation(session_id)
                .or_else(|| self.remote.screen_generation(session_id))
                .or_else(|| self.remote.command_generation(session_id))
                .map(|generation| generation as usize),
        }
    }

    fn connected(&self, grant: &Grant) -> bool {
        if *grant.revoked.borrow() {
            return false;
        }
        if self.identity(grant.view.backend, &grant.session_id) != Some(grant.identity) {
            // Offline is terminal for this grant, even if a registry later
            // presents the same ID/handle again. Wake pending jobs immediately;
            // only a new explicit desktop grant can restore access.
            grant.revoked.send_replace(true);
            if let Some(key) = self.screen_key(grant) {
                self.screens.disarm(&key);
            }
            return false;
        }
        true
    }

    pub async fn grant(&self, request: GrantRequest) -> Result<TargetView, ServiceError> {
        validate_grant(&request)?;
        if request.backend == Backend::Remote
            && request.scopes.screen
            && self.remote.screen_generation(&request.session_id).is_none()
        {
            return Err(ServiceError::new(
                "unsupported",
                "This Remote session does not share a screen.",
            ));
        }
        if request.backend == Backend::Remote
            && request.scopes.fleet_observe
            && self.remote.fleet_generation(&request.session_id).is_none()
        {
            return Err(ServiceError::new(
                "unsupported",
                "The host has not explicitly shared a Fleet workspace.",
            ));
        }
        let controllable = match request.backend {
            Backend::Rdp => self.rdp.screen_controllable(&request.session_id),
            Backend::Vnc => self.vnc.screen_controllable(&request.session_id),
            Backend::Remote => self.remote.screen_controllable(&request.session_id),
            _ => false,
        };
        if request.scopes.input && !controllable {
            return Err(ServiceError::new(
                "needs_user_action",
                "The sharing host must allow control before MCP input can be granted.",
            ));
        }
        if request.backend == Backend::Rdp
            && request.scopes.upload
            && !self
                .rdp
                .list()
                .iter()
                .any(|s| s.session_id == request.session_id && s.file_transfer)
        {
            return Err(ServiceError::denied());
        }
        if request.backend == Backend::Remote
            && request.scopes.command
            && !self.remote.list().iter().any(|session| {
                session.session_id == request.session_id && session.command_shells != 0
            })
        {
            return Err(ServiceError::denied());
        }
        if request.backend == Backend::Remote
            && (request.scopes.upload || request.scopes.download)
            && !self
                .remote
                .list()
                .iter()
                .any(|session| session.session_id == request.session_id && session.file_transfer)
        {
            return Err(ServiceError::denied());
        }
        let identity = self
            .identity(request.backend, &request.session_id)
            .ok_or_else(ServiceError::unavailable)?;
        let mut roots = Vec::new();
        for root in &request.roots {
            let session = self
                .sftp
                .session(&request.session_id)
                .map_err(|_| ServiceError::unavailable())?;
            roots.push(paths::prepare_root(&session, root).await?);
        }
        let command_shells = if request.backend == Backend::Remote && request.scopes.command {
            self.remote
                .list()
                .into_iter()
                .find(|s| s.session_id == request.session_id)
                .map(|s| {
                    lattice_remote::command_protocol::CommandShell::from_flags(s.command_shells)
                })
                .unwrap_or_default()
        } else {
            Vec::new()
        };
        let view = TargetView {
            command_shells,
            id: opaque_id()?,
            label: request.label,
            backend: request.backend,
            scopes: request.scopes,
            plans: request
                .exec_plans
                .iter()
                .map(|plan| NamedView {
                    id: plan.id.clone(),
                    label: plan.label.clone(),
                })
                .collect(),
            roots: request
                .roots
                .iter()
                .map(|root| NamedView {
                    id: root.id.clone(),
                    label: root.label.clone(),
                })
                .collect(),
            connected: true,
        };
        if self.identity(request.backend, &request.session_id) != Some(identity) {
            return Err(ServiceError::unavailable());
        }
        let grant = Arc::new(Grant {
            fleet: request.fleet,
            view: view.clone(),
            session_id: request.session_id,
            identity,
            plans: request.exec_plans,
            roots,
            quiet_until: Mutex::new(None),
            revoked: watch::channel(false).0,
        });
        let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
        // Offline is terminal, so a retired grant can never serve again. Drop
        // them here: otherwise every reconnection leaves one behind, the list
        // fills with dead duplicates, and the cap eventually refuses the
        // grant the live connection needs.
        let retired: Vec<String> = state
            .grants
            .values()
            .filter(|grant| !self.connected(grant))
            .map(|grant| grant.view.id.clone())
            .collect();
        for id in retired {
            if let Some(old) = state.grants.remove(&id) {
                self.stop_retaining(&state, &old);
            }
            if state.retired.len() >= MAX_RETIRED {
                state.retired.pop_front();
            }
            state.retired.push_back(id.clone());
            state.captures.remove(&id);
            state.screen_receipts.retain(|(target, _), _| *target != id);
        }
        if state.grants.len() >= MAX_GRANTS {
            return Err(ServiceError::new(
                "capacity",
                "Too many shared connections; revoke one before adding another.",
            ));
        }
        if let Some(key) = self.screen_key(&grant) {
            self.screens.arm(&key);
            // A disconnect may have run its cleanup before arm acquired the
            // frame lock. Recheck after arming so it cannot leave retention on.
            if !self.connected(&grant) {
                self.screens.disarm(&key);
                return Err(ServiceError::unavailable());
            }
        }
        state.grants.insert(view.id.clone(), grant);
        Ok(view)
    }

    pub fn revoke(&self, target_id: &str) -> Result<(), ServiceError> {
        let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
        if let Some(grant) = state.grants.remove(target_id) {
            state.paused.insert(
                (grant.view.backend, grant.session_id.clone()),
                Paused {
                    until: Instant::now() + REVOKE_PAUSE,
                    input_only: false,
                },
            );
            grant.revoked.send_replace(true);
            if grant.view.backend == Backend::DesktopAgent {
                if let Some((registry, sink)) = &self.foreground {
                    let _ = crate::agent::set_mcp_control(
                        sink.as_ref(),
                        registry,
                        &grant.session_id,
                        false,
                    );
                }
            }
            self.stop_retaining(&state, &grant);
        }
        state.captures.remove(target_id);
        state
            .screen_receipts
            .retain(|(target, _), _| target != target_id);
        for operation in state
            .operations
            .values()
            .filter(|operation| operation.target_id == target_id)
        {
            operation.cancel.send_replace(true);
        }
        Ok(())
    }

    fn screen_key(&self, grant: &Grant) -> Option<ScreenKey> {
        let backend = match grant.view.backend {
            Backend::Rdp => ScreenBackend::Rdp,
            Backend::Vnc => ScreenBackend::Vnc,
            Backend::Remote => ScreenBackend::Remote,
            _ => return None,
        };
        Some(ScreenKey::new(
            backend,
            &grant.session_id,
            grant.identity as u64,
        ))
    }

    /// A screen keeps being copied only while some grant still shares it.
    fn stop_retaining(&self, state: &State, grant: &Grant) {
        let Some(key) = self.screen_key(grant) else {
            return;
        };
        let shared_elsewhere = state
            .grants
            .values()
            .any(|other| !*other.revoked.borrow() && self.screen_key(other).as_ref() == Some(&key));
        if !shared_elsewhere {
            self.screens.disarm(&key);
        }
    }

    /// A real user input is an explicit takeover. Read-only grants survive;
    /// any grant that included input needs a fresh user authorization.
    /// The person moved the pointer or typed in the remote window themselves.
    /// Their input wins: MCP input pauses, and the automatic grant that keeps
    /// every connection available comes back without it until they stop.
    pub fn take_over_screen(&self, backend: Backend, session_id: &str) -> bool {
        if let Ok(mut state) = self.state.lock() {
            state.paused.insert(
                (backend, session_id.to_string()),
                Paused {
                    until: Instant::now() + TAKEOVER_PAUSE,
                    input_only: true,
                },
            );
        }
        let ids: Vec<_> = self
            .state
            .lock()
            .map(|state| {
                state
                    .grants
                    .values()
                    .filter(|grant| {
                        grant.view.backend == backend
                            && grant.session_id == session_id
                            && grant.view.scopes.input
                    })
                    .map(|grant| grant.view.id.clone())
                    .collect()
            })
            .unwrap_or_default();
        let changed = !ids.is_empty();
        for id in ids {
            let _ = self.revoke(&id);
        }
        changed
    }

    pub fn revoke_all(&self) {
        if let Ok(mut state) = self.state.lock() {
            for (_, grant) in state.grants.drain() {
                grant.revoked.send_replace(true);
                if let Some(key) = self.screen_key(&grant) {
                    self.screens.disarm(&key);
                }
            }
            state.captures.clear();
            state.screen_receipts.clear();
            for operation in state.operations.values() {
                operation.cancel.send_replace(true);
            }
        }
    }

    pub fn targets(&self) -> Vec<TargetView> {
        let Ok(state) = self.state.lock() else {
            return Vec::new();
        };
        let mut views: Vec<_> = state
            .grants
            .values()
            .map(|grant| {
                let mut view = grant.view.clone();
                view.connected = self.connected(grant);
                view
            })
            .collect();
        views.sort_by(|left, right| left.id.cmp(&right.id));
        views
    }

    /// Gives every live connection a grant, so a session that has just been
    /// opened — or reopened, which changes its identity — is usable at once.
    pub(crate) async fn grant_live_connections(&self) {
        self.grant_live_control_connections().await;
        self.grant_live_file_connections().await;
    }

    pub(crate) async fn grant_live_control_connections(&self) {
        let screens = self.screens_present();
        for (backend, session_id, label, scopes, fleet) in screens {
            self.ensure_grant(backend, session_id, label, scopes, fleet, Vec::new())
                .await;
        }
        for session in self.ssh.list() {
            self.ensure_grant(
                Backend::Ssh,
                session.session_id,
                session.host,
                Scopes {
                    metrics: true,
                    // Commands the model writes still wait for the person at
                    // the desktop, one card per call.
                    command: true,
                    ..Scopes::default()
                },
                None,
                Vec::new(),
            )
            .await;
        }
    }

    pub(crate) async fn grant_live_file_connections(&self) {
        self.pair_ssh_files().await;
        self.grant_live_sftp_sessions().await;
    }

    async fn grant_live_sftp_sessions(&self) {
        for session in self.sftp.list() {
            let Some(root) = self.sftp_home(&session.session_id).await else {
                continue;
            };
            self.ensure_grant(
                Backend::Sftp,
                session.session_id,
                session.host,
                Scopes {
                    list: true,
                    upload: true,
                    download: true,
                    ..Scopes::default()
                },
                None,
                vec![root],
            )
            .await;
        }
    }

    async fn pair_ssh_files(&self) {
        let mut paired = self.paired_sftp.lock().await;
        let sessions = self.ssh.list();
        let expired: Vec<_> = paired
            .keys()
            .filter(|id| !sessions.iter().any(|session| session.session_id == **id))
            .cloned()
            .collect();
        for id in expired {
            if let Some(Some(files)) = paired.remove(&id) {
                let _ = crate::sftp::disconnect(&self.sftp, &files).await;
            }
        }
        for session in sessions {
            if paired.contains_key(&session.session_id) {
                continue;
            }
            let Some((summary, transport, windows_server)) =
                self.ssh.session_transport(&session.session_id)
            else {
                continue;
            };
            if self.sftp.paired_session(&transport).is_some() {
                paired.insert(session.session_id, None);
                continue;
            }
            let files = match tokio::time::timeout(
                Duration::from_secs(10),
                crate::sftp::attach_to_ssh(
                    Arc::clone(&self.sftp),
                    summary,
                    transport,
                    windows_server,
                ),
            )
            .await
            {
                Ok(crate::sftp::SftpConnectOutcome::Connected { session }) => {
                    Some(session.session_id)
                }
                _ => None,
            };
            paired.insert(session.session_id, files);
        }
    }

    /// The screens and Fleet workspaces on offer, already split the way a
    /// grant must be: a screen and a Fleet workspace never share one.
    #[allow(clippy::type_complexity)]
    fn screens_present(&self) -> Vec<(Backend, String, String, Scopes, Option<FleetWorkspace>)> {
        let mut found = Vec::new();
        let screen_scopes = |controllable: bool| Scopes {
            screen: true,
            input: controllable,
            ..Scopes::default()
        };
        for session in self.rdp.list() {
            let controllable = self.rdp.screen_controllable(&session.session_id);
            found.push((
                Backend::Rdp,
                session.session_id,
                session.host,
                Scopes {
                    upload: session.file_transfer,
                    ..screen_scopes(controllable)
                },
                None,
            ));
        }
        for session in self.vnc.list() {
            let controllable = self.vnc.screen_controllable(&session.session_id);
            found.push((
                Backend::Vnc,
                session.session_id,
                session.host,
                screen_scopes(controllable),
                None,
            ));
        }
        for session in self.remote.list() {
            if !session.terminal {
                let controllable = self.remote.screen_controllable(&session.session_id);
                found.push((
                    Backend::Remote,
                    session.session_id.clone(),
                    session.host.clone(),
                    Scopes {
                        command: session.command_shells != 0,
                        upload: session.file_transfer,
                        download: session.file_transfer,
                        ..screen_scopes(controllable)
                    },
                    None,
                ));
            }
            if session.terminal && session.command_shells != 0 {
                found.push((
                    Backend::Remote,
                    session.session_id.clone(),
                    session.host.clone(),
                    Scopes {
                        command: true,
                        upload: session.file_transfer,
                        download: session.file_transfer,
                        ..Scopes::default()
                    },
                    None,
                ));
            }
            if session.fleet {
                found.push((
                    Backend::Remote,
                    session.session_id,
                    session.host,
                    Scopes {
                        fleet_observe: true,
                        fleet_read: true,
                        fleet_control: true,
                        fleet_launch: true,
                        ..Scopes::default()
                    },
                    Some(FleetWorkspace {
                        platform: FleetPlatform::Unix,
                        executable: String::new(),
                        data_directory: String::new(),
                        directory: "shared".to_string(),
                    }),
                ));
            }
        }
        found
    }

    /// The folder an SFTP session starts in, which is the account's own home.
    async fn sftp_home(&self, session_id: &str) -> Option<RootRequest> {
        let session = self.sftp.session(session_id).ok()?;
        let home = session.canonicalize(".").await.ok()?;
        Some(RootRequest {
            id: "files".to_string(),
            label: home.clone(),
            remote_path: home,
            local_path: dirs::download_dir()
                .or_else(dirs::home_dir)
                .map(|path| path.to_string_lossy().into_owned()),
        })
    }

    /// Grants this connection unless a live grant for it already exists.
    async fn ensure_grant(
        &self,
        backend: Backend,
        session_id: String,
        label: String,
        mut scopes: Scopes,
        fleet: Option<FleetWorkspace>,
        roots: Vec<RootRequest>,
    ) {
        let wanted_fleet = fleet.is_some();
        // The lock never spans the grant itself, which talks to the session.
        let known = {
            let Ok(mut state) = self.state.lock() else {
                return;
            };
            state
                .paused
                .retain(|_, paused| paused.until > Instant::now());
            match state.paused.get(&(backend, session_id.clone())) {
                Some(paused) if paused.input_only => scopes.input = false,
                Some(_) => return,
                None => {}
            }
            // Compared against the live identity rather than `connected`,
            // which retires a stale grant as a side effect and would turn a
            // reconnection into a refusal before the caller ever sees it.
            let live = self.identity(backend, &session_id);
            state.grants.values().any(|grant| {
                grant.session_id == session_id
                    && grant.view.backend == backend
                    && grant.fleet.is_some() == wanted_fleet
                    && grant.view.scopes.input == scopes.input
                    && live.is_some_and(|identity| identity == grant.identity)
            })
        };
        if known {
            return;
        }
        let _ = self
            .grant(GrantRequest {
                session_id,
                backend,
                label,
                scopes,
                exec_plans: Vec::new(),
                roots,
                fleet,
            })
            .await;
    }

    fn authorized(&self, operation: &DesktopOperation) -> Result<Arc<Grant>, ServiceError> {
        let id = operation.target_id().ok_or_else(ServiceError::invalid)?;
        let state = self.state.lock().map_err(|_| ServiceError::failed())?;
        let Some(grant) = state.grants.get(id) else {
            if state.retired.iter().any(|retired| retired == id) {
                return Err(ServiceError::reconnected());
            }
            return Err(ServiceError::denied());
        };
        if !*grant.revoked.borrow()
            && grant.view.backend == Backend::DesktopAgent
            && !grant.view.scopes.fleet_control
            && matches!(
                operation,
                DesktopOperation::DesktopAgent {
                    action: DesktopAgentAction::Prompt { .. } | DesktopAgentAction::Reconcile {},
                    ..
                }
            )
        {
            return Err(ServiceError::new("not_authorized",
                "此工作階段已共享，但未開啟控制（fleetControl）。請到「AI Agent Fleet」，將該工作階段的「MCP 權限」設為「完全開放（可看、送指示、停止）」，再重新取得 targetId。"));
        }
        if *grant.revoked.borrow() || !operation.scopes_allow(&grant.view.scopes) {
            return Err(ServiceError::denied());
        }
        if !self.connected(grant) {
            return Err(ServiceError::unavailable());
        }
        Ok(Arc::clone(grant))
    }

    pub async fn execute(
        self: &Arc<Self>,
        client: &str,
        operation: DesktopOperation,
    ) -> Result<Value, ServiceError> {
        if client.is_empty() || client.len() > 512 || client.chars().any(char::is_control) {
            return Err(ServiceError::invalid());
        }
        // Every connection the person opened is available to MCP: they chose
        // the machine, and asking again per connection only added a step.
        self.grant_live_control_connections().await;
        if matches!(operation, DesktopOperation::ListConnections) {
            return Ok(json!({ "connections": self.targets(), "desktopRequired": true }));
        }
        if matches!(operation, DesktopOperation::ListSavedConnections) {
            let (connections, truncated) = self.saved_connections()?;
            return Ok(json!({ "connections": connections, "truncated": truncated }));
        }
        if let DesktopOperation::ReadSavedCredential { profile_id } = &operation {
            if !self.connection_book_shared() {
                return Err(ServiceError::denied());
            }
            if profile_id.is_empty()
                || profile_id.len() > 128
                || profile_id.chars().any(char::is_control)
            {
                return Err(ServiceError::invalid());
            }
            let book = self
                .book
                .as_ref()
                .ok_or_else(ServiceError::credential_unavailable)?;
            return book.read_credential(profile_id.clone()).await;
        }
        if let DesktopOperation::Database { action } = &operation {
            if !self.connection_book_shared() {
                return Err(ServiceError::denied());
            }
            let result = self
                .book
                .as_ref()
                .ok_or_else(ServiceError::unavailable)?
                .database(action.clone())
                .await;
            if !self.connection_book_shared() {
                return Err(ServiceError::denied());
            }
            return result;
        }
        if let DesktopOperation::ConnectSaved {
            profile_id,
            request_id,
        } = &operation
        {
            return self
                .connect_saved(client, profile_id, request_id, &operation)
                .await;
        }
        let grant = self.authorized(&operation)?;
        self.preflight(client, &grant, &operation)?;
        if let DesktopOperation::OperationStatus { operation_id, .. } = &operation {
            let result = self.operation_status(client, &grant.view.id, operation_id);
            return self.authorized(&operation).and(result);
        }
        if matches!(operation, DesktopOperation::ListOperations { .. }) {
            let result = self.list_operations(client, &grant.view.id);
            return self.authorized(&operation).and(result);
        }
        let mut lease = if let Some(request_id) = operation.request_id() {
            match self.reserve(client, request_id, &grant.view.id, &operation)? {
                Reservation::Replay(value) => return self.authorized(&operation).and(value),
                Reservation::New(lease) => Some(lease),
            }
        } else {
            None
        };
        if matches!(
            operation,
            DesktopOperation::Exec { .. }
                | DesktopOperation::ExecCommand { .. }
                | DesktopOperation::ExecSudo { .. }
                | DesktopOperation::RemoteCommand { .. }
                | DesktopOperation::RemoteFileTransfer { .. }
                | DesktopOperation::RdpStageFile { .. }
                | DesktopOperation::Transfer { .. }
                | DesktopOperation::UploadBatch { .. }
        ) {
            let mut lease = lease.ok_or_else(ServiceError::invalid)?;
            let permit = match Arc::clone(&self.calls).try_acquire_owned() {
                Ok(permit) => permit,
                Err(_) => {
                    let error =
                        ServiceError::new("busy", "The desktop operation limit has been reached.");
                    lease.finish(Err(error.clone()));
                    return Err(error);
                }
            };
            let response =
                json!({ "operationId": lease.id, "state": "running", "duplicate": false });
            let service = Arc::clone(self);
            let client = client.to_string();
            tokio::spawn(async move {
                let _permit = permit;
                let result = match service.authorized(&operation) {
                    Ok(_) => service.run(&client, &grant, &operation, Some(&lease)).await,
                    Err(error) => Err(error),
                };
                let result = service.authorized(&operation).and(result);
                lease.finish(result);
            });
            return Ok(response);
        }
        let result = if let DesktopOperation::Cancel { operation_id, .. } = &operation {
            self.cancel(client, &grant.view.id, operation_id)
        } else {
            match self.calls.try_acquire() {
                Ok(_permit) => self.run(client, &grant, &operation, lease.as_ref()).await,
                Err(_) => Err(ServiceError::new(
                    "busy",
                    "The desktop operation limit has been reached.",
                )),
            }
        };
        // Never disclose a fresh read or a cached write result after revocation.
        let result = self.authorized(&operation).and(result);
        if let Some(lease) = lease.as_mut() {
            lease.finish(result.clone());
        }
        result
    }

    /// Reject invalid target/configuration identifiers before they can consume
    /// the finite write ledger. Network-dependent failures remain recorded.
    fn preflight(
        &self,
        client: &str,
        grant: &Grant,
        operation: &DesktopOperation,
    ) -> Result<(), ServiceError> {
        match operation {
            // Nothing to check beyond the scope and the live stream: a
            // capture names no plan, path or file.
            DesktopOperation::Fleet { action, .. } => {
                if grant.fleet.is_none() {
                    return Err(ServiceError::denied());
                }
                action.validate()?;
            }
            DesktopOperation::CaptureScreen { .. } => {}
            DesktopOperation::ScreenInput {
                snapshot_id,
                action,
                ..
            } => {
                valid_id(snapshot_id)?;
                action.events(u32::from(u16::MAX) + 1, u32::from(u16::MAX) + 1)?;
            }
            DesktopOperation::Exec { plan_id, .. } => {
                if !grant.plans.iter().any(|plan| plan.id == *plan_id) {
                    return Err(ServiceError::denied());
                }
            }
            DesktopOperation::ExecCommand { command, .. } => {
                if grant.view.backend != Backend::Ssh {
                    return Err(ServiceError::denied());
                }
                valid_command(command)?;
            }
            DesktopOperation::ExecSudo { argv, .. } => {
                if grant.view.backend != Backend::Ssh {
                    return Err(ServiceError::denied());
                }
                ssh_jobs::sudo_command(argv)?;
            }
            DesktopOperation::RemoteCommand {
                command,
                directory,
                shell,
                ..
            } => {
                if grant.view.backend != Backend::Remote {
                    return Err(ServiceError::denied());
                }
                remote_jobs::validate(command, directory)?;
                if !self.remote.list().iter().any(|session| {
                    session.session_id == grant.session_id
                        && session.command_shells & shell.flag() != 0
                }) {
                    return Err(ServiceError::denied());
                }
            }
            DesktopOperation::RemoteFileTransfer {
                direction,
                local_path,
                remote_path,
                ..
            } => {
                if grant.view.backend != Backend::Remote {
                    return Err(ServiceError::denied());
                }
                remote_files::validate(*direction, local_path, remote_path)?;
            }
            DesktopOperation::RdpStageFile {
                local_path, name, ..
            } => {
                if grant.view.backend != Backend::Rdp {
                    return Err(ServiceError::denied());
                }
                if !crate::rdp::valid_staging_name(name)
                    || local_path.len() > 4096
                    || local_path.chars().any(char::is_control)
                    || !std::path::Path::new(local_path).is_absolute()
                {
                    return Err(ServiceError::invalid());
                }
            }
            DesktopOperation::ListDirectory { root_id, path, .. } => {
                if !grant.roots.iter().any(|root| root.id == *root_id) {
                    return Err(ServiceError::denied());
                }
                paths::preflight_directory(path)?;
            }
            DesktopOperation::ReadText {
                root_id,
                path,
                offset,
                max_bytes,
                expected_sha256,
                ..
            } => {
                if !grant.roots.iter().any(|root| root.id == *root_id) {
                    return Err(ServiceError::denied());
                }
                file_queries::validate_read(path, *offset, *max_bytes, expected_sha256.as_deref())?;
            }
            DesktopOperation::FindFiles {
                root_id,
                path,
                name_contains,
                max_depth,
                max_results,
                ..
            } => {
                if !grant.roots.iter().any(|root| root.id == *root_id) {
                    return Err(ServiceError::denied());
                }
                file_queries::validate_find(path, name_contains, *max_depth, *max_results)?;
            }
            DesktopOperation::Transfer {
                root_id,
                local_path,
                remote_path,
                ..
            } => {
                if !grant.roots.iter().any(|root| root.id == *root_id) {
                    return Err(ServiceError::denied());
                }
                paths::preflight_transfer(local_path, remote_path)?;
            }
            DesktopOperation::UploadBatch { root_id, files, .. } => {
                if grant.view.backend != Backend::Sftp
                    || !grant
                        .roots
                        .iter()
                        .any(|root| root.id == *root_id && root.has_local())
                {
                    return Err(ServiceError::denied());
                }
                paths::preflight_upload_batch(files)?;
            }
            DesktopOperation::Cancel { operation_id, .. }
            | DesktopOperation::OperationStatus { operation_id, .. } => {
                valid_id(operation_id)?;
                let state = self.state.lock().map_err(|_| ServiceError::failed())?;
                if !state
                    .operations
                    .get(operation_id)
                    .is_some_and(|entry| entry.client == client && entry.target_id == grant.view.id)
                {
                    return Err(ServiceError::denied());
                }
            }
            DesktopOperation::DesktopChat { action, .. } => {
                if grant.view.backend != Backend::DesktopChat {
                    return Err(ServiceError::denied());
                }
                action.validate()?;
            }
            DesktopOperation::DesktopAgent { action, .. } => {
                if grant.view.backend != Backend::DesktopAgent {
                    return Err(ServiceError::denied());
                }
                action.validate()?;
            }
            DesktopOperation::ListConnections
            | DesktopOperation::Database { .. }
            | DesktopOperation::ListSavedConnections
            | DesktopOperation::ReadSavedCredential { .. }
            | DesktopOperation::ConnectSaved { .. }
            | DesktopOperation::ListOperations { .. }
            | DesktopOperation::GetMetrics { .. } => {}
        }
        Ok(())
    }

    async fn run(
        &self,
        client: &str,
        grant: &Grant,
        operation: &DesktopOperation,
        lease: Option<&OperationLease>,
    ) -> Result<Value, ServiceError> {
        if let DesktopOperation::ScreenInput {
            snapshot_id,
            frame_id,
            action,
            ..
        } = operation
        {
            return self
                .screen_input(client, grant, snapshot_id, *frame_id, action)
                .await;
        }
        let mut revoked = grant.revoked.subscribe();
        let mut cancel = lease
            .map(|lease| lease.cancel.subscribe())
            .unwrap_or_else(|| watch::channel(false).1);
        let work = async {
            match operation {
                DesktopOperation::DesktopChat { action, .. } => {
                    self.chat.request(grant, action.clone()).await
                }
                DesktopOperation::DesktopAgent { action, .. } => {
                    self.execute_desktop_agent(grant, action).await
                }
                DesktopOperation::Fleet { action, .. } => {
                    if grant.view.backend == Backend::Remote {
                        return fleet::execute_relay(
                            &self.remote,
                            &grant.session_id,
                            client,
                            &grant.view.id,
                            action,
                            &grant.view.scopes,
                        )
                        .await;
                    }
                    let handle = self
                        .ssh
                        .session_handle(&grant.session_id)
                        .ok_or_else(ServiceError::unavailable)?;
                    let workspace = grant.fleet.as_ref().ok_or_else(ServiceError::denied)?;
                    fleet::execute(
                        handle,
                        workspace,
                        client,
                        &grant.view.id,
                        action,
                        &grant.view.scopes,
                    )
                    .await
                }
                DesktopOperation::GetMetrics { .. } => {
                    let metrics = crate::metrics::collect_for_session(&self.ssh, &grant.session_id)
                        .await
                        .map_err(metrics_error)?;
                    Ok(json!({ "metrics": metrics_view(metrics), "platform": "linux" }))
                }
                DesktopOperation::CaptureScreen { .. } => self.capture_screen(client, grant),
                DesktopOperation::ScreenInput { .. } => {
                    unreachable!("handled before cancellable reads")
                }
                DesktopOperation::ListDirectory { root_id, path, .. } => {
                    let root = grant
                        .roots
                        .iter()
                        .find(|root| root.id == *root_id)
                        .ok_or_else(ServiceError::denied)?;
                    paths::list_directory(&self.sftp, &grant.session_id, root, path).await
                }
                DesktopOperation::ReadText {
                    root_id,
                    path,
                    offset,
                    max_bytes,
                    expected_sha256,
                    ..
                } => {
                    let root = grant
                        .roots
                        .iter()
                        .find(|root| root.id == *root_id)
                        .ok_or_else(ServiceError::denied)?;
                    file_queries::read_text(
                        &self.sftp,
                        &grant.session_id,
                        root,
                        path,
                        *offset,
                        *max_bytes,
                        expected_sha256.as_deref(),
                    )
                    .await
                }
                DesktopOperation::FindFiles {
                    root_id,
                    path,
                    name_contains,
                    max_depth,
                    max_results,
                    ..
                } => {
                    let root = grant
                        .roots
                        .iter()
                        .find(|root| root.id == *root_id)
                        .ok_or_else(ServiceError::denied)?;
                    file_queries::find_files(
                        &self.sftp,
                        &grant.session_id,
                        root,
                        path,
                        name_contains,
                        *max_depth,
                        *max_results,
                    )
                    .await
                }
                DesktopOperation::Exec { plan_id, .. } => {
                    let plan = grant
                        .plans
                        .iter()
                        .find(|plan| plan.id == *plan_id)
                        .ok_or_else(ServiceError::denied)?;
                    let handle = self
                        .ssh
                        .session_handle(&grant.session_id)
                        .ok_or_else(ServiceError::unavailable)?;
                    let lease = lease.ok_or_else(ServiceError::invalid)?;
                    ssh_jobs::execute(
                        handle,
                        plan,
                        None,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                        |value| lease.publish_progress(value),
                    )
                    .await
                }
                DesktopOperation::ExecCommand { .. } | DesktopOperation::ExecSudo { .. } => {
                    let lease = lease.ok_or_else(ServiceError::invalid)?;
                    let (command, force_approval) = match operation {
                        DesktopOperation::ExecCommand { command, .. } => (command.clone(), false),
                        DesktopOperation::ExecSudo { argv, .. } => {
                            (ssh_jobs::sudo_command(argv)?, true)
                        }
                        _ => return Err(ServiceError::invalid()),
                    };
                    // Ask first. A refused or unanswered proposal never opens
                    // a channel, so nothing reaches the host.
                    let password = self
                        .await_approval(
                            client,
                            grant,
                            &command,
                            force_approval,
                            &lease.id,
                            grant.revoked.subscribe(),
                            lease.cancel.subscribe(),
                        )
                        .await?;
                    let authentication = password
                        .map(ssh_jobs::SudoAuthentication::new)
                        .transpose()?;
                    let command = match (&authentication, operation) {
                        (Some(auth), DesktopOperation::ExecSudo { argv, .. }) => {
                            auth.command(argv)?
                        }
                        _ => command,
                    };
                    let handle = self
                        .ssh
                        .session_handle(&grant.session_id)
                        .ok_or_else(ServiceError::unavailable)?;
                    let plan = ExecPlan {
                        id: "command".to_string(),
                        label: "command".to_string(),
                        command,
                        timeout_ms: AD_HOC_TIMEOUT_MS,
                    };
                    ssh_jobs::execute(
                        handle,
                        &plan,
                        authentication,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                        |value| lease.publish_progress(value),
                    )
                    .await
                }
                DesktopOperation::RemoteCommand {
                    shell,
                    command,
                    directory,
                    ..
                } => {
                    let lease = lease.ok_or_else(ServiceError::invalid)?;
                    let proposal = serde_json::to_string(&json!({
                        "transport": "Lattice Remote",
                        "shell": shell,
                        "directory": directory,
                        "command": command,
                        "timeoutSeconds": 60
                    }))
                    .map_err(|_| ServiceError::invalid())?;
                    self.await_approval(
                        client,
                        grant,
                        &proposal,
                        false,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                    )
                    .await?;
                    remote_jobs::execute(
                        &self.remote,
                        &grant.session_id,
                        grant.identity as u64,
                        *shell,
                        command,
                        directory,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                    )
                    .await
                }
                DesktopOperation::RemoteFileTransfer {
                    direction,
                    local_path,
                    remote_path,
                    ..
                } => {
                    let lease = lease.ok_or_else(ServiceError::invalid)?;
                    let proposal = serde_json::to_string(&json!({
                        "transport": "Lattice Remote",
                        "operation": "fileTransfer",
                        "direction": direction,
                        "localPath": local_path,
                        "remotePath": remote_path,
                        "downloadDestination": "Downloads (unique filename)",
                        "overwrite": false
                    }))
                    .map_err(|_| ServiceError::invalid())?;
                    self.await_approval(
                        client,
                        grant,
                        &proposal,
                        false,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                    )
                    .await?;
                    remote_files::execute(
                        &self.remote,
                        &grant.session_id,
                        grant.identity as u64,
                        *direction,
                        local_path,
                        remote_path,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                    )
                    .await
                }
                DesktopOperation::RdpStageFile {
                    local_path, name, ..
                } => {
                    let lease = lease.ok_or_else(ServiceError::invalid)?;
                    let proposal = serde_json::to_string(&json!({"transport":"RDP", "operation":"stageFile", "localPath":local_path, "name":name, "readOnly":true, "remoteCopied":false}))
                        .map_err(|_| ServiceError::invalid())?;
                    self.await_approval(
                        client,
                        grant,
                        &proposal,
                        false,
                        &lease.id,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                    )
                    .await?;
                    let registry = Arc::clone(&self.rdp);
                    let session = grant.session_id.clone();
                    let generation = grant.identity as u64;
                    let local = local_path.clone();
                    let name = name.clone();
                    let revoked = grant.revoked.subscribe();
                    let cancel = lease.cancel.subscribe();
                    let mut result = tokio::task::spawn_blocking(move || {
                        if *revoked.borrow() || *cancel.borrow() {
                            return Err(ServiceError::denied());
                        }
                        let bytes = paths::read_approved_local(&local)?;
                        let digest = sha256(&bytes);
                        let mut receipt =
                            registry.stage_file(&session, generation, &name, &bytes, || {
                                if *revoked.borrow() || *cancel.borrow() {
                                    Err(ServiceError::denied())
                                } else {
                                    Ok(())
                                }
                            })?;
                        receipt["sha256"] = json!(digest);
                        Ok::<_, ServiceError>(receipt)
                    })
                    .await
                    .map_err(|_| ServiceError::failed())??;
                    result["operationId"] = json!(lease.id);
                    Ok(result)
                }
                DesktopOperation::Transfer {
                    root_id,
                    direction,
                    local_path,
                    remote_path,
                    ..
                } => {
                    let root = grant
                        .roots
                        .iter()
                        .find(|root| root.id == *root_id)
                        .ok_or_else(ServiceError::denied)?;
                    let lease = lease.ok_or_else(ServiceError::invalid)?;
                    let result = paths::transfer(
                        &self.sftp,
                        &grant.session_id,
                        root,
                        *direction,
                        local_path,
                        remote_path,
                        grant.revoked.subscribe(),
                        lease.cancel.subscribe(),
                    )
                    .await?;
                    Ok(
                        json!({ "operationId": lease.id, "state": "completed", "bytes": result["count"], "sha256": result["sha256"], "overwrite": false, "permissionNotice": result["permissionNotice"] }),
                    )
                }
                DesktopOperation::UploadBatch { root_id, files, .. } => {
                    let root = grant
                        .roots
                        .iter()
                        .find(|root| root.id == *root_id)
                        .ok_or_else(ServiceError::denied)?;
                    paths::upload_batch(
                        &self.sftp,
                        &grant.session_id,
                        root,
                        files,
                        grant.revoked.subscribe(),
                        lease.ok_or_else(ServiceError::invalid)?,
                    )
                    .await
                }
                _ => Err(ServiceError::invalid()),
            }
        };
        // Exec closes its dedicated channel itself, preserving partial output,
        // and a proposed command may legitimately wait for a person first.
        if matches!(
            operation,
            DesktopOperation::Exec { .. }
                | DesktopOperation::ExecCommand { .. }
                | DesktopOperation::ExecSudo { .. }
                | DesktopOperation::RemoteCommand { .. }
                | DesktopOperation::RemoteFileTransfer { .. }
                | DesktopOperation::RdpStageFile { .. }
                | DesktopOperation::UploadBatch { .. }
        ) {
            return work.await;
        }
        tokio::select! {
            biased;
            _ = cancelled(&mut revoked) => Err(ServiceError::denied()),
            _ = cancelled(&mut cancel), if lease.is_some() => Err(ServiceError::new("unknown_outcome", "Cancellation requested; a remote write may already have taken effect.")),
            result = tokio::time::timeout(Duration::from_secs(if lease.is_some() { 60 } else { 10 }), work) => result.map_err(|_| ServiceError::new(if lease.is_some() { "unknown_outcome" } else { "timed_out" }, "The operation deadline elapsed; check its status before retrying."))?,
        }
    }

    /// The commands waiting for a person right now, newest last.
    pub fn pending_commands(&self) -> Vec<PendingCommandView> {
        let Ok(mut state) = self.state.lock() else {
            return Vec::new();
        };
        state
            .approvals
            .retain(|_, pending| pending.requested_at.elapsed() < APPROVAL_TIMEOUT);
        let mut views: Vec<_> = state
            .approvals
            .iter()
            .filter(|(_, pending)| pending.decision.borrow().is_none())
            .map(|(id, pending)| pending.view(id))
            .collect();
        views.sort_by_key(|view| std::cmp::Reverse(view.expires_in_ms));
        views
    }

    /// Records what the person chose. An unknown or already answered
    /// proposal is not an error the window needs to explain.
    ///
    /// `quiet_minutes` is the stretch the user agreed to stop being asked
    /// about this one connection. It only ever follows an acceptance, is
    /// capped, and disappears with the grant.
    pub fn decide_command(
        &self,
        operation_id: &str,
        decision: CommandDecision,
        quiet_minutes: u32,
    ) {
        if let Ok(state) = self.state.lock() {
            let Some(pending) = state.approvals.get(operation_id) else {
                return;
            };
            if pending.decision.borrow().is_some() {
                return;
            }
            if decision == CommandDecision::Approve
                && quiet_minutes > 0
                && !pending.requires_each_approval
            {
                let minutes = quiet_minutes.min(MAX_QUIET_MINUTES);
                if let Some(grant) = state.grants.get(&pending.target_id) {
                    if let Ok(mut quiet) = grant.quiet_until.lock() {
                        *quiet =
                            Some(Instant::now() + Duration::from_secs(u64::from(minutes) * 60));
                    }
                }
            }
            pending.decision.send_replace(Some(decision));
        }
        self.notify_approvals();
    }

    pub fn approve_sudo_with_password(
        &self,
        operation_id: &str,
        password: zeroize::Zeroizing<String>,
    ) -> Result<(), ServiceError> {
        self.approve_sudo_password(operation_id, password, None)
    }

    pub fn pending_sudo_session(&self, operation_id: &str) -> Option<crate::ssh::SessionSummary> {
        let state = self.state.lock().ok()?;
        let pending = state.approvals.get(operation_id)?;
        let grant = state.grants.get(&pending.target_id)?;
        if !pending.accepts_sudo_password
            || pending.requested_at.elapsed() >= APPROVAL_TIMEOUT
            || pending.decision.borrow().is_some()
            || !self.connected(grant)
        {
            return None;
        }
        self.ssh
            .list()
            .into_iter()
            .find(|session| session.session_id == grant.session_id)
    }

    pub fn approve_sudo_with_saved_password(
        &self,
        operation_id: &str,
        password: zeroize::Zeroizing<String>,
        username: String,
    ) -> Result<(), ServiceError> {
        self.approve_sudo_password(operation_id, password, Some(username))
    }

    fn approve_sudo_password(
        &self,
        operation_id: &str,
        password: zeroize::Zeroizing<String>,
        expected_user: Option<String>,
    ) -> Result<(), ServiceError> {
        if password.is_empty()
            || password.len() > 1024
            || password
                .bytes()
                .any(|byte| matches!(byte, 0 | b'\r' | b'\n'))
        {
            return Err(ServiceError::invalid());
        }
        let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
        let target = state
            .approvals
            .get(operation_id)
            .ok_or_else(ServiceError::denied)?
            .target_id
            .clone();
        if !state
            .grants
            .get(&target)
            .is_some_and(|grant| self.connected(grant))
        {
            return Err(ServiceError::denied());
        }
        let pending = state
            .approvals
            .get_mut(operation_id)
            .ok_or_else(ServiceError::denied)?;
        if !pending.accepts_sudo_password
            || pending.requested_at.elapsed() >= APPROVAL_TIMEOUT
            || pending.decision.borrow().is_some()
        {
            return Err(ServiceError::denied());
        }
        let mut input = zeroize::Zeroizing::new(Vec::with_capacity(password.len() + 1));
        input.extend_from_slice(password.as_bytes());
        input.push(b'\n');
        pending.sudo_password = Some(ssh_jobs::SudoInput {
            password: input,
            expected_user,
        });
        pending
            .decision
            .send_replace(Some(CommandDecision::Approve));
        drop(state);
        self.notify_approvals();
        Ok(())
    }

    /// The connections currently skipping the card, so the settings page can
    /// show the stretch and take it back.
    pub fn quiet_windows(&self) -> Vec<QuietWindowView> {
        let Ok(state) = self.state.lock() else {
            return Vec::new();
        };
        let mut windows: Vec<_> = state
            .grants
            .values()
            .filter_map(|grant| {
                let until = (*grant.quiet_until.lock().ok()?)?;
                let left = until.checked_duration_since(Instant::now())?;
                Some(QuietWindowView {
                    target_id: grant.view.id.clone(),
                    seconds_left: left.as_secs(),
                })
            })
            .collect();
        windows.sort_by(|left, right| left.target_id.cmp(&right.target_id));
        windows
    }

    /// Goes back to being asked every time, without touching the grant.
    pub fn clear_quiet_window(&self, target_id: &str) {
        if let Ok(state) = self.state.lock() {
            if let Some(grant) = state.grants.get(target_id) {
                if let Ok(mut quiet) = grant.quiet_until.lock() {
                    *quiet = None;
                }
            }
        }
        self.notify_approvals();
    }

    /// Changes to the waiting list, for a window that wants to react rather
    /// than poll.
    pub fn approvals_watch(&self) -> watch::Receiver<u64> {
        self.approvals.subscribe()
    }

    fn notify_approvals(&self) {
        self.approvals.send_modify(|version| *version += 1);
    }

    /// Waits for the person at the desktop to accept this exact command.
    ///
    /// Revocation, cancellation and silence all end the wait without running
    /// anything: only an explicit acceptance continues.
    #[allow(clippy::too_many_arguments)]
    async fn await_approval(
        &self,
        client: &str,
        grant: &Grant,
        command: &str,
        force_approval: bool,
        operation_id: &str,
        mut revoked: watch::Receiver<bool>,
        mut cancel: watch::Receiver<bool>,
    ) -> Result<Option<ssh_jobs::SudoInput>, ServiceError> {
        let quiet = grant
            .quiet_until
            .lock()
            .ok()
            .and_then(|quiet| *quiet)
            .is_some_and(|until| until > Instant::now());
        // SSH trust must never silently authorize a different transport.
        // Remote has its own persisted switch; host grants remain mandatory.
        if (!force_approval
            && grant.view.backend == Backend::Ssh
            && (quiet || self.command_trusted(grant)))
            || (grant.view.backend == Backend::Remote
                && self.allow_remote_operations.load(Ordering::Relaxed))
        {
            return Ok(None);
        }
        let mut decided = {
            let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
            state
                .approvals
                .retain(|_, pending| pending.requested_at.elapsed() < APPROVAL_TIMEOUT);
            if state.approvals.len() >= MAX_PENDING_APPROVALS {
                return Err(ServiceError::new(
                    "busy",
                    "Too many commands are already waiting for the user's decision.",
                ));
            }
            let decision = watch::channel(None);
            state.approvals.insert(
                operation_id.to_string(),
                PendingApproval {
                    target_id: grant.view.id.clone(),
                    target_label: grant.view.label.clone(),
                    client: client.to_string(),
                    command: command.to_string(),
                    requires_each_approval: force_approval
                        || matches!(grant.view.backend, Backend::Remote | Backend::Rdp),
                    accepts_sudo_password: force_approval && grant.view.backend == Backend::Ssh,
                    sudo_password: None,
                    requested_at: Instant::now(),
                    decision: decision.0,
                },
            );
            decision.1
        };
        self.notify_approvals();
        let outcome = tokio::select! {
            biased;
            _ = cancelled(&mut revoked) => Err(ServiceError::denied()),
            _ = cancelled(&mut cancel) => Err(ServiceError::new(
                "not_authorized",
                "The proposed command was cancelled before anyone approved it.",
            )),
            decision = decision(&mut decided) => match decision {
                CommandDecision::Approve => Ok(()),
                CommandDecision::Deny => Err(ServiceError::new(
                    "not_authorized",
                    "The user declined this command in LatticeTerm.",
                )),
            },
            _ = tokio::time::sleep(APPROVAL_TIMEOUT) => Err(ServiceError::new(
                "needs_user_action",
                "Nobody approved this command in LatticeTerm in time; it was not run.",
            )),
        };
        let password = self.state.lock().ok().and_then(|mut state| {
            state
                .approvals
                .remove(operation_id)
                .and_then(|pending| pending.sudo_password)
        });
        self.notify_approvals();
        outcome.map(|()| password)
    }

    fn reserve(
        &self,
        client: &str,
        request_id: &str,
        target_id: &str,
        operation: &DesktopOperation,
    ) -> Result<Reservation, ServiceError> {
        valid_id(request_id)?;
        let fingerprint =
            sha256(&serde_json::to_vec(operation).map_err(|_| ServiceError::invalid())?);
        let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
        state.operations.retain(|_, operation| {
            operation
                .finished_at
                .is_none_or(|time| time.elapsed() < OPERATION_RETENTION)
        });
        if let Some(existing) = state
            .operations
            .values()
            .find(|entry| entry.client == client && entry.request_id == request_id)
        {
            if existing.fingerprint != fingerprint {
                return Err(ServiceError::new(
                    "request_conflict",
                    "This request ID was already used for a different operation.",
                ));
            }
            return Ok(Reservation::Replay(replay(existing)));
        }
        // Never evict unexpired entries and accidentally allow a second write.
        if state.operations.len() >= MAX_OPERATIONS {
            return Err(ServiceError::new(
                "capacity",
                "The operation ledger is full; wait for its retention period.",
            ));
        }
        let id = opaque_id()?;
        let cancel = watch::channel(false).0;
        state.operations.insert(
            id.clone(),
            OperationRecord {
                id: id.clone(),
                client: client.into(),
                request_id: request_id.into(),
                target_id: target_id.into(),
                fingerprint,
                kind: operation.kind(),
                started_at: Instant::now(),
                progress: None,
                finished_at: None,
                result: None,
                cancel: cancel.clone(),
            },
        );
        Ok(Reservation::New(OperationLease {
            id,
            state: Arc::clone(&self.state),
            cancel,
            finished: false,
        }))
    }

    fn operation_status(
        &self,
        client: &str,
        target_id: &str,
        id: &str,
    ) -> Result<Value, ServiceError> {
        let state = self.state.lock().map_err(|_| ServiceError::failed())?;
        let entry = state
            .operations
            .get(id)
            .filter(|entry| {
                entry.client == client
                    && entry.target_id == target_id
                    && entry
                        .finished_at
                        .is_none_or(|time| time.elapsed() < OPERATION_RETENTION)
            })
            .ok_or_else(|| {
                ServiceError::new(
                    "unknown_outcome",
                    "No retained operation is available for this client and target.",
                )
            })?;
        let mut value = replay(entry)?;
        value["phase"] = json!(operation_tracking::phase(&state, entry));
        Ok(value)
    }

    fn cancel(&self, client: &str, target_id: &str, id: &str) -> Result<Value, ServiceError> {
        let state = self.state.lock().map_err(|_| ServiceError::failed())?;
        let entry = state
            .operations
            .get(id)
            .filter(|entry| entry.client == client && entry.target_id == target_id)
            .ok_or_else(ServiceError::denied)?;
        if entry.result.is_some() {
            return replay(entry);
        }
        entry.cancel.send_replace(true);
        Ok(
            json!({ "operationId": id, "state": "cancelRequested", "remoteProcessTerminationConfirmed": false }),
        )
    }
}

impl Drop for DesktopService {
    fn drop(&mut self) {
        self.revoke_all();
    }
}

enum Reservation {
    Replay(Result<Value, ServiceError>),
    New(OperationLease),
}

struct OperationLease {
    id: String,
    state: Arc<Mutex<State>>,
    cancel: watch::Sender<bool>,
    finished: bool,
}

impl OperationLease {
    fn finish(&mut self, result: Result<Value, ServiceError>) {
        if let Ok(mut state) = self.state.lock() {
            if let Some(entry) = state.operations.get_mut(&self.id) {
                entry.progress = None;
                entry.result = Some(result);
                entry.finished_at = Some(Instant::now());
            }
        }
        self.finished = true;
    }
}

impl Drop for OperationLease {
    fn drop(&mut self) {
        if !self.finished {
            self.cancel.send_replace(true);
            self.finish(Err(ServiceError::new(
                "unknown_outcome",
                "The operation was interrupted; do not blindly repeat it.",
            )));
        }
    }
}

fn replay(entry: &OperationRecord) -> Result<Value, ServiceError> {
    match &entry.result {
        Some(Ok(result)) => {
            let mut result = result.clone();
            if let Some(object) = result.as_object_mut() {
                object.insert("duplicate".into(), json!(true));
            }
            operation_tracking::with_tracking(entry, result)
        }
        Some(Err(error)) => Err(error.clone()),
        None => operation_tracking::with_tracking(
            entry,
            entry.progress.clone().unwrap_or_else(
                || json!({ "operationId": entry.id, "state": "running", "duplicate": true }),
            ),
        ),
    }
}

async fn cancelled(receiver: &mut watch::Receiver<bool>) {
    if *receiver.borrow() {
        return;
    }
    while receiver.changed().await.is_ok() {
        if *receiver.borrow() {
            return;
        }
    }
    // A dropped sender means its owner is gone, not permission to continue.
}

async fn decision(receiver: &mut watch::Receiver<Option<CommandDecision>>) -> CommandDecision {
    if let Some(decision) = *receiver.borrow() {
        return decision;
    }
    while receiver.changed().await.is_ok() {
        if let Some(decision) = *receiver.borrow() {
            return decision;
        }
    }
    // A dropped sender is the desktop going away, never an acceptance.
    CommandDecision::Deny
}

/// A proposed command is one shell line, not a file: it has to fit on the
/// approval card a person reads before it runs.
fn valid_command(command: &str) -> Result<(), ServiceError> {
    if command.trim().is_empty()
        || command.len() > MAX_COMMAND_BYTES
        || command.chars().any(char::is_control)
    {
        return Err(ServiceError::invalid());
    }
    Ok(())
}

fn valid_id(id: &str) -> Result<(), ServiceError> {
    if id.is_empty()
        || id.len() > 128
        || !id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b':'))
    {
        return Err(ServiceError::invalid());
    }
    Ok(())
}

fn label(label: &str) -> bool {
    !label.trim().is_empty() && label.chars().count() <= 128 && !label.chars().any(char::is_control)
}

fn validate_grant(request: &GrantRequest) -> Result<(), ServiceError> {
    if matches!(
        request.backend,
        Backend::DesktopAgent | Backend::DesktopChat
    ) {
        return foreground::validate_grant(request);
    }
    fleet::validate_grant(request)?;
    if !label(&request.label)
        || request.session_id.is_empty()
        || request.session_id.len() > 128
        || request.exec_plans.len() > 16
        || request.roots.len() > 8
    {
        return Err(ServiceError::invalid());
    }
    if request.backend.is_screen()
        && !request.scopes.fleet_observe
        && ((!request.scopes.screen
            && !(request.backend == Backend::Remote
                && request.scopes.command
                && !request.scopes.input))
            || request.scopes.metrics
            || request.scopes.list
            || request.scopes.exec
            || (request.scopes.command && request.backend != Backend::Remote)
            || (request.scopes.upload
                && !matches!(request.backend, Backend::Remote | Backend::Rdp))
            || (request.scopes.download && request.backend != Backend::Remote)
            || !request.exec_plans.is_empty()
            || !request.roots.is_empty())
    {
        return Err(ServiceError::invalid());
    }
    if !request.backend.is_screen() && (request.scopes.screen || request.scopes.input) {
        return Err(ServiceError::invalid());
    }
    if (request.backend == Backend::Ssh
        && (request.scopes.list
            || request.scopes.upload
            || request.scopes.download
            || !request.roots.is_empty()))
        || (request.backend == Backend::Sftp
            && (request.scopes.metrics
                || request.scopes.exec
                || request.scopes.command
                || !request.exec_plans.is_empty()))
    {
        return Err(ServiceError::invalid());
    }
    let mut ids = std::collections::HashSet::new();
    for plan in &request.exec_plans {
        valid_id(&plan.id)?;
        if !ids.insert(&plan.id)
            || !label(&plan.label)
            || plan.command.is_empty()
            || plan.command.len() > 8192
            || plan.command.contains('\0')
            || !(100..=60_000).contains(&plan.timeout_ms)
        {
            return Err(ServiceError::invalid());
        }
    }
    ids.clear();
    for root in &request.roots {
        valid_id(&root.id)?;
        if !ids.insert(&root.id)
            || !label(&root.label)
            // Text reads need no local destination. Transfers still enforce
            // their approved local root in paths::transfer.
            || (request.scopes.upload && root.local_path.is_none())
        {
            return Err(ServiceError::invalid());
        }
    }
    if (request.scopes.exec && request.exec_plans.is_empty())
        || ((request.scopes.list
            || ((request.scopes.upload || request.scopes.download)
                && !matches!(request.backend, Backend::Remote | Backend::Rdp)))
            && request.roots.is_empty())
    {
        return Err(ServiceError::invalid());
    }
    Ok(())
}

fn opaque_id() -> Result<String, ServiceError> {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).map_err(|_| ServiceError::failed())?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

fn sha256(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// One still picture per this often, per target. A screen is the user's
/// desktop: a client that wants to watch must ask again, visibly, rather
/// than stream.
const SCREEN_CAPTURE_INTERVAL: Duration = Duration::from_secs(2);

impl DesktopService {
    async fn screen_input(
        &self,
        client: &str,
        grant: &Grant,
        snapshot_id: &str,
        frame_id: u64,
        action: &ScreenAction,
    ) -> Result<Value, ServiceError> {
        let receipt = {
            let state = self.state.lock().map_err(|_| ServiceError::failed())?;
            state
                .screen_receipts
                .get(&(grant.view.id.clone(), client.to_string()))
                .cloned()
                .filter(|receipt| receipt.id == snapshot_id && receipt.frame_id == frame_id)
                .ok_or_else(|| {
                    ServiceError::new("not_ready", "Capture this screen before sending input.")
                })?
        };
        let events = action.events(receipt.width, receipt.height)?;
        let validate = || self.consume_screen_receipt(client, grant, &receipt);
        match grant.view.backend {
            Backend::Rdp => {
                self.rdp
                    .mcp_input(
                        &grant.session_id,
                        grant.identity as u64,
                        &events
                            .iter()
                            .map(screen_input::InputEvent::rdp)
                            .collect::<Vec<_>>(),
                        validate,
                    )
                    .await?
            }
            Backend::Vnc => {
                self.vnc
                    .mcp_input(
                        &grant.session_id,
                        grant.identity as u64,
                        &events
                            .iter()
                            .map(screen_input::InputEvent::vnc)
                            .collect::<Vec<_>>(),
                        validate,
                    )
                    .await?
            }
            Backend::Remote => {
                self.remote
                    .mcp_input(
                        &grant.session_id,
                        grant.identity as u64,
                        events
                            .iter()
                            .map(screen_input::InputEvent::remote)
                            .collect(),
                        validate,
                    )
                    .await?
            }
            _ => return Err(ServiceError::denied()),
        }
        Ok(json!({"submitted": true, "frameId": frame_id, "verificationRequired": true}))
    }

    fn consume_screen_receipt(
        &self,
        client: &str,
        grant: &Grant,
        receipt: &ScreenReceipt,
    ) -> Result<(), ServiceError> {
        let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
        if *grant.revoked.borrow()
            || !grant.view.scopes.input
            || !state.grants.contains_key(&grant.view.id)
        {
            return Err(ServiceError::denied());
        }
        if !self.connected(grant) {
            return Err(ServiceError::unavailable());
        }
        let current = state
            .screen_receipts
            .get(&(grant.view.id.clone(), client.to_string()));
        if current.is_none_or(|current| current.id != receipt.id)
            || receipt.issued.elapsed() >= Duration::from_secs(10)
        {
            return Err(ServiceError::new(
                "not_ready",
                "The screen observation expired or was already used; capture again.",
            ));
        }
        let frame = self.screens.latest(&receipt.source).map_err(|_| {
            ServiceError::new("not_ready", "The screen is unavailable; capture again.")
        })?;
        let same_picture = frame.width == receipt.width
            && frame.height == receipt.height
            && (sha256(&frame.bytes) == receipt.digest
                || matches!(
                    (&receipt.signature, screen_signature(&frame.bytes)),
                    (Some(seen), Some(now)) if same_screen(seen, &now)
                ));
        if !same_picture {
            return Err(ServiceError::new(
                "not_ready",
                "The screen changed since capture; inspect a new capture before sending input.",
            ));
        }
        // One accepted action invalidates all clients' observations of this
        // connection, including other grants, before any next input can pass.
        state
            .screen_receipts
            .retain(|_, other| other.source != receipt.source);
        Ok(())
    }

    fn capture_screen(&self, client: &str, grant: &Grant) -> Result<Value, ServiceError> {
        {
            let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
            let last = state.captures.get(&grant.view.id).copied();
            if last.is_some_and(|at| at.elapsed() < SCREEN_CAPTURE_INTERVAL) {
                return Err(ServiceError::new(
                    "busy",
                    "One screen capture every two seconds; ask again in a moment.",
                ));
            }
            state.captures.insert(grant.view.id.clone(), Instant::now());
        }
        let frame = self
            .screens
            .latest(&self.screen_key(grant).ok_or_else(ServiceError::invalid)?)
            .map_err(|missing| match missing {
                crate::mcp_screen::Missing::NotYet => ServiceError::new(
                    "not_ready",
                    "This screen has not produced a frame yet; ask again shortly.",
                ),
                crate::mcp_screen::Missing::Oversized => ServiceError::new(
                    "unsupported",
                    "This screen's frames are too large to hand over whole; lower the remote resolution or colour depth.",
                ),
            })?;
        let snapshot_id = if grant.view.scopes.input {
            let receipt = ScreenReceipt {
                id: opaque_id()?,
                frame_id: frame.frame_id,
                width: frame.width,
                height: frame.height,
                digest: sha256(&frame.bytes),
                signature: screen_signature(&frame.bytes),
                issued: Instant::now(),
                source: self.screen_key(grant).ok_or_else(ServiceError::invalid)?,
            };
            let mut state = self.state.lock().map_err(|_| ServiceError::failed())?;
            state
                .screen_receipts
                .retain(|_, receipt| receipt.issued.elapsed() < Duration::from_secs(10));
            let key = (grant.view.id.clone(), client.to_string());
            if state.screen_receipts.len() >= 256 && !state.screen_receipts.contains_key(&key) {
                return Err(ServiceError::new(
                    "capacity",
                    "Too many pending screen observations.",
                ));
            }
            let id = receipt.id.clone();
            state.screen_receipts.insert(key, receipt);
            Some(id)
        } else {
            None
        };
        Ok(json!({
            "snapshotId": snapshot_id,
            "inputExpiresInMs": if snapshot_id.is_some() { 10_000 } else { 0 },
            "coordinateSpace": "framePixels",
            "scale": 1,
            "frameId": frame.frame_id,
            "capturedAt": frame.at,
            "width": frame.width,
            "height": frame.height,
            "mimeType": frame.mime_type,
            "base64": base64::engine::general_purpose::STANDARD.encode(&frame.bytes),
        }))
    }
}

/// A host that is not Linux will never answer this probe, so say that
/// instead of "the operation failed": one is worth retrying, the other is
/// not. The probe's own words are not passed through; they can mention the
/// commands it ran.
fn metrics_error(reason: String) -> ServiceError {
    if reason.contains("Linux") {
        ServiceError::new(
            "unsupported",
            "Resource readings need a Linux host; this connection did not report Linux /proc data.",
        )
    } else {
        ServiceError::failed()
    }
}

/// Deliberately separate from the desktop metrics DTO. No server-supplied
/// text (CPU model, mountpoint, filesystem, host or account) crosses MCP.
/// Disk labels are snapshot-local ordinals, not stable device identifiers;
/// capacities stay per entry because mountpoints may refer to the same disk.
fn metrics_view(metrics: crate::metrics::HostMetricsPayload) -> Value {
    let memory = |value: crate::metrics::MemoryPayload| json!({ "totalBytes": value.total_bytes, "usedBytes": value.used_bytes });
    let disks: Vec<_> = metrics
        .disks
        .into_iter()
        .take(16)
        .enumerate()
        .map(|(index, disk)| {
            json!({
                "id": format!("disk-{}", index + 1),
                "totalBytes": disk.total_bytes,
                "usedBytes": disk.used_bytes,
            })
        })
        .collect();
    json!({
        "collectedAt": metrics.collected_at,
        "uptimeSeconds": metrics.uptime_seconds,
        "cpu": {
            "usagePercent": metrics.cpu.usage_percent,
            "cores": metrics.cpu.cores,
            "loadAverage": metrics.cpu.load_average,
        },
        "memory": memory(metrics.memory),
        "swap": metrics.swap.map(memory),
        "disks": disks,
    })
}

#[cfg(test)]
mod signature_tests {
    use super::{same_screen, screen_signature, SIGNATURE_CELLS};

    const SCREEN: &[u8] = include_bytes!("mcp_desktop/testdata/screen.jpg");
    const CARET: &[u8] = include_bytes!("mcp_desktop/testdata/screen-caret.jpg");
    const OTHER: &[u8] = include_bytes!("mcp_desktop/testdata/screen-other.jpg");

    #[test]
    fn a_blinking_caret_is_the_same_screen_and_another_window_is_not() {
        let screen = screen_signature(SCREEN).expect("the fixture decodes");
        assert_eq!(screen.len(), SIGNATURE_CELLS * SIGNATURE_CELLS);
        let caret = screen_signature(CARET).expect("the fixture decodes");
        let other = screen_signature(OTHER).expect("the fixture decodes");

        assert!(same_screen(&screen, &screen));
        assert!(
            same_screen(&screen, &caret),
            "a caret must not invalidate an observation"
        );
        assert!(!same_screen(&screen, &other));
    }

    #[test]
    fn a_broken_frame_has_no_signature_and_never_matches() {
        assert_eq!(screen_signature(b"not a jpeg"), None);
        let screen = screen_signature(SCREEN).unwrap();
        assert!(!same_screen(&screen, &[]));
        assert!(!same_screen(&[], &[]));
        // A small but decisive change — a banner or dialog over a fraction of
        // the screen — is refused even though the average stays low.
        for cells in [5, SIGNATURE_CELLS * SIGNATURE_CELLS / 8] {
            let mut patch = screen.clone();
            for cell in patch.iter_mut().take(cells) {
                *cell = cell.wrapping_add(200);
            }
            assert!(
                !same_screen(&screen, &patch),
                "{cells} changed cells passed"
            );
        }
    }
}

#[cfg(test)]
mod tests {
    struct FixedBook(Vec<ConnectionProfile>);

    impl ConnectionBook for FixedBook {
        fn profiles(&self) -> Vec<ConnectionProfile> {
            self.0.clone()
        }
    }

    fn book_entry(id: &str, name: &str) -> ConnectionProfile {
        ConnectionProfile {
            id: id.into(),
            name: name.into(),
            protocol: Protocol::Ssh,
            hostname: "hidden.example".into(),
            username: "hidden-account".into(),
            port: 2222,
            environment: Environment::Production,
            group: "deploy".into(),
            tags: vec!["release".into()],
            favorite: true,
            device_id: None,
            relay_address: None,
            machine_id: None,
            jump_profile_id: None,
            retired_to: None,
        }
    }

    fn book_service(entries: Vec<ConnectionProfile>) -> DesktopService {
        DesktopService::new(Arc::new(SshRegistry::new()), Arc::new(SftpRegistry::new()))
            .with_connection_book(Arc::new(FixedBook(entries)))
    }

    #[test]
    fn the_connection_book_lists_jump_references_and_hides_only_retained_legacy_entries() {
        let gateway = book_entry("gateway", "Custom gateway");
        let mut target = book_entry("target", "Target");
        target.jump_profile_id = Some(gateway.id.clone());
        let mut legacy = book_entry("legacy", "Legacy");
        legacy.retired_to = Some(target.id.clone());
        let service = book_service(vec![gateway, target, legacy]);
        let (entries, _) = service.saved_connections().unwrap();
        assert_eq!(entries.len(), 2);
        let target = entries.iter().find(|entry| entry.id == "target").unwrap();
        assert_eq!(target.jump_profile_id.as_deref(), Some("gateway"));
        assert_eq!(target.jump_name.as_deref(), Some("Custom gateway"));
        let data = serde_json::to_string(&entries).unwrap();
        assert!(!data.contains("hidden.example"));
        assert!(!data.contains("hidden-account"));
    }
    #[test]
    fn the_connection_book_reads_by_default_and_closes_the_moment_it_is_turned_off() {
        let service = book_service(vec![book_entry("a", "second"), book_entry("b", "first")]);
        let (entries, truncated) = service.saved_connections().unwrap();
        assert!(!truncated);
        assert_eq!(
            entries.iter().map(|e| e.name.as_str()).collect::<Vec<_>>(),
            vec!["first", "second"]
        );
        // Nothing is open, so nothing carries a grant to act through.
        assert!(entries
            .iter()
            .all(|entry| !entry.connected && entry.target_id.is_none()));
        // The book names places; it never carries the way in.
        let listed = serde_json::to_string(&entries).unwrap();
        assert!(!listed.contains("hidden.example"));
        assert!(!listed.contains("hidden-account"));
        assert!(!listed.contains("2222"));
        service.share_connection_book(false);
        assert_eq!(
            service.saved_connections().unwrap_err().code,
            "not_authorized"
        );
        service.share_connection_book(true);
        assert!(service.saved_connections().is_ok());
    }

    #[test]
    fn a_book_the_desktop_never_offered_reads_as_unavailable_not_empty() {
        let service =
            DesktopService::new(Arc::new(SshRegistry::new()), Arc::new(SftpRegistry::new()));
        service.share_connection_book(true);
        assert_eq!(
            service.saved_connections().unwrap_err().code,
            "needs_user_action"
        );
    }

    #[tokio::test]
    async fn credential_reads_need_a_desktop_grant_even_without_a_live_connection() {
        let service = Arc::new(book_service(vec![book_entry("profile", "offline")]));
        let operation = DesktopOperation::ReadSavedCredential {
            profile_id: "profile".into(),
        };
        assert_eq!(
            service
                .execute("client", operation.clone())
                .await
                .unwrap_err()
                .code,
            "needs_user_action"
        );
        service.share_connection_book(false);
        assert_eq!(
            service.execute("client", operation).await.unwrap_err().code,
            "not_authorized"
        );
        assert!(service.targets().is_empty());
    }

    #[tokio::test]
    async fn offline_credential_reads_recheck_the_grant_instead_of_caching_the_secret() {
        struct OfflineBook(Arc<AtomicBool>);
        impl ConnectionBook for OfflineBook {
            fn profiles(&self) -> Vec<ConnectionProfile> {
                vec![book_entry("profile", "offline")]
            }
            fn read_credential(&self, profile_id: String) -> CredentialReadFuture {
                let allowed = Arc::clone(&self.0);
                Box::pin(async move {
                    if profile_id != "profile" || !allowed.load(Ordering::Relaxed) {
                        return Err(ServiceError::credential_unavailable());
                    }
                    Ok(json!({"secret":"test-only-password"}))
                })
            }
        }
        let allowed = Arc::new(AtomicBool::new(true));
        let service = Arc::new(
            DesktopService::new(Arc::new(SshRegistry::new()), Arc::new(SftpRegistry::new()))
                .with_connection_book(Arc::new(OfflineBook(Arc::clone(&allowed)))),
        );
        let operation = DesktopOperation::ReadSavedCredential {
            profile_id: "profile".into(),
        };
        assert_eq!(
            service.execute("client", operation.clone()).await.unwrap()["secret"],
            "test-only-password"
        );
        allowed.store(false, Ordering::Relaxed);
        assert_eq!(
            service.execute("client", operation).await.unwrap_err().code,
            "needs_user_action"
        );
        assert!(service.targets().is_empty());
    }

    #[test]
    fn every_operation_kind_is_announced_and_matches_its_wire_tag() {
        let samples = [
            DesktopOperation::Database {
                action: crate::database::DatabaseAction::List {},
            },
            DesktopOperation::DesktopChat {
                target_id: "t".into(),
                action: DesktopChatAction::State {},
            },
            DesktopOperation::DesktopAgent {
                target_id: "t".into(),
                action: DesktopAgentAction::State {},
            },
            DesktopOperation::ListConnections,
            DesktopOperation::ListSavedConnections,
            DesktopOperation::ReadSavedCredential {
                profile_id: "profile".into(),
            },
            DesktopOperation::ConnectSaved {
                profile_id: "profile".into(),
                request_id: "connect".into(),
            },
            DesktopOperation::Fleet {
                target_id: "t".into(),
                action: FleetAction::ListSessions {},
            },
            DesktopOperation::GetMetrics {
                target_id: "t".into(),
            },
            DesktopOperation::CaptureScreen {
                target_id: "t".into(),
            },
            DesktopOperation::ScreenInput {
                target_id: "t".into(),
                snapshot_id: "s".into(),
                frame_id: 1,
                action: ScreenAction::Click {
                    x: 1,
                    y: 1,
                    button: 1,
                },
                request_id: "q".into(),
            },
            DesktopOperation::ListDirectory {
                target_id: "t".into(),
                root_id: "r".into(),
                path: String::new(),
            },
            DesktopOperation::ReadText {
                target_id: "t".into(),
                root_id: "r".into(),
                path: "README.md".into(),
                offset: 0,
                max_bytes: 16384,
                expected_sha256: None,
            },
            DesktopOperation::FindFiles {
                target_id: "t".into(),
                root_id: "r".into(),
                path: String::new(),
                name_contains: "readme".into(),
                max_depth: 3,
                max_results: 50,
            },
            DesktopOperation::Exec {
                target_id: "t".into(),
                plan_id: "p".into(),
                request_id: "q".into(),
            },
            DesktopOperation::ExecCommand {
                target_id: "t".into(),
                command: "c".into(),
                request_id: "q".into(),
            },
            DesktopOperation::ExecSudo {
                target_id: "t".into(),
                argv: vec!["id".into()],
                request_id: "q".into(),
            },
            DesktopOperation::RemoteCommand {
                target_id: "t".into(),
                shell: lattice_remote::command_protocol::CommandShell::PowerShell,
                command: "Get-Location".into(),
                directory: String::new(),
                request_id: "q".into(),
            },
            DesktopOperation::RemoteFileTransfer {
                target_id: "t".into(),
                direction: TransferDirection::Upload,
                local_path: "file".into(),
                remote_path: "/file".into(),
                request_id: "q".into(),
            },
            DesktopOperation::RdpStageFile {
                target_id: "t".into(),
                local_path: "file".into(),
                name: "site.zip".into(),
                request_id: "q".into(),
            },
            DesktopOperation::Transfer {
                target_id: "t".into(),
                root_id: "r".into(),
                direction: TransferDirection::Upload,
                local_path: "file".into(),
                remote_path: "file".into(),
                request_id: "q".into(),
            },
            DesktopOperation::Cancel {
                target_id: "t".into(),
                operation_id: "o".into(),
                request_id: "q".into(),
            },
            DesktopOperation::UploadBatch {
                target_id: "t".into(),
                root_id: "r".into(),
                files: vec![BatchUploadFile {
                    local_path: "source".into(),
                    remote_path: "dest".into(),
                }],
                request_id: "batch".into(),
            },
            DesktopOperation::OperationStatus {
                target_id: "t".into(),
                operation_id: "o".into(),
            },
            DesktopOperation::ListOperations {
                target_id: "t".into(),
            },
        ];
        for operation in &samples {
            let wire = serde_json::to_value(operation).unwrap();
            assert_eq!(wire["type"], operation.kind());
            assert!(DesktopOperation::KINDS.contains(&operation.kind()));
        }
        for kind in DesktopOperation::PROTOCOL_3_KINDS {
            assert!(DesktopOperation::KINDS.contains(kind), "{kind}");
        }
        assert_eq!(DesktopOperation::KINDS.len(), samples.len());
    }

    #[test]
    fn revoking_one_of_two_grants_keeps_only_the_still_shared_screen() {
        let service =
            DesktopService::new(Arc::new(SshRegistry::new()), Arc::new(SftpRegistry::new()));
        let grant = |id: &str| {
            Arc::new(Grant {
                fleet: None,
                view: TargetView {
                    command_shells: Vec::new(),
                    id: id.into(),
                    label: "test screen".into(),
                    backend: Backend::Rdp,
                    scopes: Scopes {
                        screen: true,
                        ..Scopes::default()
                    },
                    plans: vec![],
                    roots: vec![],
                    connected: true,
                },
                session_id: "same-screen".into(),
                identity: 1,
                plans: vec![],
                roots: vec![],
                quiet_until: Mutex::new(None),
                revoked: watch::channel(false).0,
            })
        };
        let first = grant("one");
        let second = grant("two");
        let key = service.screen_key(&first).unwrap();
        service.screens.arm(&key);
        service.screens.offer(&key, 1, 1, 1, "image/jpeg", &[7]);
        {
            let mut state = service.state.lock().unwrap();
            state.grants.insert("one".into(), first);
            state.grants.insert("two".into(), second);
        }
        service.revoke("one").unwrap();
        assert_eq!(service.screens.latest(&key).unwrap().bytes, vec![7]);
        service.revoke("two").unwrap();
        assert!(!service.screens.is_armed(&key));
        assert_eq!(
            service.screens.latest(&key),
            Err(crate::mcp_screen::Missing::NotYet)
        );
    }

    #[tokio::test]
    async fn a_screen_grant_needs_a_live_screen_and_shares_nothing_else() {
        use super::{Backend, GrantRequest, Scopes};
        let screens = std::sync::Arc::new(crate::mcp_screen::ScreenFrames::default());
        let service = std::sync::Arc::new(
            super::DesktopService::new(
                std::sync::Arc::new(crate::ssh::SshRegistry::new()),
                std::sync::Arc::new(crate::sftp::SftpRegistry::new()),
            )
            .with_screens(
                std::sync::Arc::new(crate::rdp::RdpRegistry::new()),
                std::sync::Arc::new(crate::vnc::VncRegistry::new()),
                std::sync::Arc::new(crate::remote::RemoteRegistry::new()),
                std::sync::Arc::clone(&screens),
            ),
        );
        let request = |scopes: Scopes| GrantRequest {
            fleet: None,
            session_id: "rdp-session".into(),
            backend: Backend::Rdp,
            label: "desk".into(),
            scopes,
            exec_plans: Vec::new(),
            roots: Vec::new(),
        };

        // A screen grant carries the screen scope and nothing else.
        let mixed = Scopes {
            screen: true,
            metrics: true,
            ..Scopes::default()
        };
        assert_eq!(
            service.grant(request(mixed)).await.unwrap_err().code,
            "invalid_request"
        );
        // Shell and file connections cannot claim the screen scope either.
        let mut shell = request(Scopes {
            screen: true,
            ..Scopes::default()
        });
        shell.backend = Backend::Ssh;
        assert_eq!(
            service.grant(shell).await.unwrap_err().code,
            "invalid_request"
        );

        // With no live screen session there is nothing to share, and
        // nothing starts being retained.
        let only_screen = Scopes {
            screen: true,
            ..Scopes::default()
        };
        assert_eq!(
            service.grant(request(only_screen)).await.unwrap_err().code,
            "needs_user_action"
        );
        assert!(!screens.is_armed(&crate::mcp_screen::ScreenKey::new(
            crate::mcp_screen::ScreenBackend::Rdp,
            "rdp-session",
            1
        )));
    }

    #[test]
    fn a_host_without_linux_metrics_is_unsupported_rather_than_a_failure() {
        use super::metrics_error;
        let unsupported = metrics_error(
            "The host did not report Linux /proc data — resource readings need a Linux host."
                .to_string(),
        );
        assert_eq!(unsupported.code, "unsupported");
        // The probe's own words never reach the client: they name commands.
        assert!(!unsupported.message.contains("/proc data —"));

        let broken = metrics_error("could not open a channel: closed".to_string());
        assert_eq!(broken.code, "operation_failed");
    }

    use super::*;

    #[test]
    fn a_hand_opened_connection_is_trusted_by_account_host_and_port() {
        assert_eq!(ssh_trust_key("profile-1", "me", "mac", 22), "profile-1");
        assert_eq!(
            ssh_trust_key("", "me", "192.168.10.201", 22),
            "ssh:me@192.168.10.201:22"
        );
        assert_ne!(
            ssh_trust_key("", "me", "mac", 22),
            ssh_trust_key("", "root", "mac", 22)
        );
    }

    pub(super) fn service() -> Arc<DesktopService> {
        Arc::new(DesktopService::new(
            Arc::new(SshRegistry::new()),
            Arc::new(SftpRegistry::new()),
        ))
    }

    fn request() -> GrantRequest {
        GrantRequest {
            fleet: None,
            session_id: "not-connected".into(),
            backend: Backend::Ssh,
            label: "測試主機".into(),
            scopes: Scopes {
                metrics: true,
                ..Scopes::default()
            },
            exec_plans: vec![],
            roots: vec![],
        }
    }

    #[tokio::test]
    async fn sharing_never_connects_or_bypasses_the_existing_trust_flow() {
        let service = service();
        assert_eq!(
            service.grant(request()).await.unwrap_err().code,
            "needs_user_action"
        );
        assert!(service.targets().is_empty());
        assert_eq!(
            service
                .execute(
                    "client",
                    DesktopOperation::GetMetrics {
                        target_id: "guessed".into()
                    }
                )
                .await
                .unwrap_err()
                .code,
            "not_authorized"
        );
    }

    #[test]
    fn observer_views_cannot_serialize_saved_commands_hosts_or_absolute_roots() {
        let view = TargetView {
            command_shells: Vec::new(),
            id: "opaque".into(),
            label: "Test".into(),
            backend: Backend::Ssh,
            scopes: Scopes::default(),
            plans: vec![NamedView {
                id: "test".into(),
                label: "Run tests".into(),
            }],
            roots: vec![],
            connected: true,
        };
        let object = serde_json::to_value(view).unwrap();
        assert_eq!(object.as_object().unwrap().len(), 8);
        assert_eq!(object["commandShells"], json!([]));
        for forbidden in [
            "sessionId",
            "host",
            "username",
            "command",
            "localPath",
            "remotePath",
        ] {
            assert!(object.get(forbidden).is_none());
        }
    }

    #[test]
    fn metrics_view_keeps_numeric_capacity_without_server_paths_or_freeform_text() {
        use crate::metrics::{CpuPayload, DiskPayload, HostMetricsPayload, MemoryPayload};

        let result = metrics_view(HostMetricsPayload {
            collected_at: 42,
            uptime_seconds: 3600,
            cpu: CpuPayload {
                usage_percent: 12.5,
                cores: 4,
                model: Some("synthetic-account: freeform server content".into()),
                load_average: Some([0.1, 0.2, 0.3]),
            },
            memory: MemoryPayload {
                total_bytes: 16_000,
                used_bytes: 8_000,
            },
            swap: Some(MemoryPayload {
                total_bytes: 4_000,
                used_bytes: 500,
            }),
            disks: vec![
                DiskPayload {
                    mountpoint: "/home/synthetic-account/private".into(),
                    filesystem: Some("synthetic-host:/private/export".into()),
                    total_bytes: 20_000,
                    used_bytes: 5_000,
                },
                DiskPayload {
                    mountpoint: "/private/second".into(),
                    filesystem: Some("/dev/private-disk".into()),
                    total_bytes: 30_000,
                    used_bytes: 10_000,
                },
            ],
        });
        assert_eq!(result["cpu"]["usagePercent"], 12.5);
        assert_eq!(result["cpu"]["cores"], 4);
        assert_eq!(result["cpu"]["loadAverage"], json!([0.1, 0.2, 0.3]));
        assert_eq!(result["memory"]["totalBytes"], 16_000);
        assert_eq!(result["swap"]["usedBytes"], 500);
        assert_eq!(
            result["disks"],
            json!([
                {"id": "disk-1", "totalBytes": 20_000, "usedBytes": 5_000},
                {"id": "disk-2", "totalBytes": 30_000, "usedBytes": 10_000},
            ])
        );
        let encoded = result.to_string();
        for forbidden in ["synthetic-", "private", "model", "mountpoint", "filesystem"] {
            assert!(
                !encoded.contains(forbidden),
                "unexpected field: {forbidden}"
            );
        }
        assert_eq!(result.as_object().unwrap().len(), 6);
        assert_eq!(result["cpu"].as_object().unwrap().len(), 3);
    }

    #[test]
    fn duplicate_writes_and_changed_arguments_do_not_execute_again() {
        let service = service();
        let operation = DesktopOperation::Exec {
            target_id: "target".into(),
            plan_id: "plan".into(),
            request_id: "r1".into(),
        };
        let Reservation::New(mut lease) = service
            .reserve("client", "r1", "target", &operation)
            .unwrap()
        else {
            panic!()
        };
        let Reservation::Replay(Ok(running)) = service
            .reserve("client", "r1", "target", &operation)
            .unwrap()
        else {
            panic!()
        };
        assert_eq!(running["state"], "running");
        lease.finish(Ok(json!({ "operationId": lease.id, "state": "completed" })));
        let Reservation::Replay(Ok(done)) = service
            .reserve("client", "r1", "target", &operation)
            .unwrap()
        else {
            panic!()
        };
        assert_eq!(done["duplicate"], true);
        assert!(matches!(
            service.reserve("other", "r1", "target", &operation),
            Ok(Reservation::New(_))
        ));
        let changed = DesktopOperation::Exec {
            target_id: "target".into(),
            plan_id: "different".into(),
            request_id: "r1".into(),
        };
        assert!(
            matches!(service.reserve("client", "r1", "target", &changed), Err(error) if error.code == "request_conflict")
        );
    }

    #[test]
    fn abandoned_operations_remain_unknown_and_do_not_repeat() {
        let service = service();
        let operation = DesktopOperation::Exec {
            target_id: "target".into(),
            plan_id: "plan".into(),
            request_id: "r1".into(),
        };
        drop(
            service
                .reserve("client", "r1", "target", &operation)
                .unwrap(),
        );
        assert!(
            matches!(service.reserve("client", "r1", "target", &operation), Ok(Reservation::Replay(Err(error))) if error.code == "unknown_outcome")
        );
    }

    #[tokio::test]
    async fn revocation_wakes_a_pending_operation_and_cancel_is_client_scoped() {
        let service = service();
        let operation = DesktopOperation::Exec {
            target_id: "target".into(),
            plan_id: "plan".into(),
            request_id: "r1".into(),
        };
        let Reservation::New(lease) = service
            .reserve("client", "r1", "target", &operation)
            .unwrap()
        else {
            panic!()
        };
        assert!(service.cancel("other", "target", &lease.id).is_err());
        let mut receiver = lease.cancel.subscribe();
        service.revoke("target").unwrap();
        tokio::time::timeout(Duration::from_millis(100), cancelled(&mut receiver))
            .await
            .unwrap();
    }

    #[test]
    fn scope_schema_rejects_unrecognized_permissions_and_backend_mismatches() {
        assert!(serde_json::from_value::<Scopes>(json!({ "all": true })).is_err());
        let mut request = request();
        request.scopes.upload = true;
        assert!(validate_grant(&request).is_err());
        request.scopes.upload = false;
        request.exec_plans.push(ExecPlan {
            id: "p".into(),
            label: "Test".into(),
            command: "echo test".into(),
            timeout_ms: 60_001,
        });
        assert!(validate_grant(&request).is_err());
    }

    #[test]
    fn rdp_staging_grants_do_not_enable_shell_download_or_vnc_files() {
        let mut grant = request();
        grant.backend = Backend::Rdp;
        grant.exec_plans.clear();
        grant.roots.clear();
        grant.scopes = Scopes {
            screen: true,
            upload: true,
            ..Scopes::default()
        };
        assert!(validate_grant(&grant).is_ok());
        grant.scopes.command = true;
        assert!(validate_grant(&grant).is_err());
        grant.scopes.command = false;
        grant.scopes.download = true;
        assert!(validate_grant(&grant).is_err());
        grant.scopes.download = false;
        grant.backend = Backend::Vnc;
        assert!(validate_grant(&grant).is_err());
        let op: DesktopOperation = serde_json::from_value(json!({"type":"rdpStageFile", "targetId":"t", "localPath":"file", "name":"site.zip", "requestId":"r"})).unwrap();
        assert_eq!(op.required_scope(), Some(Scope::Upload));
        assert_eq!(op.target_id(), Some("t"));
        assert_eq!(op.request_id(), Some("r"));
    }

    #[tokio::test]
    async fn rdp_staging_needs_each_approval_even_when_other_transports_are_trusted() {
        let service = Arc::new(service());
        service.set_trust_all_commands(true);
        service.set_allow_remote_operations(true);
        let grant = Arc::new(Grant {
            fleet: None,
            view: TargetView {
                command_shells: vec![],
                id: "rdp-stage".into(),
                label: "test".into(),
                backend: Backend::Rdp,
                scopes: Scopes {
                    screen: true,
                    upload: true,
                    ..Scopes::default()
                },
                plans: vec![],
                roots: vec![],
                connected: true,
            },
            session_id: "rdp-stage".into(),
            identity: 1,
            plans: vec![],
            roots: vec![],
            quiet_until: Mutex::new(Some(Instant::now() + Duration::from_secs(60))),
            revoked: watch::channel(false).0,
        });
        let cancel = watch::channel(false).0;
        let task_service = Arc::clone(&service);
        let task_grant = Arc::clone(&grant);
        let task = tokio::spawn(async move {
            task_service
                .await_approval(
                    "test",
                    &task_grant,
                    "stage site.zip",
                    false,
                    "stage-op",
                    task_grant.revoked.subscribe(),
                    cancel.subscribe(),
                )
                .await
        });
        tokio::time::timeout(Duration::from_secs(2), async {
            while service.pending_commands().is_empty() {
                tokio::task::yield_now().await;
            }
        })
        .await
        .unwrap();
        assert!(service.pending_commands()[0].requires_each_approval);
        service.decide_command("stage-op", CommandDecision::Deny, 0);
        assert_eq!(task.await.unwrap().err().unwrap().code, "not_authorized");
    }

    #[test]
    fn text_read_grants_need_download_permission_but_no_local_destination() {
        let mut grant = request();
        grant.backend = Backend::Sftp;
        grant.scopes = Scopes {
            download: true,
            ..Default::default()
        };
        grant.exec_plans.clear();
        grant.roots = vec![RootRequest {
            id: "root".into(),
            label: "Read text".into(),
            remote_path: "/approved".into(),
            local_path: None,
        }];
        assert!(validate_grant(&grant).is_ok());
        grant.scopes.upload = true;
        assert!(validate_grant(&grant).is_err());
        let read: DesktopOperation = serde_json::from_value(json!({
            "type":"readText","targetId":"target","rootId":"root","path":"README"
        }))
        .unwrap();
        assert_eq!(read.required_scope(), Some(Scope::Download));
        let DesktopOperation::ReadText {
            offset,
            max_bytes,
            expected_sha256,
            ..
        } = read
        else {
            panic!()
        };
        assert_eq!(offset, 0);
        assert_eq!(max_bytes, 16384);
        assert_eq!(expected_sha256, None);
        let find: DesktopOperation = serde_json::from_value(json!({
            "type":"findFiles","targetId":"target","rootId":"root","nameContains":"readme"
        }))
        .unwrap();
        assert_eq!(find.required_scope(), Some(Scope::List));
        let DesktopOperation::FindFiles {
            path,
            max_depth,
            max_results,
            ..
        } = find
        else {
            panic!()
        };
        assert_eq!(path, "");
        assert_eq!(max_depth, 3);
        assert_eq!(max_results, 50);
    }
}
