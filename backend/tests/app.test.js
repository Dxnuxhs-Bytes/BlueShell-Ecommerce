const request = require("supertest");
const app = require("../app");

describe("BlueShell E-commerce API", () => {
  describe("GET /api/health", () => {
    it("should return API health status", async () => {
      const response = await request(app).get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: "BlueShell E-commerce API is running.",
        environment: "test",
      });
    });
  });

  describe("Unknown routes", () => {
    it("should return 404 for an unknown endpoint", async () => {
      const response = await request(app).get("/api/unknown");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        success: false,
        message: "API endpoint not found.",
      });
    });
  });

  describe("Security headers", () => {
    it("should include important Helmet security headers", async () => {
      const response = await request(app).get("/api/health");

      expect(response.headers["x-content-type-options"]).toBe("nosniff");
      expect(response.headers["x-frame-options"]).toBe("SAMEORIGIN");
      expect(response.headers["content-security-policy"]).toBeDefined();
      expect(response.headers["referrer-policy"]).toBe("no-referrer");
    });

    it("should not expose the Express technology header", async () => {
      const response = await request(app).get("/api/health");

      expect(response.headers["x-powered-by"]).toBeUndefined();
    });

    it("should not send HSTS in the test environment", async () => {
      const response = await request(app).get("/api/health");

      expect(response.headers["strict-transport-security"]).toBeUndefined();
    });
  });

  describe("CORS configuration", () => {
    it("should allow the configured frontend origin", async () => {
      const response = await request(app)
        .get("/api/health")
        .set("Origin", "http://localhost:5173");

      expect(response.headers["access-control-allow-origin"])
        .toBe("http://localhost:5173");
    });

    it("should not allow an unconfigured frontend origin", async () => {
      const response = await request(app)
        .get("/api/health")
        .set("Origin", "https://untrusted.example");

      expect(response.headers["access-control-allow-origin"])
        .not.toBe("https://untrusted.example");
    });
  });

  describe("Malformed JSON", () => {
    it("should reject malformed JSON with HTTP 400 and a safe message", async () => {
      const response = await request(app)
        .post("/api/health")
        .set("Content-Type", "application/json")
        .send('{"invalid":');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        message: "Invalid JSON request body.",
      });
    });

    it("should reject oversized JSON with HTTP 413", async () => {
      const response = await request(app)
        .post("/api/health")
        .set("Content-Type", "application/json")
        .send(JSON.stringify({ data: "x".repeat(1024 * 1024 + 100) }));

      expect(response.status).toBe(413);
      expect(response.body).toEqual({
        success: false,
        message: "Request body is too large.",
      });
    });
  });
});
