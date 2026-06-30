import { NextRequest } from "next/server";
import { knowledgeService } from "@/services/knowledge.service";
import { requireUser } from "@/lib/api/request";
import { handleApiError, apiSuccess } from "@/lib/api/response";

interface RouteParams {
  params: Promise<{ agentId: string; documentId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, documentId } = await params;
    const document = await knowledgeService.getById(
      agentId,
      documentId,
      user.id
    );
    return apiSuccess({ document });
  } catch (error) {
    return handleApiError(error, "knowledge.[id].GET");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, documentId } = await params;
    const result = await knowledgeService.delete(
      agentId,
      documentId,
      user.id
    );
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "knowledge.[id].DELETE");
  }
}
