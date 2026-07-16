import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockCreate = vi.fn();
vi.mock("openai", () => ({
  default: class MockOpenAI {
    chat = {
      completions: {
        create: mockCreate,
      },
    };
  },
}));
vi.mock("@/lib/llm/usage", () => ({
  recordUsage: vi.fn(),
  logOpenAIError: vi.fn(),
  getUsageContext: vi.fn(() => undefined),
}));

describe("generateGtmStrategy (integration)", () => {
  beforeEach(() => {
    mockCreate.mockReset();
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("OPENAI_BASE_URL", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when OPENAI_API_KEY is missing", async () => {
    vi.unstubAllEnvs();
    delete process.env.OPENAI_API_KEY;
    const { generateGtmStrategy } = await import("./generate");
    const result = await generateGtmStrategy("Brief", "Product");
    expect(result).toBeNull();
  });

  it("returns blueprint when prompts exist and OpenAI returns valid JSON", async () => {
    const blueprintJson = JSON.stringify({
      targetMarket: "SMBs",
      positioning: "Save time",
      primaryChannel: "LinkedIn",
      contentEngineFocus: ["Evergreen"],
    });
    const storiesJson = JSON.stringify({
      jobPerformer: "Product manager",
      focusJob: "Ship on time",
      jobStories: [
        {
          when: "When I deploy",
          wantTo: "I want it fast",
          soICan: "So I can ship",
        },
        {
          when: "When I debug",
          wantTo: "I want logs",
          soICan: "So I can fix",
        },
      ],
    });
    const outcomesJson = JSON.stringify({
      successCriteria: ["Fast", "Reliable", "Clear"],
    });
    mockCreate
      // JTBD stories
      .mockResolvedValueOnce({
        choices: [{ message: { content: storiesJson } }],
        usage: { prompt_tokens: 10, completion_tokens: 25 },
      })
      // JTBD outcomes
      .mockResolvedValueOnce({
        choices: [{ message: { content: outcomesJson } }],
        usage: { prompt_tokens: 10, completion_tokens: 15 },
      })
      // GTM blueprint (conditioned on JTBD)
      .mockResolvedValueOnce({
        choices: [{ message: { content: blueprintJson } }],
        usage: { prompt_tokens: 10, completion_tokens: 20 },
      });

    const { generateGtmStrategy } = await import("./generate");
    const result = await generateGtmStrategy(
      "Our product helps teams.",
      "TestProduct"
    );
    expect(result).not.toBeNull();
    expect(result!.targetMarket).toBe("SMBs");
    expect(result!.positioning).toBe("Save time");
    expect(result!.jtbd.jobPerformer).toBe("Product manager");
    expect(result!.jtbd.successCriteria).toContain("Fast");
  });
});
