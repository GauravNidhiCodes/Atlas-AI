import { NextRequest } from "next/server";
import { agentService } from "@/services/agent.service";
import { requireUser } from "@/lib/api/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const agent = await agentService.duplicate(agentId, user.id);
    return apiSuccess({ agent }, 201);
  } catch (error) {
    return handleApiError(error, "agents.[id].duplicate");
  }
}
