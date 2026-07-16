import { describe, it, expect, vi, beforeEach } from "vitest";
import OpenAI from "openai";
import { runGtmRoleMarketResearch } from "./role-market.js";
import * as searchClient from "@majico-xyz/search";
import * as loadPromptModule from "@majico-xyz/llm";
import * as usageModule from "@majico-xyz/llm";

vi.mock("@/lib/search/client");
vi.mock("@/lib/llm/load-prompt");
vi.mock("@/lib/llm/usage");

vi.mock("openai", () => {
  return {
    default: vi.fn().mockImplementation(function () {
      return {
        chat: {
          completions: {
            create: vi.fn(),
          },
        },
      };
    }),
  };
});

const webSearchWithCache =
  searchClient.webSearchWithCache as unknown as ReturnType<typeof vi.fn>;
const loadPrompt = loadPromptModule.loadPrompt as unknown as ReturnType<
  typeof vi.fn
>;
const recordUsage = usageModule.recordUsage as unknown as ReturnType<
  typeof vi.fn
>;
const mockedOpenAI = OpenAI as unknown as ReturnType<typeof vi.fn>;

describe("runGtmRoleMarketResearch", () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV, OPENAI_API_KEY: "test-key" };
    vi.clearAllMocks();
  });

  it("returns null when role is empty", async () => {
    const result = await runGtmRoleMarketResearch("   ", "ctx");
    expect(result).toBeNull();
  });

  it("returns null when no snippets are found", async () => {
    webSearchWithCache.mockResolvedValue([]);

    const result = await runGtmRoleMarketResearch("Head of Marketing", "");

    expect(result).toBeNull();
  });

  it("returns snapshot when signals and buckets are available", async () => {
    webSearchWithCache.mockResolvedValue([
      { title: "Role overview", snippet: "Some snippet" },
    ]);

    loadPrompt.mockImplementation((name: string) => {
      if (name === "gtm-role-market-signals") {
        return "signals template with {{role}} {{nicheContext}} {{snippets}}";
      }
      if (name === "gtm-role-market-buckets") {
        return "buckets template with {{role}} {{nicheContext}} {{signalsJson}}";
      }
      return "";
    });

    const createMock = vi
      .fn()
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                competitionSignals: [],
                buyerAccessibilitySignals: [],
                buyingComplexitySignals: [],
                jobCountPhrases: [],
                industriesMentioned: [],
                geographyScope: "global",
              }),
            },
          },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1 },
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                easeOfEntryForSales: "medium",
                easeOfEntryExplanation: "Moderate competition",
                marketSize: "large",
                marketSizeExplanation: "Growing demand",
              }),
            },
          },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1 },
      });
    mockedOpenAI.mockImplementation(function () {
      return {
        chat: {
          completions: {
            // `runGtmRoleMarketResearch` creates a new OpenAI client per phase,
            // so we reuse one mock across all instances to preserve call order.
            create: createMock,
          },
        },
      } as any;
    });

    const result = await runGtmRoleMarketResearch(
      "Head of Marketing",
      "B2B SaaS"
    );

    expect(result).not.toBeNull();
    expect(result?.role).toBe("Head of Marketing");
    expect(result?.nicheContext).toBe("B2B SaaS");
    // The mocked buckets response should be reflected in the snapshot.
    expect(result?.marketSize).toBeDefined();
    expect(recordUsage).toHaveBeenCalled();
  });
});
