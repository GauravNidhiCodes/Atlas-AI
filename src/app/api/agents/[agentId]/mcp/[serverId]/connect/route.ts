import { NextRequest } from "next/server";
import { mcpService } from "@/services/mcp.service";
import { requireUser } from "@/lib/api/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";

interface RouteParams {
  params: Promise<{ agentId: string; serverId: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, serverId } = await params;
    const result = await mcpService.connect(agentId, user.id, serverId);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "mcp.connect.POST");
  }
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, serverId } = await params;
    const health = await mcpService.healthCheck(agentId, user.id, serverId);
    return apiSuccess(health);
  } catch (error) {
    return handleApiError(error, "mcp.health.GET");
  }
}
