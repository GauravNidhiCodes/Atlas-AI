import { NextRequest } from "next/server";
import { mcpService } from "@/services/mcp.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { createMcpServerSchema } from "@/validators/tool.validator";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const servers = await mcpService.listServers(agentId, user.id);
    return apiSuccess({ servers });
  } catch (error) {
    return handleApiError(error, "mcp.GET");
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const body = await request.json();
    const input = parseBody(createMcpServerSchema, body);
    const server = await mcpService.createServer(agentId, user.id, input);
    return apiSuccess({ server }, 201);
  } catch (error) {
    return handleApiError(error, "mcp.POST");
  }
}
