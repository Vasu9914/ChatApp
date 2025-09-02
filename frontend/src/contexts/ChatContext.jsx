import { createContext, useContext } from "react";

const ChatContext = createContext(null);

export function ChatProvider({ children, value }) {
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used inside a ChatProvider");
  }
  return ctx;
}
