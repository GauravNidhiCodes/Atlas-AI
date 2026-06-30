import { nanoid } from "nanoid";
import { getProvider, getProviderForModel } from "../providers";
import { toolRegistry } from "../tools";
import { toolService } from "@/services/tool.service";
import type {
  AgentLoopConfig,
  AgentLoopEvent,
  AgentLoopResult,
  AgentLoopStep,
  AgentLoopStepType,
} from "./types";

export class AgentLoopExecutor {
  private config: AgentLoopConfig;
  private steps: AgentLoopStep[] = [];

  constructor(config: AgentLoopConfig) {
    this.config = config;
  }

  private createStep(type: AgentLoopStepType, content = ""): AgentLoopStep {
    return {
      id: nanoid(),
      type,
      status: "pending",
      content,
    };
  }

  private async runStep(
    step: AgentLoopStep,
    fn: () => Promise<string>,
    onEvent: (event: AgentLoopEvent) => void
  ): Promise<string> {
    step.status = "running";
    step.startedAt = new Date();
    onEvent({ type: "step_start", step: { ...step } });

    const start = Date.now();
    try {
      const result = await fn();
      step.content = result;
      step.status = "completed";
      step.durationMs = Date.now() - start;
      step.completedAt = new Date();
      onEvent({ type: "step_complete", step: { ...step } });
      return result;
    } catch (error) {
      step.status = "failed";
      step.content = error instanceof Error ? error.message : "Step failed";
      step.durationMs = Date.now() - start;
      onEvent({ type: "step_complete", step: { ...step } });
      throw error;
    }
  }

