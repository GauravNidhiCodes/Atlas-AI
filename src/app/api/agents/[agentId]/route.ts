import { NextRequest } from "next/server";
import { agentService } from "@/services/agent.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { updateAgentSchema } from "@/validators/agent.validator";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const agent = await agentService.getById(agentId, user.id);
    return apiSuccess({ agent });
  } catch (error) {
    return handleApiError(error, "agents.[id].GET");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const body = await request.json();
    const input = parseBody(updateAgentSchema, body);
    const agent = await agentService.update(agentId, user.id, input);
    return apiSuccess({ agent });
  } catch (error) {
    return handleApiError(error, "agents.[id].PATCH");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    await agentService.softDelete(agentId, user.id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error, "agents.[id].DELETE");
  }
}
