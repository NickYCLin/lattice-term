struct QueueWriter(Arc<Mutex<Vec<u8>>>);

impl Write for QueueWriter {
    fn write(&mut self, bytes: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

pub(super) struct QueueFixture {
    pub(super) sink: Arc<TestSink>,
    pub(super) registry: Arc<AgentRegistry>,
    pub(super) id: String,
    pub(super) writes: Arc<Mutex<Vec<u8>>>,
    _original_writer: Box<dyn Write + Send>,
}

impl QueueFixture {
    pub(super) fn new() -> Self {
        Self::with_resume(false)
    }

    pub(super) fn with_resume(resumed: bool) -> Self {
        let sink = Arc::new(TestSink::default());
        let registry = AgentRegistry::with_local_reporter(sink.clone()).unwrap();
        #[cfg(unix)]
        let (executable, arguments) = ("/bin/cat".into(), Vec::new());
        #[cfg(windows)]
        let (executable, arguments) = (
            "cmd.exe".into(),
            vec![
                "/d".into(),
                "/q".into(),
                "/c".into(),
                "set /p lattice_queue_fixture=".into(),
            ],
        );
        let session = launch(
            sink.clone(),
            registry.clone(),
            AgentLaunchRequest {
                definition_id: "custom".into(),
                label: "Queue wakeup fixture".into(),
                executable,
                arguments,
                resume_session_id: None,
                group_id: None,
                seed_input: None,
                restore_existing_session: resumed,
                profile_config_path: None,
                sandbox: false,
                detached: false,
                working_directory: std::env::current_dir().unwrap().display().to_string(),
                cols: 80,
                rows: 24,
            },
        )
        .unwrap();
        let entry = registry.get(&session.session_id).unwrap();
        let writes = Arc::new(Mutex::new(Vec::new()));
        let original_writer = std::mem::replace(
            &mut *entry.writer.lock().unwrap(),
            Box::new(QueueWriter(writes.clone())),
        );
        let fixture = Self {
            sink,
            registry,
            id: session.session_id,
            writes,
            _original_writer: original_writer,
        };
        fixture.report(AgentLifecycle::Idle);
        fixture
    }

    fn report(&self, state: AgentLifecycle) {
        let (address, token) = self.registry.reporter_credentials(&self.id).unwrap();
        send_report_with_native_session(address, &self.id, &token, state, None).unwrap();
    }

    fn input(&self, bytes: &[u8]) {
        send_bytes(self.sink.as_ref(), &self.registry, &self.id, bytes).unwrap();
    }

    fn enqueue(&self) {
        assert_eq!(
            enqueue(
                self.sink.as_ref(),
                &self.registry,
                &self.id,
                &encode(b"queued-next\r")
            )
            .unwrap().depth,
            1
        );
    }

    fn depth(&self) -> usize {
        self.registry
            .session_summary(&self.id)
            .unwrap()
            .queued_prompts
    }
}

impl Drop for QueueFixture {
    fn drop(&mut self) {
        self.registry.stop_all();
    }
}

#[test]
fn completing_a_fragmented_terminal_reply_wakes_the_ready_queue() {
    let fixture = QueueFixture::new();
    fixture.input(b"\x1b[");
    fixture.enqueue();
    fixture.input(b"1;1R");
    assert_eq!(fixture.depth(), 0);
    assert_eq!(*fixture.writes.lock().unwrap(), b"\x1b[1;1Rqueued-next\r");
}

#[test]
fn finishing_a_reply_never_submits_over_a_human_draft() {
    let fixture = QueueFixture::new();
    fixture.input(b"unfinished draft\x1b[");
    fixture.enqueue();
    fixture.input(b"1;1R");
    assert_eq!(fixture.depth(), 1);
    assert_eq!(
        *fixture.writes.lock().unwrap(),
        b"unfinished draft\x1b[1;1R"
    );
}

#[test]
fn submitting_a_human_turn_keeps_the_next_prompt_queued() {
    let fixture = QueueFixture::new();
    fixture.input(b"human prompt");
    fixture.enqueue();
    fixture.input(b"\r");
    assert_eq!(fixture.depth(), 1);
    assert_eq!(
        fixture.registry.session_summary(&fixture.id).unwrap().state,
        AgentLifecycle::Working
    );
    fixture.report(AgentLifecycle::Done);
    assert_eq!(fixture.depth(), 0);
}

#[test]
fn repeated_official_readiness_wakes_a_previously_blocked_queue() {
    let fixture = QueueFixture::new();
    let entry = fixture.registry.get(&fixture.id).unwrap();
    entry.input.lock().unwrap().desktop_editing = true;
    fixture.enqueue();
    fixture.report(AgentLifecycle::Idle);
    assert_eq!(fixture.depth(), 1);
    entry.input.lock().unwrap().desktop_editing = false;
    fixture.report(AgentLifecycle::Idle);
    assert_eq!(fixture.depth(), 0);
    assert_eq!(*fixture.writes.lock().unwrap(), b"queued-next\r");
}

#[test]
fn watchdog_dispatches_desktop_queue_only_after_a_fresh_codex_receipt_and_empty_prompt() {
    assert_codex_queue_reconciliation(|registry, session_id, _| {
        registry.refresh_observed_lifecycle(session_id);
        registry.refresh_observed_lifecycle(session_id);
    });
}

#[test]
fn desktop_reconcile_dispatches_desktop_queue_only_after_a_fresh_codex_receipt_and_empty_prompt() {
    assert_codex_queue_reconciliation(|registry, session_id, should_send| {
        assert_eq!(registry.desktop_reconcile_prompt(session_id), should_send);
        assert!(!registry.desktop_reconcile_prompt(session_id));
    });
}

fn assert_codex_queue_reconciliation(reconcile: impl Fn(&AgentRegistry, &str, bool)) {
    for case in ["ready", "older-receipt", "draft", "unknown-screen", "mcp"] {
        let fixture = QueueFixture::new();
        let entry = fixture.registry.get(&fixture.id).unwrap();
        let profile = tempfile::tempdir().unwrap();
        let sessions = profile.path().join("sessions");
        std::fs::create_dir(&sessions).unwrap();
        const NATIVE_ID: &str = "00000000-0000-4000-8000-000000000001";
        {
            let mut summary = entry.summary.lock().unwrap();
            summary.definition_id = "codex".into();
            summary.profile_config_path = Some(profile.path().display().to_string());
            summary.working_directory = "/synthetic".into();
            summary.captured_session_id = Some(NATIVE_ID.into());
            summary.state = AgentLifecycle::Working;
            summary.state_source = AgentStateSource::Heuristic;
        }
        mark_terminal_turn_started(&entry);
        *entry.terminal_turn_started_at.lock().unwrap() =
            Some(Instant::now() - Duration::from_secs(1));
        fixture.enqueue();
        if case == "ready" {
            assert_eq!(
                enqueue(
                    fixture.sink.as_ref(),
                    &fixture.registry,
                    &fixture.id,
                    &encode(b"wait-for-next-turn\r"),
                )
                .unwrap().depth,
                2,
            );
            fixture.registry.update_state(
                &fixture.id,
                AgentLifecycle::Done,
                AgentStateSource::Heuristic,
            );
        }
        let timestamp = if case == "older-receipt" {
            chrono::Utc::now() - chrono::Duration::seconds(10)
        } else {
            chrono::Utc::now()
        };
        let meta = serde_json::json!({
            "type":"session_meta","payload":{"id":NATIVE_ID,"cwd":"/synthetic","source":"cli"}
        });
        let complete = serde_json::json!({
            "timestamp":timestamp.to_rfc3339(),
            "type":"event_msg","payload":{"type":"task_complete","turn_id":"t1"}
        });
        std::fs::write(
            sessions.join(format!("rollout-{NATIVE_ID}.jsonl")),
            format!("{meta}\n{complete}\n"),
        )
        .unwrap();
        if case != "unknown-screen" {
            fixture.registry.record_output(
                &fixture.id,
                "\x1b[2J\x1b[H\x1b[?2004h\x1b[?25h› ".as_bytes(),
            ).unwrap();
            entry.prompt_screen.lock().unwrap().settle_for_test();
        }
        *entry.last_output_at.lock().unwrap() = Instant::now() - prompt_screen::QUIET;
        if case == "draft" {
            entry.input.lock().unwrap().desktop_editing = true;
        }
        if case == "mcp" {
            entry.queued_prompts.lock().unwrap().front_mut().unwrap().mcp_grant_epoch = Some(1);
        }
        assert!(!fixture.registry.refresh_completed_turn_from_rollout(&fixture.id));
        reconcile(&fixture.registry, &fixture.id, case == "ready");
        assert_eq!(fixture.depth(), 1, "{case}");
        let writes = fixture.writes.lock().unwrap();
        assert_eq!(writes.as_slice(), if case == "ready" { &b"queued-next\r"[..] } else { &[] }, "{case}");
    }
}

#[test]
fn finishing_a_reply_requires_official_readiness() {
    for (state, source) in [
        (AgentLifecycle::Idle, AgentStateSource::Heuristic),
        (AgentLifecycle::Done, AgentStateSource::Heuristic),
        (AgentLifecycle::Working, AgentStateSource::Integration),
        (
            AgentLifecycle::NeedsAttention,
            AgentStateSource::Integration,
        ),
    ] {
        let fixture = QueueFixture::new();
        let entry = fixture.registry.get(&fixture.id).unwrap();
        {
            let mut summary = entry.summary.lock().unwrap();
            summary.state = state;
            summary.state_source = source;
        }
        fixture.input(b"\x1b[");
        fixture.enqueue();
        fixture.input(b"1;1R");
        assert_eq!(fixture.depth(), 1);
        assert_eq!(*fixture.writes.lock().unwrap(), b"\x1b[1;1R");
    }
}

#[test]
fn wakeups_preserve_failed_deliveries_and_startup_holds() {
    for failed_delivery in [false, true] {
        let fixture = QueueFixture::new();
        let entry = fixture.registry.get(&fixture.id).unwrap();
        fixture.input(b"\x1b[");
        fixture.enqueue();
        if failed_delivery {
            entry
                .queued_prompts
                .lock()
                .unwrap()
                .front_mut()
                .unwrap()
                .delivery_error = Some("Unconfirmed fixture delivery".into());
        } else {
            entry.input.lock().unwrap().startup_seed_pending = true;
        }
        fixture.input(b"1;1R");
        fixture.report(AgentLifecycle::Idle);
        assert_eq!(fixture.depth(), 1);
        assert_eq!(*fixture.writes.lock().unwrap(), b"\x1b[1;1R");
    }
}
