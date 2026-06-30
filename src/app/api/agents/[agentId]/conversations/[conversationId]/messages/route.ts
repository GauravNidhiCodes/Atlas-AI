import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { streamAssistantResponse } from "@/services/chat-stream.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { handleApiError } from "@/lib/api/response";
import { sendMessageSchema } from "@/validators/conversation.validator";
import {
  chatStreamHeaders,
  createChatEventStreamWithSignal,
} from "@/lib/chat/stream-events";
import { serializeMessage } from "@/lib/chat/api";

interface RouteParams {
  params: Promise<{ agentId: string; conversationId: string }>;
}

export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;
    const body = parseBody(sendMessageSchema, await request.json());

    const { userMessage } = await conversationService.createUserMessage(
      agentId,
      conversationId,
      user.id,
      body
    );

    const stream = createChatEventStreamWithSignal(
      request.signal,
      async (send, signal) => {
        send({
          type: "user_message",
          userMessage: serializeMessage(userMessage),
        });

        await streamAssistantResponse({
          agentId,
          conversationId,
          userId: user.id,
          send,
          signal,
        });
      }
    );

    return new Response(stream, { headers: chatStreamHeaders() });
  } catch (error) {
    return handleApiError(error, "conversations.[id].messages.POST");
  }
}
