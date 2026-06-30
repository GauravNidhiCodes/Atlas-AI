import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { parseBody, parseQuery } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  createConversationSchema,
  listConversationsSchema,
} from "@/validators/conversation.validator";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const query = parseQuery(
      listConversationsSchema,
      Object.fromEntries(request.nextUrl.searchParams)
    );
    const result = await conversationService.list(agentId, user.id, query);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "conversations.GET");
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const body = parseBody(createConversationSchema, await request.json());
    const conversation = await conversationService.create(
      agentId,
      user.id,
      body
    );
    return apiSuccess(conversation, 201);
  } catch (error) {
    return handleApiError(error, "conversations.POST");
  }
}
