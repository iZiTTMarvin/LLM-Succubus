import unittest

from backend.routers import conversations as conversations_router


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
        self.messages = [
            (
                "msg-1",
                "conv-1",
                "user",
                "",
                '[{"type":"image","name":"history.png","data_b64":"abc123"}]',
                "model-1",
                "2026-03-24T00:00:00",
            ),
        ]

    async def execute(self, query, params=()):
        normalized = " ".join(query.split())

        if normalized.startswith("SELECT id FROM conversations"):
            return FakeCursor(("conv-1",))

        if normalized.startswith("SELECT id, conversation_id, role, content, attachments, model_id, created_at FROM messages"):
            return FakeCursor(self.messages)

        raise AssertionError(f"Unhandled query: {normalized}")


class ConversationMessagesTests(unittest.IsolatedAsyncioTestCase):
    async def test_get_messages_returns_persisted_image_attachments(self):
        result = await conversations_router.get_messages(
            "conv-1",
            current_user={"id": "user-1"},
            db=FakeDB(),
        )

        self.assertEqual(
            result,
            [
                {
                    "id": "msg-1",
                    "conversation_id": "conv-1",
                    "role": "user",
                    "content": "",
                    "attachments": [
                        {
                            "type": "image",
                            "name": "history.png",
                            "data_b64": "abc123",
                        }
                    ],
                    "model_id": "model-1",
                    "created_at": "2026-03-24T00:00:00",
                }
            ],
        )


if __name__ == "__main__":
    unittest.main()
