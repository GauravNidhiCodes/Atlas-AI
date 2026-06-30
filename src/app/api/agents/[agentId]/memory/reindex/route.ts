import { NextRequest } from "next/server";
import { memoryService } from "@/services/memory.service";
import { requireUser } from "@/lib/api/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const result = await memoryService.reindex(agentId, user.id);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "memory.reindex.POST");
  }
}
