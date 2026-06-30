import { NextRequest } from "next/server";
import { streamContinueResponse } from "@/services/chat-stream.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { handleApiError } from "@/lib/api/response";
import { z } from "zod";
import {
  chatStreamHeaders,
  createChatEventStreamWithSignal,
} from "@/lib/chat/stream-events";

const continueSchema = z.object({
  messageId: z.string().min(1),
});

interface RouteParams {
  params: Promise<{ agentId: string; conversationId: string }>;
}

export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId, conversationId } = await params;
    const body = parseBody(continueSchema, await request.json());

    const stream = createChatEventStreamWithSignal(
      request.signal,
      async (send, signal) => {
        await streamContinueResponse({
          agentId,
          conversationId,
          userId: user.id,
          messageId: body.messageId,
          send,
          signal,
        });
      }
    );

    return new Response(stream, { headers: chatStreamHeaders() });
  } catch (error) {
    return handleApiError(error, "conversations.[id].continue.POST");
  }
}
