import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  createWorkflowEventStream,
  workflowStreamHeaders,
} from "@/lib/workflow/stream";
import { workflowService } from "@/services/workflow.service";
import { z } from "zod";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const graph = await workflowService.getWorkflowGraph(agentId, user.id);
    return apiSuccess(graph);
  } catch (error) {
    return handleApiError(error, "workflows.GET");
  }
}

const runSchema = z.object({
  prompt: z.string().min(1).max(10000),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const body = await request.json();
    const input = parseBody(runSchema, body);

    const stream = createWorkflowEventStream(request.signal, async (send, signal) => {
      const { workflowEngineService } = await import(
        "@/services/workflow-engine.service"
      );
      await workflowEngineService.executeRun({
        coordinatorAgentId: agentId,
        userId: user.id,
        userPrompt: input.prompt,
        send,
        signal,
      });
    });

    return new Response(stream, { headers: workflowStreamHeaders() });
  } catch (error) {
    return handleApiError(error, "workflows.POST");
  }
}
