import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { parseQuery } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { listConversationsSchema } from "@/validators/conversation.validator";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const query = parseQuery(listConversationsSchema, Object.fromEntries(request.nextUrl.searchParams));
    const result = await conversationService.list(agentId, user.id, query);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "conversations.GET");
  }
}
