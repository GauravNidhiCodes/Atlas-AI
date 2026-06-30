import { toolService } from "@/services/tool.service";

let synced = false;

export async function ensureToolsRegistered(): Promise<void> {
  if (synced) return;
  await toolService.bootstrapRegistry();
  synced = true;
}
