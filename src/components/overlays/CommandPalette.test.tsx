import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { createConnectionProfile, emptyDraft } from "../../domain/connection";
import { allNodes, HostNode, installHostDom, props } from "../agents/testFixtures/interactionDom";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "../../i18n";
import { CommandPalette } from "./CommandPalette";

describe("command palette accessibility", () => {
  it("keeps the selected identity, handles composition and searches beyond the preview", async () => {
    const host = installHostDom();
    const root = createRoot(host as unknown as Element);
    const select = vi.fn(), close = vi.fn(), run = vi.fn();
    const profiles = Array.from({ length: 10 }, (_, index) => createConnectionProfile({
      ...emptyDraft("ssh"), hostname: `node${index}.example.org`, name: index === 9 ? "node" : `node${index}`,
    }, String(index)));
    let capture!: (event: KeyboardEvent) => void;
    Object.assign(document, {
      addEventListener: (name: string, callback: typeof capture) => { if (name === "keydown") capture = callback; },
      querySelectorAll: () => [],
    });
    Object.assign(window, { requestAnimationFrame: () => 1, cancelAnimationFrame: vi.fn() });
    Object.assign(HostNode.prototype, { querySelector: () => null });
    const render = async (rows = profiles) => {
      await act(async () => root.render(<I18nProvider locale="en"><CommandPalette profiles={rows}
        commands={[{ id: "side", label: "Sidebar", group: "View", keys: ["Ctrl", "B"], run }]}
        onSelectProfile={select} onClose={close} /></I18nProvider>));
    };
    const role = (name: string) => allNodes(host).filter(node => props(node)?.role === name);
    const type = async (value: string) => { await act(async () => props(role("combobox")[0]).onChange({ currentTarget: { value } })); };
    const key = async (key: string, nativeEvent = {}, repeat = false) => {
      await act(async () => props(role("dialog")[0]).onKeyDown({ key, nativeEvent, repeat, preventDefault: vi.fn() }));
    };
    try {
      await render();
      expect(role("option")).toHaveLength(9);
      await type("node");
      expect(role("option")).toHaveLength(10);
      expect(role("option")[0].textContent).toContain("node9.example.org");
      await key("ArrowDown");
      await render([...profiles].reverse());
      await key("ArrowDown", { isComposing: true });
      await key("Enter", { keyCode: 229 });
      await key("Enter", {}, true);
      capture({ key: "Escape", isComposing: true } as KeyboardEvent);
      expect(close).not.toHaveBeenCalled();
      await key("Enter");
      expect(select).toHaveBeenCalledWith(profiles[0]);
      await type("Ctrl+B view side");
      await key("Enter");
      expect(run).toHaveBeenCalledOnce();
      await type(">side");
      expect(role("option")).toHaveLength(1);
      expect(role("option")[0].textContent).toContain("Sidebar");
      await type("not-found");
      expect(role("status")).toHaveLength(1);
      expect(props(role("combobox")[0])["aria-controls"]).toBeUndefined();
      await key("ArrowDown"); await key("Enter");
      expect(close).toHaveBeenCalledTimes(2);
    } finally {
      await act(async () => root.unmount());
      Reflect.deleteProperty(HostNode.prototype, "querySelector");
      vi.unstubAllGlobals();
    }
  });

  it("connects the search combobox to its active listbox option", () => {
    const markup = renderToStaticMarkup(
      <I18nProvider locale="zh-TW">
        <CommandPalette
          commands={[
            {
              id: "settings",
              label: "設定",
              group: "導覽",
              run: vi.fn(),
            },
          ]}
          profiles={[]}
          onSelectProfile={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(markup).toContain('role="combobox"');
    expect(markup).toContain('aria-controls="palette-list"');
    expect(markup).toContain('aria-activedescendant="palette-option-0"');
    expect(markup).toContain(
      'id="palette-option-0" role="option" tabindex="-1"',
    );
    expect(markup).toContain('<li role="presentation">');
  });
});
