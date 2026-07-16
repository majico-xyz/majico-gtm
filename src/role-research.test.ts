import { describe, it, expect, vi, beforeEach } from "vitest";
import OpenAI from "openai";
import {
  suggestGtmRoleArchetypes,
  generateGtmRoleQueries,
} from "./role-research.js";
import * as loadPromptModule from "@majico-xyz/llm";
import * as usageModule from "@majico-xyz/llm";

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

const loadPrompt = loadPromptModule.loadPrompt as unknown as ReturnType<
  typeof vi.fn
>;
const recordUsage = usageModule.recordUsage as unknown as ReturnType<
  typeof vi.fn
>;
const mockedOpenAI = OpenAI as unknown as ReturnType<typeof vi.fn>;

describe("GTM role research LLM helpers", () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV, OPENAI_API_KEY: "test-key" };
    vi.clearAllMocks();
  });

  it("suggestGtmRoleArchetypes returns [] when no client", async () => {
    delete process.env.OPENAI_API_KEY;

    const result = await suggestGtmRoleArchetypes(
      "Brief",
      "Product",
      "Audience"
    );

    expect(result).toEqual([]);
  });

  it("suggestGtmRoleArchetypes parses archetypes and expands compound labels", async () => {
    loadPrompt.mockReturnValue("template with {{brandBrief}}");

    mockedOpenAI.mockImplementation(function () {
      return {
        chat: {
          completions: {
            create: vi.fn().mockResolvedValue({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      archetypes: [
                        {
                          id: "a",
                          label: "Head of Marketing and VP Marketing",
                          description: "desc",
                          whyGoodFit: "fit",
                        },
                      ],
                    }),
                  },
                },
              ],
              usage: { prompt_tokens: 1, completion_tokens: 1 },
            }),
          },
        },
      } as any;
    });

    const result = await suggestGtmRoleArchetypes(
      "Brief",
      "Product",
      "Audience"
    );

    expect(result.length).toBeGreaterThanOrEqual(2);
    expect(result[0].label).toContain("Head of Marketing");
    expect(result[1].label).toContain("VP Marketing");
    expect(recordUsage).toHaveBeenCalled();
  });

  it("generateGtmRoleQueries returns [] when template missing", async () => {
    loadPrompt.mockReturnValue("");

    const result = await generateGtmRoleQueries(
      "Brief",
      "Product",
      "Audience",
      "Hint"
    );

    expect(result).toEqual([]);
  });

  it("generateGtmRoleQueries parses lines into queries", async () => {
    loadPrompt.mockReturnValue("queries template");

    mockedOpenAI.mockImplementation(function () {
      return {
        chat: {
          completions: {
            create: vi.fn().mockResolvedValue({
              choices: [
                {
                  message: {
                    content: "1. query one\n2) query two\nquery three",
                  },
                },
              ],
              usage: { prompt_tokens: 1, completion_tokens: 1 },
            }),
          },
        },
      } as any;
    });

    const queries = await generateGtmRoleQueries(
      "Brief",
      "Product",
      "Audience",
      "Hint"
    );

    expect(queries.slice(0, 3)).toEqual([
      "query one",
      "query two",
      "query three",
    ]);
  });
});
