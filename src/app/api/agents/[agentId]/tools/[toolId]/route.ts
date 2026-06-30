import { NextRequest } from "next/server";
import { toolService } from "@/services/tool.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { updateAgentToolSchema } from "@/validators/tool.validator";

interface RouteParams {
  params: Promise<{ agentId: string; toolId: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, toolId } = await params;
    const body = await request.json();
    const input = parseBody(updateAgentToolSchema, body);
    const result = await toolService.setAgentToolEnabled(
      agentId,
      user.id,
      toolId,
      input.isEnabled
    );
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "tools.[toolId].PATCH");
  }
}
