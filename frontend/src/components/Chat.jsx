import { ChatProvider } from "../contexts/ChatContext.jsx";
import useChatMessages from "../hooks/useChatMessages.js";
import MessageList from "./MessageList.jsx";
import MessageInput from "./MessageInput.jsx";

export default function Chat({ friendId, userId }) {
  const chat = useChatMessages(friendId, userId);

  return (
    <ChatProvider value={chat}>
      <div className="flex flex-col h-full bg-white">
        <MessageList />
        <MessageInput />
      </div>
    </ChatProvider>
  );
}
