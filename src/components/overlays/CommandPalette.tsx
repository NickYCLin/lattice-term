/**
 * Command palette.
 *
 * The keyboard route to everything the workspace can actually do: jump to an
 * area, open a connection profile, or change an appearance preference. Only
 * real actions are listed — nothing planned appears here as a dead entry.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { connectionTarget, type ConnectionProfile } from "../../domain/connection";
import { matchesSearch } from "../../domain/query";
import { useI18n } from "../../i18n/context";
import { ProtocolTile } from "../common/Badge";
import { Kbd } from "../common/Callout";
import { SearchIcon } from "../icons";
import { useModalFocus } from "./modalFocus";

export interface Command {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon?: ReactNode;
  keys?: string[];
  run: () => void;
}

export function CommandPalette({
  commands,
  profiles,
  onSelectProfile,
  onClose,
}: {
  commands: Command[];
  profiles: ConnectionProfile[];
  onSelectProfile: (profile: ConnectionProfile) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalFocus({
    dialogRef,
    getInitialFocus: () => inputRef.current,
    onEscape: onClose,
  });

  const entries = useMemo(() => {
    const commandMode = query.trim().startsWith(">");
    const term = (commandMode ? query.trim().slice(1) : query.trim()).normalize().toLowerCase();
    const tokens = term.split(/\s+/);

    const matchedCommands = commands.filter(command => {
      if (!term) return true;
      const text = [command.label, command.hint, command.group, command.keys?.join("+")]
        .join(" ").normalize().toLowerCase();
      return tokens.every(token => text.includes(token));
    });

    const results = commandMode ? [] : term ? profiles.filter(profile => matchesSearch(profile, term)) : profiles.slice(0, 8);
    const exact = (profile: ConnectionProfile) =>
      profile.name.normalize().toLowerCase() === term || profile.hostname.toLowerCase() === term;
    const matchedProfiles = (term ? [...results.filter(exact), ...results.filter(profile => !exact(profile))] : results)
      .map<Command>((profile) => ({
        id: `profile:${profile.id}`,
        label: profile.name,
        hint: connectionTarget(profile),
        group: t("palette.group.connections"),
        icon: <ProtocolTile protocol={profile.protocol} size="sm" />,
        run: () => onSelectProfile(profile),
      }));

    return [...matchedProfiles, ...matchedCommands];
  }, [commands, profiles, query, onSelectProfile, t]);

  const active = Math.max(0, entries.findIndex(entry => entry.id === activeId));

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active, query, entries[active]?.id]);

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.defaultPrevented) return;
    if (!entries.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveId(entries[(active + 1) % entries.length]?.id ?? null);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveId(entries[(active - 1 + entries.length) % entries.length]?.id ?? null);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const entry = entries[active];
      if (entry && !event.repeat) {
        entry.run();
        onClose();
      }
    }
  }

  let lastGroup = "";

  return (
    <div className="scrim scrim--top" role="presentation" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label={t("palette.placeholder")}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="palette__search">
          <span aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            ref={inputRef}
            role="combobox"
            value={query}
            onChange={(event) => { setQuery(event.currentTarget.value); setActiveId(null); }}
            placeholder={t("palette.placeholder")}
            aria-label={t("palette.placeholder")}
            aria-autocomplete="list"
            aria-expanded={entries.length > 0}
            aria-controls={entries.length ? "palette-list" : undefined}
            aria-activedescendant={
              entries[active] ? `palette-option-${active}` : undefined
            }
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <Kbd keys={["Esc"]} />
        </div>

        {entries.length === 0 ? (
          <p className="palette__empty" role="status">{t("palette.empty", { query })}</p>
        ) : (
          <ul className="palette__list" id="palette-list" ref={listRef} role="listbox">
            {entries.map((entry, index) => {
              const heading = entry.group !== lastGroup ? entry.group : null;
              lastGroup = entry.group;

              return (
                <li key={entry.id} role="presentation">
                  {heading && <p className="palette__group eyebrow">{heading}</p>}
                  <button
                    type="button"
                    id={`palette-option-${index}`}
                    role="option"
                    tabIndex={-1}
                    aria-selected={index === active}
                    data-active={index === active}
                    className={`palette__item${index === active ? " is-active" : ""}`}
                    onMouseMove={() => setActiveId(entry.id)}
                    onClick={() => {
                      entry.run();
                      onClose();
                    }}
                  >
                    {entry.icon && (
                      <span className="palette__icon">{entry.icon}</span>
                    )}
                    <span className="palette__label truncate">{entry.label}</span>
                    {entry.hint && (
                      <span className="palette__hint mono truncate">
                        {entry.hint}
                      </span>
                    )}
                    {entry.keys && <Kbd keys={entry.keys} />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <footer className="palette__foot">
          <span>
            <Kbd keys={["↑", "↓"]} /> {t("palette.navigate")}
          </span>
          <span>
            <Kbd keys={["Enter"]} /> {t("palette.run")}
          </span>
          <span>
            <Kbd keys={["Esc"]} /> {t("palette.dismiss")}
          </span>
        </footer>
      </div>
    </div>
  );
}
