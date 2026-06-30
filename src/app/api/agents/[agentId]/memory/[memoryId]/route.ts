import { NextRequest } from "next/server";
import { memoryService } from "@/services/memory.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { updateMemorySchema } from "@/validators/memory.validator";

interface RouteParams {
  params: Promise<{ agentId: string; memoryId: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, memoryId } = await params;
    const body = await request.json();
    const input = parseBody(updateMemorySchema, body);
    const memory = await memoryService.update(agentId, user.id, memoryId, input);
    return apiSuccess({ memory });
  } catch (error) {
    return handleApiError(error, "memory.[id].PATCH");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, memoryId } = await params;
    await memoryService.delete(agentId, user.id, memoryId);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error, "memory.[id].DELETE");
  }
}
