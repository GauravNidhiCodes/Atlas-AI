import { NextRequest } from "next/server";
import { knowledgeService } from "@/services/knowledge.service";
import { requireUser } from "@/lib/api/request";
import { handleApiError, apiSuccess } from "@/lib/api/response";

interface RouteParams {
  params: Promise<{ agentId: string; documentId: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, documentId } = await params;
    const document = await knowledgeService.reindex(
      agentId,
      documentId,
      user.id
    );
    return apiSuccess({ document });
  } catch (error) {
    return handleApiError(error, "knowledge.[id].reindex.POST");
  }
}
