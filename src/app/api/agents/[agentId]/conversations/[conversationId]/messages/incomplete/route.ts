import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { saveIncompleteMessageSchema } from "@/validators/conversation.validator";
import { serializeMessage } from "@/lib/chat/api";

interface RouteParams {
  params: Promise<{ agentId: string; conversationId: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;
    const body = parseBody(saveIncompleteMessageSchema, await request.json());
    const message = await conversationService.saveIncompleteAssistant(
      agentId,
      conversationId,
      user.id,
      body
    );
    return apiSuccess({ message: serializeMessage(message) }, 201);
  } catch (error) {
    return handleApiError(error, "conversations.[id].messages.incomplete.POST");
  }
}
