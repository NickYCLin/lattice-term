import { open } from "@tauri-apps/plugin-dialog";

export async function choosePrivateKeyPath(title: string): Promise<string | null> {
  const selected = await open({
    directory: false,
    multiple: false,
    title,
  });
  return typeof selected === "string" ? selected : null;
}
