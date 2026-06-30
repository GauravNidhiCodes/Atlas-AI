import { NextRequest } from "next/server";
import { knowledgeService } from "@/services/knowledge.service";
import { requireUser } from "@/lib/api/request";
import { handleApiError, apiSuccess } from "@/lib/api/response";
import { ensurePgVectorExtension } from "@/lib/db/pgvector";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const documents = await knowledgeService.list(agentId, user.id);
    return apiSuccess({ documents });
  } catch (error) {
    return handleApiError(error, "knowledge.GET");
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    await ensurePgVectorExtension();
    const user = await requireUser();
    const { agentId } = await params;
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return handleApiError(
        new Error("No file provided"),
        "knowledge.POST"
      );
    }

    const document = await knowledgeService.upload(agentId, user.id, file);
    return apiSuccess({ document }, 201);
  } catch (error) {
    return handleApiError(error, "knowledge.POST");
  }
}
