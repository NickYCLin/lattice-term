import type { I18nValue } from "../i18n/context";

export function agentLaunchError(reason: unknown, translate: I18nValue["t"], fallback?: string) {
  const message = reason instanceof Error ? reason.message : String(reason);
  const match = /At most (\d+) agent sessions may run at once\./i.exec(message);
  return match ? translate("terminal.addCli.limitReached", { limit: match[1] }) : fallback ?? message;
}
