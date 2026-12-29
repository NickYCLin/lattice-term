import { expect, it } from "vitest";
import { agentLaunchError } from "./agentLaunchError";

it.each([32, 64])("reports the service's actual limit of %i", (limit) => {
  const message = `At most ${limit} agent sessions may run at once.`;
  for (const reason of [message, new Error(message)]) {
    expect(agentLaunchError(reason, (key, values) => `${key}:${values?.limit}`, "fallback"))
      .toBe(`terminal.addCli.limitReached:${limit}`);
  }
});

it("preserves the caller's disclosure policy for unrelated failures", () => {
  expect(agentLaunchError(new Error("detail"), String, "fallback")).toBe("fallback");
  expect(agentLaunchError("detail", String)).toBe("detail");
});
