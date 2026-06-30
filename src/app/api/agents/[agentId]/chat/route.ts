import { NextRequest } from "next/server";
import { conversationService } from "@/services/conversation.service";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { handleApiError } from "@/lib/api/response";
import { chatMessageSchema } from "@/validators/conversation.validator";
import { AgentLoopExecutor } from "@/lib/ai/agent-loop";
import { ensureToolsRegistered } from "@/lib/ai/tools/bootstrap";
import "@/lib/ai/tools";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    await ensureToolsRegistered();

    const body = await request.json();
    const input = parseBody(chatMessageSchema, body);

    const { agent, conversationId, conversationHistory } =
      await conversationService.prepareChat(agentId, user.id, input);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: unknown) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          send({ type: "conversation_id", conversationId });

          const executor = new AgentLoopExecutor({
            agentId,
            userId: user.id,
            conversationId,
            systemPrompt:
              agent.systemPrompt ||
              `You are ${agent.name}. ${agent.personality}`,
            model: agent.model,
            temperature: agent.temperature,
          });

          let fullResponse = "";
          let usage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
          let totalDurationMs = 0;

          for await (const event of executor.execute(
            input.content,
            conversationHistory
          )) {
            send(event);
            if (event.type === "response_chunk" && event.chunk) {
              fullResponse += event.chunk;
            }
            if (event.type === "complete" && event.result) {
              usage = event.result.usage;
              totalDurationMs = event.result.totalDurationMs;
            }
          }

          await conversationService.saveAssistantMessage(
            conversationId,
            user.id,
            agentId,
            fullResponse,
            {
              tokenCount: usage.totalTokens,
              latencyMs: totalDurationMs,
            }
          );

          send({ type: "done" });
        } catch (error) {
          send({
            type: "error",
            error: error instanceof Error ? error.message : "Unknown error",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return handleApiError(error, "chat.POST");
  }
}
