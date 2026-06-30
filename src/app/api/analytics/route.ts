import { requireUser } from "@/lib/api/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { analyticsService } from "@/services/analytics.service";

export async function GET() {
  try {
    const user = await requireUser();
    const data = await analyticsService.getDashboardStats(user.id);
    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error, "analytics.GET");
  }
}
