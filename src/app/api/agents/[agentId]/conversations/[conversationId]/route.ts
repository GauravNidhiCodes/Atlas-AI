import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { updateConversationSchema } from "@/validators/conversation.validator";

interface RouteParams {
  params: Promise<{ agentId: string; conversationId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;
    const conversation = await conversationService.getByIdForAgent(
      agentId,
      conversationId,
      user.id
    );
    return apiSuccess(conversation);
  } catch (error) {
    return handleApiError(error, "conversations.[id].GET");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;
    const body = parseBody(updateConversationSchema, await request.json());
    const conversation = await conversationService.updateConversation(
      agentId,
      conversationId,
      user.id,
      body
    );
    return apiSuccess(conversation);
  } catch (error) {
    return handleApiError(error, "conversations.[id].PATCH");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;
    const result = await conversationService.deleteConversation(
      agentId,
      conversationId,
      user.id
    );
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "conversations.[id].DELETE");
  }
}
