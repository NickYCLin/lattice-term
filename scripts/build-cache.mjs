import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, rmSync, statfsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GiB = 2 ** 30;
const week = 7 * 86400000;
const show = bytes => (bytes / GiB).toFixed(2) + " GiB";
const packages = ["src-tauri", "crates/lattice-rdp", "crates/lattice-vnc",
  "crates/lattice-remote", "scripts/updater-signature-compat"];
const caches = ["incremental", "deps", "build", ".fingerprint"];
const command = (exe, args, cwd) => execFileSync(exe, args, {
  cwd, encoding: "utf8", windowsHide: true, timeout: 30000, maxBuffer: 8 << 20,
});
const git = (root, ...args) => command("git", ["-C", root, ...args], root);
const common = root => realpathSync(git(root, "rev-parse", "--path-format=absolute", "--git-common-dir").trimEnd());

function worktrees(root, only) {
  const repo = common(root);
  return git(root, "worktree", "list", "--porcelain", "-z").split("\0\0").flatMap((record, i) => {
    const [first, ...flags] = record.split("\0");
    if (!first.startsWith("worktree ") || flags.some(f => f.startsWith("prunable"))) return [];
    const path = resolve(first.slice(9));
    if ((only && only !== path) || !existsSync(path) || !existsSync(join(path, ".git"))) return [];
    if (!packages.some(pkg => ["debug", "release"].some(profile => existsSync(join(path, pkg, "target", profile))))) return [];
    if (realpathSync.native(path) !== path || common(path) !== repo ||
        realpathSync(git(path, "rev-parse", "--show-toplevel").trimEnd()) !== path) {
      throw new Error("無法確認工作目錄 " + path);
    }
    return [{ path, linked: i !== 0, locked: flags.some(f => f.startsWith("locked")) }];
  });
}

function safeTarget(root, pkg) {
  const target = join(root, pkg, "target");
  if (!existsSync(target)) return;
  if (!["debug", "release"].some(profile => existsSync(join(target, profile)))) return;
  const tag = join(target, "CACHEDIR.TAG");
  const manifest = join(root, pkg, "Cargo.toml");
  if (![target, tag, manifest].every(p => existsSync(p) && !lstatSync(p).isSymbolicLink() &&
      realpathSync.native(p) === p) || !lstatSync(tag).isFile() ||
      !readFileSync(tag, "utf8").startsWith("Signature: 8a477f597d28d172789f06886806bc55") ||
      !readFileSync(tag, "utf8").includes("created by cargo")) return;
  const rel = pkg + "/target";
  if (git(root, "ls-files", "-z", "--", rel) || git(root, "ls-tree", "HEAD", "--", rel)) return;
  if (!git(root, "check-ignore", "--no-index", "--", rel).trim()) return;
  return target;
}

// Refuse the whole target on links, special files, nested repositories or a different volume.
function inspect(path, device) {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink() || stat.dev !== device || basename(path) === ".git") {
    throw new Error("不安全的快取路徑 " + path);
  }
  if (stat.isFile()) return { bytes: stat.size, time: stat.mtimeMs };
  if (!stat.isDirectory()) throw new Error("非一般目錄 " + path);
  let bytes = 0, time = stat.mtimeMs;
  for (const name of readdirSync(path)) {
    const child = inspect(join(path, name), device);
    bytes += child.bytes;
    time = Math.max(time, child.time);
  }
  return { bytes, time };
}

export function scan(root) {
  const entries = [];
  for (const tree of worktrees(root)) {
    const start = entries.length;
    for (const pkg of packages) {
      const target = safeTarget(tree.path, pkg);
      if (!target) continue;
      for (const profile of ["debug", "release"]) {
        const base = join(target, profile);
        if (!existsSync(base)) continue;
        if (realpathSync.native(base) !== base || lstatSync(base).isSymbolicLink()) throw new Error(base);
        for (const name of caches) {
          const path = join(base, name);
          if (!existsSync(path)) continue;
          if (!lstatSync(path).isDirectory()) throw new Error(path);
          const info = inspect(path, lstatSync(target).dev);
          entries.push({ ...info, path, tree, pkg, profile, name });
        }
      }
    }
    const group = entries.slice(start);
    const last = Math.max(...group.map(e => e.time));
    for (const entry of group) entry.last = last;
  }
  return entries;
}

export function plan(entries, mode, root, now = Date.now()) {
  if (!["check", "auto", "build", "all"].includes(mode)) throw new Error("未知清理模式");
  const total = entries.reduce((sum, e) => sum + e.bytes, 0);
  let remaining = total;
  const selected = [];
  for (const e of [...entries].sort((a, b) => a.time - b.time)) {
    if (e.tree.locked || !e.bytes) continue;
    const stale = e.tree.linked && now - e.last >= week;
    const pressure = total > 50 * GiB && remaining > 30 * GiB;
    const choose = mode === "all" || (mode === "build" ? e.tree.path === root : stale || pressure);
    if (!choose) continue;
    selected.push(e);
    remaining -= e.bytes;
  }
  return { total, remaining, selected };
}

function busy() {
  const processes = process.platform === "win32"
    ? command(join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe"),
      ["-NoProfile", "-NonInteractive", "-Command",
       "$ErrorActionPreference='Stop'; Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(cargo.*|rustc|rustdoc|rust-analyzer|nextest|node|vitest|lattice.*)\\.exe$' -or $_.ExecutablePath -match '\\\\target\\\\' } | ForEach-Object { $_.Name + ' ' + $_.CommandLine + ' ' + $_.ExecutablePath }"])
    : command("ps", ["-ax", "-o", "comm=,args="]);
  if (!processes.trim()) throw new Error("無法確認程序狀態");
  return processes.split(/\r?\n/).some(line =>
    /^(?:cargo(?:-[\w-]+)?|rustc|rustdoc|nextest|vitest)(?:\.exe)?\s/i.test(line.trim()) ||
    /[\\/]target[\\/](?:debug|release)[\\/]|[\\/]vitest(?:\.mjs|[\\/])|[\\/]tauri(?:\.js|[\\/])\s*(?:build|dev|test)/i.test(line));
}

export function run(root, mode, isBusy = busy) {
  root = realpathSync.native(root);
  if (JSON.parse(readFileSync(join(root, "package.json"))).name !== "lattice-term") throw new Error(root);
  if (mode !== "check" && isBusy()) {
    console.warn("正在建置或測試，略過清理");
    return;
  }
  const disk = statfsSync(root);
  const entries = scan(root);
  const { total, remaining, selected } = plan(entries, mode, root);
  console.log("磁碟可用", show(disk.bavail * disk.bsize), "可管理快取", show(total));
  if (total >= 30 * GiB) console.warn("快取已達 30 GiB");
  if (mode === "check") {
    for (const e of entries) console.log(selected.includes(e) ? "候選" : "保留", show(e.bytes), e.path);
  }
  if (mode === "check") return;
  for (const e of selected) {
    const { path, tree, pkg, profile, name } = e;
    const target = safeTarget(tree.path, pkg);
    if (!target || join(target, profile, name) !== path || realpathSync.native(path) !== path ||
        !worktrees(root, tree.path).some(t => !t.locked && t.path === tree.path)) throw new Error(path);
    const fresh = inspect(path, lstatSync(target).dev);
    if (fresh.time !== e.time || fresh.bytes !== e.bytes || isBusy()) {
      console.warn("快取變動或正在建置、測試，停止清理");
      return;
    }
    rmSync(path, { recursive: true });
    console.log("已清理", path);
  }
  console.log("預估剩餘快取", show(remaining));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.cwd(), process.argv[2] ?? "check");
}
