"""LLM Service - Multi-model LLM client factory with streaming support."""

import os
from openai import AsyncOpenAI
from anthropic import AsyncAnthropic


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

    async def stream_chat(self, provider: str, api_key: str, api_url: str | None, model_id: str, messages: list[dict]):
        """
        Stream chat completions from the specified LLM provider.
        
        Args:
            provider: LLM provider ("openai", "custom", or "anthropic")
            api_key: API key for authentication
            api_url: Optional custom API URL
            model_id: Model identifier to use
            messages: List of message dicts with "role" and "content"
            
        Yields:
            SSE-formatted data chunks
        """
        client = self.get_client(provider, api_key, api_url)
        
        if provider == "anthropic":
            async with client.messages.stream(
                model=model_id,
                max_tokens=4096,
                messages=messages
            ) as stream:
                async for text in stream.text_stream:
                    yield f"data: {text}\n\n"
        else:
            # 使用 .create(stream=True) 标准流式调用，而非 .stream() 辅助方法
            stream = await client.chat.completions.create(
                model=model_id,
                messages=messages,
                stream=True
            )
            async for chunk in stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    yield f"data: {chunk.choices[0].delta.content}\n\n"
        
        yield "data: [DONE]\n\n"
