## MODIFIED Requirements

### Requirement: SSE event format
The chat SSE stream SHALL use JSON-structured events instead of plain text. Each event SHALL have the format `data: {"type":"thinking"|"text","text":"<content>"}\n\n`. The `[DONE]` and `[ERROR]` sentinel values SHALL remain as plain text for backward compatibility.

#### Scenario: Normal streaming response
- **WHEN** the LLM generates a response without reasoning
- **THEN** all SSE events SHALL be `data: {"type":"text","text":"..."}\n\n`

#### Scenario: Reasoning model streaming response
- **WHEN** the LLM generates reasoning followed by a response
- **THEN** SSE events SHALL alternate between `type: "thinking"` and `type: "text"` based on the source field

#### Scenario: Stream completion
- **WHEN** the LLM stream ends
- **THEN** the final event SHALL be `data: [DONE]\n\n` (unchanged)
