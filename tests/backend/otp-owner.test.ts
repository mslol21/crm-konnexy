import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ post: vi.fn(), getAuth: vi.fn() }));
vi.mock("@/server/auth/neon", () => ({ getNeonAuth: mock.getAuth }));
import { POST } from "@/app/api/auth/[...path]/route";

beforeEach(() => {
  vi.stubEnv("OWNER_EMAIL", "owner@example.com");
  vi.stubEnv("APP_ORIGIN", "https://crm.example.com");
  mock.getAuth.mockReturnValue({ handler: () => ({ POST: mock.post }) });
  mock.post.mockImplementation(async (request: Request) => Response.json(await request.json()));
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

function send(email: string, origin = "https://crm.example.com") {
  return POST(new Request("https://crm.example.com/api/auth/email-otp/send-verification-otp", {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "X-Requested-With": "KonnexyCRM" },
    body: JSON.stringify({ email, type: "sign-in" }),
  }), { params: Promise.resolve({ path: ["email-otp", "send-verification-otp"] }) });
}

describe("OTP privado", () => {
  it("não encaminha pedidos de código para terceiros", async () => {
    expect((await send("stranger@example.com")).status).toBe(403);
    expect(mock.post).not.toHaveBeenCalled();
  });
  it("rejeita origem externa antes de contatar o provedor", async () => {
    expect((await send("owner@example.com", "https://evil.example")).status).toBe(403);
    expect(mock.post).not.toHaveBeenCalled();
  });
  it("encaminha corpo íntegro para o provedor após validar proprietário e origem", async () => {
    const response = await send("owner@example.com");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ email: "owner@example.com", type: "sign-in" });
    expect(mock.post).toHaveBeenCalledTimes(1);
  });
  it("não libera código se o proprietário não estiver configurado", async () => {
    vi.stubEnv("OWNER_EMAIL", "");
    expect((await send("owner@example.com")).status).toBe(503);
    expect(mock.post).not.toHaveBeenCalled();
  });
});
