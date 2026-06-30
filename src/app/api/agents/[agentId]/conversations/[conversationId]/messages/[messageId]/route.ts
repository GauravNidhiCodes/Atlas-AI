import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { updateMessageSchema } from "@/validators/conversation.validator";
import { serializeMessage } from "@/lib/chat/api";

interface RouteParams {
  params: Promise<{
    agentId: string;
    conversationId: string;
    messageId: string;
  }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId, messageId } = await params;
    const body = parseBody(updateMessageSchema, await request.json());
    const message = await conversationService.updateUserMessage(
      agentId,
      conversationId,
      messageId,
      user.id,
      body
    );
    return apiSuccess({ message: serializeMessage(message) });
  } catch (error) {
    return handleApiError(error, "conversations.[id].messages.[id].PATCH");
  }
}
