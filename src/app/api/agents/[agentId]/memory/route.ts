import { NextRequest } from "next/server";
import { memoryService } from "@/services/memory.service";
import { requireUser } from "@/lib/api/request";
import { parseBody, parseQuery } from "@/lib/api/validation";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  createMemorySchema,
  updateMemorySchema,
  listMemoriesSchema,
} from "@/validators/memory.validator";

interface RouteParams {
  params: Promise<{ agentId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const query = parseQuery(listMemoriesSchema, Object.fromEntries(request.nextUrl.searchParams));
    const result = await memoryService.list(agentId, user.id, query);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "memory.GET");
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { agentId } = await params;
    const body = await request.json();
    const input = parseBody(createMemorySchema, body);
    const memory = await memoryService.create(agentId, user.id, input);
    return apiSuccess({ memory }, 201);
  } catch (error) {
    return handleApiError(error, "memory.POST");
  }
}
