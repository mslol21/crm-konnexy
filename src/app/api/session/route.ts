import { getSessionStatus } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import { jsonItem } from "@/server/http/route-helpers";

export async function GET(request: Request) {
  try {
    const status = await getSessionStatus(request);
    return jsonItem(status);
  } catch (error) {
    return handleApiError(error);
  }
}
