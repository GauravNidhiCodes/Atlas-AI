import { NextRequest } from "next/server";
import { streamAssistantResponse } from "@/services/chat-stream.service";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { handleApiError } from "@/lib/api/response";
import {
  chatStreamHeaders,
  createChatEventStreamWithSignal,
} from "@/lib/chat/stream-events";

interface RouteParams {
  params: Promise<{ agentId: string; conversationId: string }>;
}

export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;

    await conversationService.getStreamContext(
      agentId,
      conversationId,
      user.id
    );

    const stream = createChatEventStreamWithSignal(
      request.signal,
      async (send, signal) => {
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
    return handleApiError(error, "conversations.[id].generate.POST");
  }
}
