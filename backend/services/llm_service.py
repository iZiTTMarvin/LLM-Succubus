"""LLM Service - Multi-model LLM client factory with streaming support."""

import json
import os
from openai import AsyncOpenAI
from anthropic import AsyncAnthropic


def _make_event(type_: str, text: str) -> str:
    """Build a JSON SSE data line."""
    return f"data: {json.dumps({'type': type_, 'text': text}, ensure_ascii=False)}\n\n"


class LLMService:
    """Factory for managing LLM client instances across multiple providers."""

    def __init__(self):
        self.clients = {}

    def get_client(self, provider: str, api_key: str, api_url: str | None = None):
        """
        Get or create an LLM client for the specified provider.

        Args:
            provider: LLM provider ("openai", "custom", or "anthropic")
            api_key: API key for authentication
            api_url: Optional custom API URL

        Returns:
            Async client instance for the provider
        """
        key = f"{provider}:{api_key}"
        if key not in self.clients:
            if provider == "openai" or provider == "custom":
                self.clients[key] = AsyncOpenAI(api_key=api_key, base_url=api_url or None)
            elif provider == "anthropic":
                self.clients[key] = AsyncAnthropic(api_key=api_key, base_url=api_url or None)
        return self.clients[key]

    async def stream_chat(
        self,
        provider: str,
        api_key: str,
        api_url: str | None,
        model_id: str,
        messages: list[dict],
    ):
        """
        Stream chat completions from the specified LLM provider.

        Yields JSON-structured SSE events:
          data: {"type": "thinking", "text": "..."}  — reasoning content
          data: {"type": "text",    "text": "..."}  — normal content
          data: [DONE]

        For Anthropic, plain text is yielded as type=text (no reasoning support yet).
        """
        client = self.get_client(provider, api_key, api_url)

        if provider == "anthropic":
            async with client.messages.stream(
                model=model_id,
                max_tokens=4096,
                messages=messages,
            ) as stream:
                async for text in stream.text_stream:
                    yield _make_event("text", text)
        else:
            # OpenAI-compatible: extract both reasoning_content and content
            stream = await client.chat.completions.create(
                model=model_id,
                messages=messages,
                stream=True,
            )
            async for chunk in stream:
                if not chunk.choices:
                    continue
                delta = chunk.choices[0].delta

                # Reasoning content (DeepSeek R1, Grok, etc.)
                reasoning = getattr(delta, "reasoning_content", None)
                if reasoning:
                    yield _make_event("thinking", reasoning)

                # Normal content
                if delta.content:
                    yield _make_event("text", delta.content)

        yield "data: [DONE]\n\n"
