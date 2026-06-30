import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { workflowService } from "@/services/workflow.service";

interface RouteParams {
  params: Promise<{ agentId: string; runId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { runId } = await params;
    const run = await workflowService.getRun(runId, user.id);
    return apiSuccess({ run });
  } catch (error) {
    return handleApiError(error, "workflows.run.GET");
  }
}