  async *execute(
    userMessage: string,
    conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = []
  ): AsyncGenerator<AgentLoopEvent, AgentLoopResult, unknown> {
    const startTime = Date.now();
    const toolExecutions: AgentLoopResult["toolExecutions"] = [];
    let totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

    const thinkStep = this.createStep("think");
    this.steps.push(thinkStep);
    const thinkResult = await this.runStep(
      thinkStep,
      async () => `Analyzing: "${userMessage.slice(0, 100)}${userMessage.length > 100 ? "..." : ""}"`,
      (e) => { /* yielded below */ }
    );
    yield { type: "step_start", step: { ...thinkStep, status: "running" } };
    yield { type: "step_complete", step: { ...thinkStep, status: "completed", content: thinkResult } };

    const planStep = this.createStep("plan");
    this.steps.push(planStep);
    yield { type: "step_start", step: { ...planStep, status: "running" } };
    const planResult = await this.runStep(
      planStep,
      async () => {
        const enabledTools = this.config.enabledTools ?? toolRegistry.getEnabled().map((t) => t.name);
        if (enabledTools.length > 0) {
          return `Will evaluate if tools are needed. Available: ${enabledTools.join(", ")}`;
        }
        return "Direct response — no tools required";
      },
      () => {}
    );
    yield { type: "step_complete", step: { ...planStep, status: "completed", content: planResult } };

    const chooseToolStep = this.createStep("choose_tool");
    this.steps.push(chooseToolStep);
    yield { type: "step_start", step: { ...chooseToolStep, status: "running" } };

    const needsTool = userMessage.toLowerCase().includes("calculate") ||
      userMessage.toLowerCase().includes("search") ||
      userMessage.toLowerCase().includes("weather");

    let selectedTool: string | null = null;
    if (needsTool) {
      if (userMessage.toLowerCase().includes("calculate")) selectedTool = "calculator";
      else if (userMessage.toLowerCase().includes("search")) selectedTool = "web_search";
      else if (userMessage.toLowerCase().includes("weather")) selectedTool = "weather";
    }

    chooseToolStep.content = selectedTool
      ? `Selected tool: ${selectedTool}`
      : "No tool needed for this request";
    chooseToolStep.status = "completed";
    chooseToolStep.durationMs = 50;
    yield { type: "step_complete", step: { ...chooseToolStep } };

    if (selectedTool) {
      const executeStep = this.createStep("execute");
      this.steps.push(executeStep);
      yield { type: "step_start", step: { ...executeStep, status: "running" } };

      const toolResult = await toolService.execute(
        selectedTool,
        { query: userMessage },
        {
          agentId: this.config.agentId,
          userId: this.config.userId,
          conversationId: this.config.conversationId,
        },
        async (input, ctx) => toolRegistry.execute(selectedTool, input, ctx)
      );

      toolExecutions.push({
        toolName: selectedTool,
        input: { query: userMessage },
        output: toolResult.output,
        durationMs: toolResult.durationMs,
      });

      executeStep.content = `Executed ${selectedTool}`;
      executeStep.status = "completed";
      executeStep.durationMs = toolResult.durationMs;
      executeStep.metadata = { toolResult: toolResult.output };
      yield { type: "tool_execute", step: { ...executeStep } };
      yield { type: "step_complete", step: { ...executeStep } };

      const observeStep = this.createStep("observe");
      this.steps.push(observeStep);
      yield { type: "step_start", step: { ...observeStep, status: "running" } };
      observeStep.content = "Processed tool output successfully";
      observeStep.status = "completed";
      observeStep.durationMs = 30;
      yield { type: "step_complete", step: { ...observeStep } };
    }

    const respondStep = this.createStep("respond");
    this.steps.push(respondStep);
    yield { type: "step_start", step: { ...respondStep, status: "running" } };

    let response = "";
    try {
      const provider = getProvider(getProviderForModel(this.config.model));
      const messages = [
        { role: "system" as const, content: this.config.systemPrompt },
        ...conversationHistory.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
        { role: "user" as const, content: userMessage },
      ];

      if (provider?.isConfigured) {
        const stream = provider.chatStream({
          model: this.config.model,
          messages,
          temperature: this.config.temperature,
          stream: true,
        });

        for await (const chunk of stream) {
          if (chunk.type === "content" && chunk.content) {
            response += chunk.content;
            yield { type: "response_chunk", chunk: chunk.content };
          }
          if (chunk.usage) {
            totalUsage = {
              promptTokens: chunk.usage.promptTokens,
              completionTokens: chunk.usage.completionTokens,
              totalTokens: chunk.usage.totalTokens,
            };
          }
        }
      } else {
        response = this.generateFallbackResponse(userMessage, selectedTool);
        for (const word of response.split(" ")) {
          yield { type: "response_chunk", chunk: word + " " };
          await new Promise((r) => setTimeout(r, 30));
        }
        totalUsage = {
          promptTokens: Math.ceil(userMessage.length / 4),
          completionTokens: Math.ceil(response.length / 4),
          totalTokens: Math.ceil((userMessage.length + response.length) / 4),
        };
      }
    } catch {
      response = this.generateFallbackResponse(userMessage, selectedTool);
      yield { type: "response_chunk", chunk: response };
      totalUsage = {
        promptTokens: 100,
        completionTokens: 50,
        totalTokens: 150,
      };
    }

    respondStep.content = "Response generated";
    respondStep.status = "completed";
    respondStep.durationMs = Date.now() - startTime;
    yield { type: "step_complete", step: { ...respondStep } };

    const result: AgentLoopResult = {
      response,
      steps: this.steps,
      toolExecutions,
      usage: totalUsage,
      totalDurationMs: Date.now() - startTime,
    };

    yield { type: "complete", result };
    return result;
  }

  private generateFallbackResponse(message: string, tool: string | null): string {
    if (tool) {
      return `I've processed your request using the ${tool} tool. In production, this would return real results. Your message was: "${message.slice(0, 200)}"`;
    }
    return `I understand your request. Configure your OpenAI API key in \`.env\` to enable live responses. Your message: "${message.slice(0, 200)}"`;
  }
}

export { type AgentLoopConfig, type AgentLoopEvent, type AgentLoopResult, type AgentLoopStep } from "./types";
export { STEP_LABELS, STEP_DESCRIPTIONS } from "./types";
