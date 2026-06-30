import { NextRequest } from "next/server";
import { agentService } from "@/services/agent.service";
import { requireUser } from "@/lib/api/request";
import { parseBody, parseQuery } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { createAgentSchema, listAgentsSchema } from "@/validators/agent.validator";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const query = parseQuery(listAgentsSchema, Object.fromEntries(request.nextUrl.searchParams));
    const result = await agentService.list(user.id, query);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "agents.GET");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const input = parseBody(createAgentSchema, body);
    const agent = await agentService.create(user.id, input);
    return apiSuccess({ agent }, 201);
  } catch (error) {
    return handleApiError(error, "agents.POST");
  }
}
