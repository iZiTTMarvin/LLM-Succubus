## 1. Frontend message model and rendering

- [x] 1.1 Update `frontend/components/ChatRuntimeProvider.tsx` so `convertMessage` preserves user image attachments in the runtime message model
- [x] 1.2 Update `frontend/components/ChatRuntimeProvider.tsx` so `onNew` allows sending messages when text is empty but image attachments exist, and still blocks truly empty messages
- [x] 1.3 Update `frontend/components/thread.tsx` to render user messages as a conditional container: image-only, text-only, and image-plus-text with images above text
- [x] 1.4 Adjust `frontend/components/attachment.tsx` styles or structure as needed to support stable single-image and multi-image grid rendering in message view

## 2. Upload limit and user feedback

- [x] 2.1 Add a shared frontend rule that caps image attachments at 4 across picker, drag-and-drop, and paste flows
- [x] 2.2 Implement whole-batch rejection when a newly added selection would exceed 4 images while preserving the current composer attachment state
- [x] 2.3 Show a global error toast with a clear over-limit message and 5-second auto-dismiss behavior

## 3. Backend contract and history consistency

- [x] 3.1 Update backend chat handling to accept image-only user messages without requiring non-empty text content
- [x] 3.2 Ensure conversation message APIs return persisted image attachments needed to reconstruct user image messages after refresh and conversation switching
- [x] 3.3 Update conversation title generation so a new conversation whose first message is image-only gets a fixed title instead of remaining “新对话”

## 4. Verification and regression coverage

- [x] 4.1 Verify image-only, text-only, and image-plus-text messages all render correctly in the chat thread
- [x] 4.2 Verify multi-image grid rendering and click-to-preview behavior for up to 4 images
- [x] 4.3 Verify over-limit selection is rejected consistently for picker, drag-and-drop, and paste flows
- [x] 4.4 Verify image messages remain consistent after page refresh, conversation switching, and history reload
