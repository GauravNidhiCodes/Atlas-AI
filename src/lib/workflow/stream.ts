import type { WorkflowStreamEvent } from "./types";

export function workflowStreamHeaders(): HeadersInit {
  return {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  };
}

export function createWorkflowEventStream(
  requestSignal: AbortSignal,
  handler: (send: (event: WorkflowStreamEvent) => void, signal: AbortSignal) => Promise<void>
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const send = (event: WorkflowStreamEvent) => {
        if (requestSignal.aborted) return;
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      };

      try {
        await handler(send, requestSignal);
      } catch (error) {
        if (!requestSignal.aborted) {
          send({
            type: "workflow_error",
            message:
              error instanceof Error ? error.message : "Workflow execution failed",
          });
        }
      } finally {
        controller.close();
      }
    },
  });
}
