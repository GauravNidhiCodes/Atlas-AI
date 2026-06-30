import { toolRegistry } from "./registry";
import { toolService } from "@/services/tool.service";

let synced = false;

export async function ensureToolsRegistered(): Promise<void> {
  if (synced) return;

  const definitions = toolRegistry.getDefinitions();
  await toolService.syncRegistryTools(
    definitions.map((d) => ({
      name: d.name,
      description: d.description,
      category: d.category,
      inputSchema: d.parameters,
    }))
  );

  synced = true;
}
