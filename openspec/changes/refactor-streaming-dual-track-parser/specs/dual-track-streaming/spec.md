## ADDED Requirements

### Requirement: Backend SSE SHALL emit JSON events with type discrimination
The backend SSE stream SHALL emit events in JSON format: `data: {"type":"thinking"|"text","text":"<content>"}\n\n`. When the LLM chunk contains `reasoning_content`, the backend SHALL emit a `type: "thinking"` event. When the chunk contains `content`, the backend SHALL emit a `type: "text"` event.

#### Scenario: DeepSeek R1 model emits reasoning_content
- **WHEN** the LLM stream chunk has `choices[0].delta.reasoning_content = "Let me analyze..."`
- **THEN** the backend emits `data: {"type":"thinking","text":"Let me analyze..."}\n\n`

#### Scenario: LLM stream chunk has normal content
- **WHEN** the LLM stream chunk has `choices[0].delta.content = "The answer is 42"`
- **THEN** the backend emits `data: {"type":"text","text":"The answer is 42"}\n\n`

#### Scenario: LLM stream chunk has both fields
- **WHEN** the LLM stream chunk has both `reasoning_content` and `content` in the same chunk
- **THEN** the backend SHALL emit both events in order: thinking first, then text

### Requirement: Frontend SHALL parse JSON SSE and dispatch via dual callbacks
The frontend `streamChat` function SHALL accept `onChunk` and `onThinkingChunk` callbacks. JSON events with `type: "thinking"` SHALL be dispatched to `onThinkingChunk`. JSON events with `type: "text"` SHALL be dispatched to `onChunk`.

#### Scenario: Receiving a thinking event
- **WHEN** the frontend receives `data: {"type":"thinking","text":"analyzing..."}`
- **THEN** `onThinkingChunk("analyzing...")` is called

#### Scenario: Receiving a text event
- **WHEN** the frontend receives `data: {"type":"text","text":"hello"}`
- **THEN** `onChunk("hello")` is called

#### Scenario: Backward compatibility with plain text SSE
- **WHEN** the frontend receives `data: plain text without JSON`
- **THEN** the content SHALL be treated as `type: "text"` and dispatched to `onChunk`

### Requirement: Tag-level fallback parsing for models without reasoning_content
When no `type: "thinking"` events are received during a stream, and the accumulated `text` content contains `<think>` tags, the frontend SHALL activate tag-level parsing to extract thinking content from within `<think>...</think>` tags.

#### Scenario: Model outputs think tags in content field
- **WHEN** the stream contains only `type: "text"` events
- **AND** the text includes `<think>Let me think</think>The answer is 42`
- **THEN** `thinkingContent` SHALL be `"Let me think"` and `content` SHALL be `"The answer is 42"`

#### Scenario: Tag split across SSE chunks
- **WHEN** one chunk ends with `</thi` and the next starts with `nk>rest`
- **THEN** the parser SHALL buffer the partial tag and correctly detect the complete `</think>` tag without leaking tag fragments to the UI

### Requirement: Backend SHALL save full response including reasoning to database
The backend SHALL save the complete LLM response (both thinking and content) to the database. The `reasoning_content` SHALL be stored with `<think>` wrapper tags prepended to the content field for historical message compatibility.

#### Scenario: Saving response with reasoning_content
- **WHEN** the stream completes with reasoning "Let me think" and content "Answer is 42"
- **THEN** the database message content SHALL be `"<think>Let me think</think>Answer is 42"`
