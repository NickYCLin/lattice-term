import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { plan, run } from "./build-cache.mjs";

const GiB = 2 ** 30;
const week = 7 * 86400000;
const entry = (size, time, linked = false) => ({
  bytes: size * GiB, time, last: time, tree: { linked, path: linked ? "other" : "main" },
});

it("50 GiB 以內保留活躍快取，超過時先清最舊的直到低於或等於 30 GiB", () => {
  const old = entry(21, 1), recent = entry(30, 2);
  expect(plan([entry(50, 1)], "auto", "main").selected).toEqual([]);
  expect(plan([recent, old], "auto", "main").selected).toEqual([old]);
  expect(plan([recent, old], "check", "main").remaining).toBe(30 * GiB);
});

it("七天按分支最後寫入時間計算，手動模式限制範圍，鎖定分支永不清理", () => {
  const old = entry(1, 0, true), main = entry(1, 0), locked = entry(2, 0, true);
  locked.tree.locked = true;
  const list = [main, old, locked];
  expect(plan(list, "auto", "main", week - 1).selected).toEqual([]);
  expect(plan(list, "auto", "main", week).selected).toEqual([old]);
  expect(plan(list, "build", "main").selected).toEqual([main]);
  expect(plan(list, "all", "main").selected).toEqual([main, old]);
  expect(() => plan(list, "typo", "main")).toThrow();
});

let root;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});
function fixture() {
  mkdirSync("output", { recursive: true });
  root = realpathSync.native(mkdtempSync("output/cache-test-"));
  const git = (...args) => execFileSync("git", ["-C", root, ...args]);
  git("init", "-q");
  const target = join(root, "src-tauri/target");
  const cache = join(target, "debug/deps");
  mkdirSync(cache, { recursive: true });
  writeFileSync(join(root, ".gitignore"), "**/target/\n");
  writeFileSync(join(root, "package.json"), '{"name":"lattice-term"}');
  writeFileSync(join(root, "src-tauri/Cargo.toml"), "[package]");
  writeFileSync(join(target, "CACHEDIR.TAG"), "Signature: 8a477f597d28d172789f06886806bc55\n# created by cargo");
  writeFileSync(join(cache, "app.rlib"), "object");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "fixture");
  return { git, target, cache };
}

it("檢查、建置中、測試開始時不刪，正常清理保留發布檔及未提交原始碼", () => {
  const { target, cache } = fixture();
  const bundle = join(target, "release/bundle");
  mkdirSync(bundle, { recursive: true });
  writeFileSync(join(bundle, "app.msi"), "release");
  const source = join(root, "src-tauri/local.rs");
  writeFileSync(source, "local");
  run(root, "check");
  run(root, "build", () => true);
  let checks = 0;
  run(root, "all", () => ++checks > 1);
  expect(existsSync(cache)).toBe(true);
  run(root, "build", () => false);
  expect(existsSync(cache)).toBe(false);
  expect(existsSync(source)).toBe(true);
  expect(existsSync(join(bundle, "app.msi"))).toBe(true);
}, 60000);

it("拒絕連結、受追蹤檔案和缺少 Cargo 標記的目錄", () => {
  const { target, git, cache } = fixture();
  const link = join(cache, "escape");
  symlinkSync(root, link, "junction");
  expect(() => run(root, "all", () => false)).toThrow(/不安全/);
  rmSync(link);
  git("add", "-f", "src-tauri/target/debug/deps/app.rlib");
  run(root, "all", () => false);
  expect(existsSync(cache)).toBe(true);
  git("reset", "-q");
  rmSync(join(target, "CACHEDIR.TAG"));
  run(root, "all", () => false);
  expect(existsSync(cache)).toBe(true);
}, 60000);

it("真實 Git 工作目錄只清理七天未寫入的分支，保留鎖定與主目錄", () => {
  const { git, cache } = fixture();
  const linked = join(root, "scratch tree");
  git("worktree", "add", "--quiet", "--detach", linked, "HEAD");
  const target = join(linked, "src-tauri/target");
  const stale = join(target, "debug/incremental");
  mkdirSync(stale, { recursive: true });
  writeFileSync(join(target, "CACHEDIR.TAG"), "Signature: 8a477f597d28d172789f06886806bc55\n# created by cargo");
  const obj = join(stale, "old.o");
  writeFileSync(obj, "object");
  const date = new Date(Date.now() - week - 60000);
  utimesSync(obj, date, date);
  utimesSync(stale, date, date);
  git("worktree", "lock", linked);
  run(root, "auto", () => false);
  expect(existsSync(stale)).toBe(true);
  git("worktree", "unlock", linked);
  run(root, "auto", () => false);
  expect(existsSync(stale)).toBe(false);
  expect(existsSync(cache)).toBe(true);
  expect(existsSync(join(linked, "src-tauri/Cargo.toml"))).toBe(true);
}, 90000);
