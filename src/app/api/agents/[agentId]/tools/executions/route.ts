import { NextRequest } from "next/server";
import { toolService } from "@/services/tool.service";
import { requireUser } from "@/lib/api/request";
import { parseQuery } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { listExecutionsSchema } from "@/validators/tool.validator";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const query = parseQuery(
      listExecutionsSchema,
      Object.fromEntries(request.nextUrl.searchParams)
    );
    const result = await toolService.getExecutions(
      agentId,
      user.id,
      query.page,
      query.limit
    );
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "tools.executions.GET");
  }
}
