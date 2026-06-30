import { NextRequest } from "next/server";
import { toolService } from "@/services/tool.service";
import { requireUser } from "@/lib/api/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const result = await toolService.listForAgent(agentId, user.id);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "tools.GET");
  }
}
