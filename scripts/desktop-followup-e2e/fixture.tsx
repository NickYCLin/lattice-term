import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider } from "../../src/i18n";
import { AgentSkillsPanel } from "../../src/components/agents/AgentSkillsPanel";
import { ConversationHandoffDialog } from "../../src/components/agents/ConversationHandoffDialog";
import { AgentSessionImages } from "../../src/components/agents/AgentSessionImages";
import { DesktopStartupPanel } from "../../src/components/settings/DesktopStartupPanel";
import { ChatArchiveStatus } from "../../src/components/chat/ChatArchiveStatus";
import { useChatScroll } from "../../src/app/useChatScroll";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { attachTerminalScrollback } from "../../src/components/terminal/terminalScrollback";
import "../../src/styles/index.css";
import "../../src/components/terminal/terminalScrollback.css";
import "@xterm/xterm/css/xterm.css";

const catalog = [{ id: "codex", label: "Codex CLI", installed: true }, { id: "claude", label: "Claude Code", installed: true }] as never;
const evidence = { confirmations: 0, payload: "", recipient: "", archiveRetries: 0, archiveRestores: 0, renders: 0, fits: 0, mounts: 0 };
Object.assign(window, { fixtureEvidence: evidence });
function ChatScrollFixture() {
  const { ref, onScroll, onWheel } = useChatScroll();
  return <div id="chat-scroll-fixture" className="chat-messages" ref={ref} onScroll={onScroll} onWheel={onWheel} style={{ height: 220 }}>
    <div className="chat-messages__inner">
      {Array.from({ length: 60 }, (_, index) => <p key={index}>Synthetic message {index + 1}</p>)}
      <div id="chat-scroll-media" />
    </div>
  </div>;
}
function Fixture() {
  useEffect(() => { evidence.mounts++; }, []);
  const [handoff, setHandoff] = useState(false);
  const [revision, setRevision] = useState(0);
  const [startup, setStartup] = useState(false);
  const [archiveFailed, setArchiveFailed] = useState(true);
  const [archiveReceiptVisible, setArchiveReceiptVisible] = useState(true);
  const archiveStatus = <ChatArchiveStatus error={archiveFailed ? "Synthetic retryable error ".repeat(8) : null}
    receipt={archiveReceiptVisible ? { error: "Synthetic restore unavailable", pending: false } : null}
    onRetry={() => evidence.archiveRetries++} onDismiss={() => setArchiveFailed(false)} onRestore={() => evidence.archiveRestores++}
    onDismissReceipt={() => setArchiveReceiptVisible(false)} />;
  return <I18nProvider locale="zh-TW"><main style={{ padding: 8, overflow: "auto", height: "100vh" }}>
    <button id="handoff" onClick={() => setHandoff(true)}>Open synthetic handoff</button>
    <button id="background" onClick={() => setRevision(value => value + 1)}>Synthetic background refresh {revision}</button>
    <button id="startup" onClick={() => setStartup(value => !value)}>Synthetic startup panel</button>
    {startup && <div className="stack settings-panels" id="startup-fixture"><DesktopStartupPanel available />
      <section className="panel glass"><header className="panel__head"><h2 className="panel__title">Synthetic adjacent settings</h2></header>
        <div className="setting"><div className="setting__text"><strong>{"Synthetic long translation ".repeat(20)}</strong><p className="setting__description">{"Synthetic long unbroken content".repeat(30)}</p></div></div>
      </section></div>}
    <section className="chat-view" id="archive-layout" style={{ height: 180 }}><aside className="chat-threads" />
      <div className="chat-main"><div className="chat-archive-status">{archiveStatus}</div>Synthetic conversation</div></section>
    <AgentSessionImages sessionId="synthetic-only" active revision={revision} />
    <AgentSkillsPanel catalog={catalog} accountProfiles={[]} projectDirectory="/synthetic" />
    <ChatScrollFixture />
    {handoff && <ConversationHandoffDialog source="Synthetic source (no readable native history)" definitions={catalog} profiles={[]}
      loadSummary={async () => { throw new Error("Synthetic missing history"); }} onCancel={() => setHandoff(false)}
      onConfirm={async (summary, target) => { evidence.confirmations++; evidence.payload = summary; evidence.recipient = target.definitionId; if (evidence.confirmations === 1) throw new Error("Synthetic destination unavailable"); setHandoff(false); }} />}
  </main></I18nProvider>;
}
createRoot(document.getElementById("root")!).render(<Fixture />);
const host = document.getElementById("terminal")!;
const terminal = new Terminal({ fontSize: 13, fontFamily: "monospace", cursorBlink: false });
const fit = new FitAddon();
terminal.loadAddon(fit); terminal.open(host);
const refit = () => { evidence.fits++; fit.fit(); };
attachTerminalScrollback(terminal, refit, true);
terminal.onRender(() => evidence.renders++);
Object.assign(window, { fixtureWrite: () => new Promise<void>(resolve => terminal.write("SYNTHETIC OUTPUT\r\n", resolve)), fixtureFit: refit });
void document.fonts.ready.then(refit);
