import json
import asyncio
import base64
import unittest
from contextlib import asynccontextmanager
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
        self._inserted_message_ids = set()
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
            msg_id = params[0]
            if msg_id in self._inserted_message_ids:
                import sqlite3
                raise sqlite3.IntegrityError(f"UNIQUE constraint failed: messages.id ({msg_id})")
            self._inserted_message_ids.add(msg_id)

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

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass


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


class CancelledLLMService:
    async def stream_chat(self, *args, **kwargs):
        yield 'data: {"type":"text","text":"部分回答"}\n\n'
        raise asyncio.CancelledError()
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

    def test_build_user_multimodal_content_includes_file_attachment_for_file_only_message(self):
        payload = base64.b64encode("# hello\n".encode("utf-8")).decode("utf-8")
        result = chat_router._build_user_multimodal_content_from_attachments(
            "",
            [{"type": "file", "name": "notes.md", "data_b64": payload}],
        )

        self.assertIsInstance(result, str)
        self.assertIn("读取附件", result)
        self.assertIn("<attachment name=notes.md>", result)
        self.assertIn("# hello", result)
        self.assertIn("</attachment>", result)

    def test_build_user_multimodal_content_includes_file_attachment_when_mixed_with_image(self):
        payload = base64.b64encode("print('hi')\n".encode("utf-8")).decode("utf-8")
        result = chat_router._build_user_multimodal_content_from_attachments(
            "请分析附件内容",
            [
                {"type": "image", "name": "image.png", "data_b64": VALID_PNG_BASE64},
                {"type": "file", "name": "script.py", "data_b64": payload},
            ],
        )

        self.assertIsInstance(result, list)
        self.assertEqual(result[0], {"type": "text", "text": "请分析附件内容"})
        self.assertTrue(any(block.get("type") == "image_url" for block in result))
        self.assertTrue(
            any(
                block.get("type") == "text"
                and isinstance(block.get("text"), str)
                and "<attachment name=script.py>" in block.get("text")
                for block in result
            ),
            "混合附件时应将文件内容以文本块形式发送给模型",
        )

    def test_build_conversation_title_uses_fixed_title_for_image_only_message(self):
        result = chat_router._build_conversation_title(
            "   ",
            [{"type": "image", "name": "image.png", "data_b64": VALID_PNG_BASE64}],
        )

        self.assertEqual(result, "图片消息")

    def test_build_conversation_title_uses_fixed_title_for_file_only_message(self):
        payload = base64.b64encode('{"a": 1}'.encode("utf-8")).decode("utf-8")
        result = chat_router._build_conversation_title(
            "   ",
            [{"type": "file", "name": "data.json", "data_b64": payload}],
        )

        self.assertEqual(result, "文件消息")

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

        id_counter = iter(["conv-id", "user-msg-id", "assistant-msg-id"])

        @asynccontextmanager
        async def fake_get_db():
            yield fake_db

        with patch.object(chat_router, "llm_service", fake_llm), patch.object(
            chat_router, "get_system_prompt", AsyncMock(return_value=None)
        ), patch.object(chat_router, "nanoid", lambda: next(id_counter)), patch.object(
            chat_router, "get_db", fake_get_db
        ):
            response = await chat_router.chat(
                request,
                current_user={"id": "user-1"},
                db=fake_db,
            )
            chunks = []
            async for chunk in response.body_iterator:
                chunks.append(chunk)

        self.assertEqual(fake_db.conversations[0]["title"], "图片消息")
        user_msg = next(m for m in fake_db.messages if m["role"] == "user")
        self.assertEqual(user_msg["content"], "")
        self.assertEqual(
            json.loads(user_msg["attachments"]),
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

        id_counter = iter(["conv-id", "user-msg-id", "assistant-msg-id"])

        @asynccontextmanager
        async def fake_get_db():
            yield fake_db

        with patch.object(chat_router, "llm_service", FailingLLMService()), patch.object(
            chat_router, "get_system_prompt", AsyncMock(return_value=None)
        ), patch.object(chat_router, "nanoid", lambda: next(id_counter)), patch.object(
            chat_router, "get_db", fake_get_db
        ):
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

    async def test_chat_persists_partial_assistant_message_when_stream_cancelled(self):
        """
        复现问题：用户刷新/切换会话会中断 SSE 连接，后端生成协程可能被 CancelledError 取消。
        期望：即便被取消，也要尽可能将已生成的 assistant 内容落库，避免刷新后消息消失。
        """
        fake_db = FakeDB()
        request = chat_router.ChatRequest(
            message="你好",
            model_id="model-1",
            conversation_id=None,
            attachments=None,
        )

        id_counter = iter(["conv-id", "user-msg-id", "assistant-msg-id"])

        @asynccontextmanager
        async def fake_get_db():
            yield fake_db

        with patch.object(chat_router, "llm_service", CancelledLLMService()), patch.object(
            chat_router, "get_system_prompt", AsyncMock(return_value=None)
        ), patch.object(chat_router, "nanoid", lambda: next(id_counter)), patch.object(
            chat_router, "get_db", fake_get_db
        ):
            response = await chat_router.chat(
                request,
                current_user={"id": "user-1"},
                db=fake_db,
            )
            try:
                async for _ in response.body_iterator:
                    pass
            except asyncio.CancelledError:
                pass

        self.assertTrue(
            any(message["role"] == "assistant" and "部分回答" in message["content"] for message in fake_db.messages),
            "即使流被取消也应落库已生成的 assistant 内容，避免刷新后丢失",
        )

    def test_validate_attachments_allows_supported_text_files_without_vision_model(self):
        """
        文件附件（json/md/py）应不依赖视觉能力；只有图片附件才要求视觉模型。
        """
        model = {
            "provider": "openai",
            "model_id": "gpt-3.5-turbo",
            "name": "Text Model",
            "supports_vision": 0,
        }
        payload = base64.b64encode('{"a": 1}'.encode("utf-8")).decode("utf-8")
        attachments = [{"type": "file", "name": "data.json", "data_b64": payload}]

        chat_router._validate_attachments(model, attachments)


if __name__ == "__main__":
    unittest.main()
