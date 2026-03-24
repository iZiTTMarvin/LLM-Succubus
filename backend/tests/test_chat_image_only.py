import json
import unittest
from unittest.mock import AsyncMock, patch

from backend.routers import chat as chat_router


VALID_PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8n0AAAAASUVORK5CYII="


class FakeCursor:
    def __init__(self, rows):
        self._rows = rows

    async def fetchone(self):
        if isinstance(self._rows, list):
            return self._rows[0] if self._rows else None
        return self._rows

    async def fetchall(self):
        if isinstance(self._rows, list):
            return self._rows
        return []


class FakeDB:
    def __init__(self):
        self.conversations = []
        self.messages = []
        self.updated_titles = []
        self.commit_count = 0
        self.model = {
            "id": "model-1",
            "name": "Vision Model",
            "provider": "openai",
            "api_key": "test-key",
            "api_url": "https://example.com",
            "model_id": "gpt-4o",
            "supports_vision": 1,
            "enabled": 1,
        }

    async def execute(self, query, params=()):
        normalized = " ".join(query.split())

        if "SELECT * FROM models" in normalized:
            return FakeCursor(self.model)

        if normalized.startswith("INSERT INTO conversations"):
            self.conversations.append(
                {
                    "id": params[0],
                    "user_id": params[1],
                    "title": params[2],
                    "model_id": params[3],
                }
            )
            return FakeCursor(None)

        if normalized.startswith("INSERT INTO messages"):
            if len(params) == 6:
                self.messages.append(
                    {
                        "id": params[0],
                        "conversation_id": params[1],
                        "role": params[2],
                        "content": params[3],
                        "attachments": params[4],
                        "model_id": params[5],
                    }
                )
            else:
                self.messages.append(
                    {
                        "id": params[0],
                        "conversation_id": params[1],
                        "role": params[2],
                        "content": params[3],
                        "attachments": None,
                        "model_id": params[4],
                    }
                )
            return FakeCursor(None)

        if normalized.startswith("UPDATE conversations SET title = ?"):
            self.updated_titles.append(params[0])
            return FakeCursor(None)

        if normalized.startswith("UPDATE conversations SET updated_at"):
            return FakeCursor(None)

        if normalized.startswith("SELECT role, content, attachments FROM messages"):
            return FakeCursor([
                (
                    message["role"],
                    message["content"],
                    message["attachments"],
                )
                for message in self.messages
            ])

        if normalized.startswith("SELECT title FROM conversations"):
            latest_title = self.conversations[-1]["title"] if self.conversations else "新对话"
            return FakeCursor((latest_title,))

        raise AssertionError(f"Unhandled query: {normalized}")

    async def commit(self):
        self.commit_count += 1


class FakeLLMService:
    def __init__(self):
        self.captured_messages = None

    async def stream_chat(self, *args, **kwargs):
        if len(args) >= 5:
            self.captured_messages = args[4]
        yield 'data: {"type":"text","text":"收到图片"}\n\n'


class FailingLLMService:
    async def stream_chat(self, *args, **kwargs):
        raise RuntimeError("upstream unavailable")
        yield


class ChatImageOnlyTests(unittest.IsolatedAsyncioTestCase):
    def test_build_user_multimodal_content_injects_hidden_prompt_for_image_only_message(self):
        result = chat_router._build_user_multimodal_content_from_attachments(
            "",
            [{"type": "image", "name": "image.png", "data_b64": VALID_PNG_BASE64}],
        )

        self.assertEqual(
            result,
            [
                {"type": "text", "text": "识别图片"},
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:image/png;base64,{VALID_PNG_BASE64}"},
                },
            ],
        )

    def test_build_conversation_title_uses_fixed_title_for_image_only_message(self):
        result = chat_router._build_conversation_title(
            "   ",
            [{"type": "image", "name": "image.png", "data_b64": VALID_PNG_BASE64}],
        )

        self.assertEqual(result, "图片消息")

    def test_model_supports_image_input_still_blocks_anthropic_even_when_supports_vision_enabled(self):
        result = chat_router._model_supports_image_input(
            {
                "provider": "anthropic",
                "model_id": "claude-sonnet-4-5",
                "name": "Claude Sonnet 4.5",
                "supports_vision": 1,
            }
        )

        self.assertFalse(result)

    async def test_chat_creates_fixed_title_for_first_image_only_message(self):
        fake_db = FakeDB()
        fake_llm = FakeLLMService()
        request = chat_router.ChatRequest(
            message="",
            model_id="model-1",
            conversation_id=None,
            attachments=[{"type": "image", "name": "photo.png", "data_b64": VALID_PNG_BASE64}],
        )

        with patch.object(chat_router, "llm_service", fake_llm), patch.object(
            chat_router, "get_system_prompt", AsyncMock(return_value=None)
        ), patch.object(chat_router, "nanoid", lambda: "generated-id"):
            response = await chat_router.chat(
                request,
                current_user={"id": "user-1"},
                db=fake_db,
            )
            chunks = []
            async for chunk in response.body_iterator:
                chunks.append(chunk)

        self.assertEqual(fake_db.conversations[0]["title"], "图片消息")
        self.assertEqual(fake_db.messages[0]["content"], "")
        self.assertEqual(
            json.loads(fake_db.messages[0]["attachments"]),
            [{"type": "image", "name": "photo.png", "data_b64": VALID_PNG_BASE64}],
        )
        self.assertEqual(chunks, ['data: {"type":"text","text":"收到图片"}\n\n'])
        self.assertEqual(
            fake_llm.captured_messages,
            [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "识别图片"},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{VALID_PNG_BASE64}"},
                        },
                    ],
                }
            ],
        )

    async def test_chat_stream_failure_surfaces_model_name_in_sse_error(self):
        fake_db = FakeDB()
        request = chat_router.ChatRequest(
            message="只回复收到",
            model_id="model-1",
            conversation_id=None,
            attachments=None,
        )

        with patch.object(chat_router, "llm_service", FailingLLMService()), patch.object(
            chat_router, "get_system_prompt", AsyncMock(return_value=None)
        ), patch.object(chat_router, "nanoid", lambda: "generated-id"):
            response = await chat_router.chat(
                request,
                current_user={"id": "user-1"},
                db=fake_db,
            )
            chunks = []
            async for chunk in response.body_iterator:
                chunks.append(chunk)

        self.assertEqual(
            chunks,
            ["data: [ERROR] 模型 Vision Model 当前不可用，请稍后重试或切换其他模型\n\n"],
        )


if __name__ == "__main__":
    unittest.main()
