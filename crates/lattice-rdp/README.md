# Lattice RDP engine

On desktop the sidecar isolates IronRDP from LatticeTerm's SSH dependency
graph. It uses newline-delimited JSON over stdin/stdout so credentials never
appear in process arguments. The parent application starts and stops the
sidecar, which accepts exactly one RDP session per process.

The mobile bridge uses `EmbeddedSession` instead. Each session owns a Tokio
runtime on a separate thread and a bounded, private in-memory pipe. Dropping
the handle cancels the engine. Both entry points use the same CredSSP and
certificate checks. The embedded engine has no Windows drive redirection.

The bridge alone does not provide a Relay route to Windows or advertise
mobile RDP in the UI. A device ID is not a Windows credential. A successful
engine test does not verify Windows logon or transfer of a remote session.

Build it with:

```sh
cargo build --manifest-path crates/lattice-rdp/Cargo.toml
```
