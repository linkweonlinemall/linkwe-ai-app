const assert = require("node:assert/strict")
const test = require("node:test")
const fs = require("node:fs")
const ts = require("typescript")
const Anthropic = require("@anthropic-ai/sdk").default
require.extensions[".ts"] = (module, file) => module._compile(
  ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, file,
)
const {
  explicitRexProductAction,
  rexExplicitProductTool,
  rexProductResultText,
  rexSonnetParams,
  REX_MODEL,
} = require("../lib/chat/rex-sonnet.ts")

const publish = {
  name: "publish_product",
  input_schema: {
    type: "object",
    properties: { product_id: { type: "string" } },
    required: ["product_id"],
  },
}
const deleteTool = { ...publish, name: "delete_product" }
const messages = [{ role: "user", content: "Publish product ID demo-123" }]
const system = [{ type: "text", text: "Rex assistant" }]
const action = explicitRexProductAction(messages[0].content)
const selectedTool = { type: "tool_use", name: "publish_product", id: "toolu_001", input: { product_id: "demo-123" } }

test("Sonnet 5.5 wire settings preserve the cap and avoid unsupported forced tool choice", () => {
  const params = rexSonnetParams(system, [publish, deleteTool], messages, action)
  assert.equal(params.model, REX_MODEL)
  assert.equal(params.model, "claude-sonnet-5-5")
  assert.equal(params.max_tokens, 4096)
  assert.deepEqual(params.thinking, { type: "between_tools" })
  assert.deepEqual(params.output_config, { effort: "low" })
  assert.deepEqual(params.tool_choice, { type: "auto", disable_parallel_tool_use: true })
  assert.deepEqual(params.tools.map(tool => tool.name), ["publish_product"])
  assert.equal(params.tools[0].strict, true)
  assert.equal(params.tools[0].input_schema.additionalProperties, false)
  assert.deepEqual(rexSonnetParams(system, [publish, deleteTool], messages, null).tools, [publish, deleteTool])
})

test("explicit product commands cannot dispatch text, the wrong tool, another ID or multiple calls", () => {
  assert.deepEqual(action, { tool: "publish_product", productId: "demo-123" })
  assert.deepEqual(explicitRexProductAction("Unpublish product ID demo-123"), { tool: "unpublish_product", productId: "demo-123" })
  assert.equal(explicitRexProductAction("Publish my product"), null)
  for (const content of [
    [{ type: "text", text: "Published!" }],
    [{ ...selectedTool, name: "delete_product" }],
    [{ ...selectedTool, input: { product_id: "other" } }],
    [selectedTool, selectedTool],
  ]) assert.equal(rexExplicitProductTool({ content, stop_reason: "tool_use" }, action), undefined)
  assert.equal(rexExplicitProductTool({ content: [selectedTool], stop_reason: "max_tokens" }, action), undefined)
  assert.deepEqual(rexExplicitProductTool({ content: [selectedTool], stop_reason: "tool_use" }, action), selectedTool)
  assert.equal(rexProductResultText('{"ok":false,"error":"Product not found"}'), "Product not found")
  assert.equal(rexProductResultText('{"ok":true,"message":"Product published successfully"}'), "Product published successfully")
  assert.match(rexProductResultText("untrusted invalid result"), /couldn't confirm/)
})

const sse = events => new Response(events.map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""), {
  headers: { "content-type": "text/event-stream" },
})
const start = id => ({
  type: "message_start",
  message: { id, type: "message", role: "assistant", model: REX_MODEL, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } },
})
const stop = reason => [
  { type: "message_delta", delta: { stop_reason: reason, stop_sequence: null }, usage: { output_tokens: 35 } },
  { type: "message_stop" },
]

test("real Anthropic SDK serializes model settings and keeps signed thinking in the next tool round", async () => {
  const requests = []
  const mock = new Anthropic({
    apiKey: "test-not-a-real-key",
    maxRetries: 0,
    fetch: async (url, options) => {
      assert.match(String(url), /\/v1\/messages$/)
      requests.push(JSON.parse(options.body))
      return requests.length === 1 ? sse([
        start("msg_one"),
        { type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "", signature: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "Tool progress." } },
        { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "provider-signature" } },
        { type: "content_block_stop", index: 0 },
        { type: "content_block_start", index: 1, content_block: { ...selectedTool, input: {} } },
        { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '{"product_id":"demo-123"}' } },
        { type: "content_block_stop", index: 1 },
        ...stop("tool_use"),
      ]) : sse([
        start("msg_two"),
        { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "All set." } },
        { type: "content_block_stop", index: 0 },
        ...stop("end_turn"),
      ])
    },
  })
  const first = await mock.messages.stream(rexSonnetParams(system, [publish, deleteTool], messages, null)).finalMessage()
  assert.equal(first.stop_reason, "tool_use")
  assert.deepEqual(first.content[0], { type: "thinking", thinking: "Tool progress.", signature: "provider-signature" })
  assert.deepEqual(rexExplicitProductTool(first, action), selectedTool)
  const carried = [...messages, { role: "assistant", content: first.content }, {
    role: "user",
    content: [{ type: "tool_result", tool_use_id: selectedTool.id, content: '{"ok":true}' }],
  }]
  let streamed = ""
  const stream = mock.messages.stream(rexSonnetParams(system, [publish, deleteTool], carried, null))
  stream.on("text", (delta) => { streamed += delta })
  await stream.finalMessage()
  assert.equal(streamed, "All set.")
  assert.equal(requests.length, 2)
  assert.deepEqual(requests[0].thinking, { type: "between_tools" })
  assert.deepEqual(requests[0].tool_choice, { type: "auto" })
  assert.deepEqual(requests[1].messages[1].content, first.content)
})
