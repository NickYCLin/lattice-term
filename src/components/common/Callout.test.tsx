// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { Callout } from "./Callout";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Notice({ text }: { text: string }) {
  const [open, setOpen] = useState(true);
  return open && <div className="session-notice">
    <Callout onDismiss={() => setOpen(false)}>{text}</Callout>
  </div>;
}

function render(text = "first") {
  act(() => root.render(<I18nProvider locale="zh-TW"><Notice text={text} /></I18nProvider>));
}

function advance(milliseconds: number) {
  act(() => { vi.advanceTimersByTime(milliseconds); });
}

it("removes the entire notice on close without submitting a form", () => {
  render();
  const button = host.querySelector<HTMLButtonElement>('button[aria-label="關閉"]')!;
  expect(button.type).toBe("button");
  act(() => button.click());
  expect(host.childElementCount).toBe(0);
});

it("expires after ten seconds despite parent rerenders", () => {
  render();
  advance(6000);
  render();
  advance(4000);
  expect(host.childElementCount).toBe(0);
});

it("gives a replacement message a fresh timeout", () => {
  render();
  advance(9000);
  render("second");
  advance(1000);
  expect(host.textContent).toBe("second");
  advance(9000);
  expect(host.childElementCount).toBe(0);
});

it("waits for both pointer and keyboard focus to leave", () => {
  render();
  const button = host.querySelector("button")!;
  act(() => { button.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })); });
  advance(11000);
  expect(host.contains(button)).toBe(true);
  act(() => {
    button.focus();
    button.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
  });
  advance(11000);
  expect(host.contains(button)).toBe(true);
  act(() => button.blur());
  advance(10000);
  expect(host.childElementCount).toBe(0);
});

it("never fires an action or an obsolete timer after switching to persistent status", () => {
  const cancel = vi.fn();
  const dismiss = vi.fn();
  act(() => root.render(<I18nProvider locale="zh-TW"><Callout onDismiss={dismiss}>closed</Callout></I18nProvider>));
  act(() => root.render(<I18nProvider locale="zh-TW"><Callout actions={<button onClick={cancel}>stop</button>}>retrying</Callout></I18nProvider>));
  advance(20000);
  expect(host.textContent).toContain("retrying");
  expect(cancel).not.toHaveBeenCalled();
  expect(dismiss).not.toHaveBeenCalled();
});
