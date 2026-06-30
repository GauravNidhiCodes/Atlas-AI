import { NextRequest } from "next/server";
import { mcpService } from "@/services/mcp.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { updateMcpServerSchema } from "@/validators/tool.validator";

interface RouteParams {
  params: Promise<{ agentId: string; serverId: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, serverId } = await params;
    const body = await request.json();
    const input = parseBody(updateMcpServerSchema, body);
    const server = await mcpService.updateServer(agentId, user.id, serverId, input);
    return apiSuccess({ server });
  } catch (error) {
    return handleApiError(error, "mcp.[serverId].PATCH");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, serverId } = await params;
    await mcpService.deleteServer(agentId, user.id, serverId);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error, "mcp.[serverId].DELETE");
  }
}
