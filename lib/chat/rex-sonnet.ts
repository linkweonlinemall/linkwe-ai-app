import type Anthropic from "@anthropic-ai/sdk"

export const REX_MODEL = "claude-sonnet-5-5"

export type RexProductAction = {
  tool: "publish_product" | "unpublish_product"
  productId: string
}

/** Keep the explicit product-ID path separate from normal tool-assisted chat. */
export function explicitRexProductAction(text: string): RexProductAction | null {
  const ids = [...new Set([...text.matchAll(/\bproduct\s+id\s+([a-z0-9_-]+)\b/gi)].map(match => match[1]))]
  if (ids.length !== 1) return null
  if (/\bunpublish\b|\btake\s+(?:it|this product)\s+offline\b/i.test(text)) {
    return { tool: "unpublish_product", productId: ids[0] }
  }
  if (/\bpublish\b|\bmake\s+(?:it|this product)\s+live\b/i.test(text)) {
    return { tool: "publish_product", productId: ids[0] }
  }
  return null
}

export function rexSonnetParams(
  system: Anthropic.TextBlockParam[],
  tools: Anthropic.Tool[],
  messages: Anthropic.MessageParam[],
  explicitAction: RexProductAction | null,
): Anthropic.MessageStreamParams {
  const selected = explicitAction ? tools.find(tool => tool.name === explicitAction.tool) : null
  const target = selected && explicitAction ? [{
    ...selected,
    strict: true,
    input_schema: { ...selected.input_schema, additionalProperties: false },
  }] : []
  return {
    model: REX_MODEL,
    max_tokens: 4096,
    output_config: { effort: "low" },
    // SDK 0.91 predates this documented Sonnet 5.5 value and serializes it unchanged.
    thinking: { type: "between_tools" } as unknown as Anthropic.MessageStreamParams["thinking"],
    system: explicitAction ? [...system, {
      type: "text",
      text: `For the explicit product-state action just requested, call ${explicitAction.tool} only, with product_id ${explicitAction.productId}. Do not claim an action took place before a tool result.`,
    }] : system,
    tools: explicitAction ? target : tools,
    tool_choice: explicitAction ? { type: "auto", disable_parallel_tool_use: true } : { type: "auto" },
    messages,
  }
}

/** Sonnet 5.5 no longer forces a tool at the API. Gate the mutation server-side. */
export function rexExplicitProductTool(
  final: Pick<Anthropic.Message, "content" | "stop_reason">,
  expected: RexProductAction,
): Anthropic.ToolUseBlock | undefined {
  const tools = final.content.filter(block => block.type === "tool_use")
  if (final.stop_reason !== "tool_use" || tools.length !== 1 || tools[0].name !== expected.tool) return
  const input = tools[0].input
  if (typeof input !== "object" || input === null || !("product_id" in input) || input.product_id !== expected.productId) return
  return tools[0]
}

export function rexProductResultText(content: string): string {
  try {
    const result: unknown = JSON.parse(content)
    if (typeof result === "object" && result !== null && "ok" in result) {
      if (result.ok === true && "message" in result && typeof result.message === "string") return result.message
      if (result.ok === false && "error" in result && typeof result.error === "string") return result.error
    }
  } catch {
    // No success can be claimed without a successful tool response.
  }
  return "Rex couldn't confirm a change. Check the listing's current status before trying again."
}
