import { useChat } from "../contexts/ChatContext.jsx";
import FileUpload from "./FileUpload.jsx";

export default function MessageInput() {
  const {
    newMessage,
    setNewMessage,
    sendMessage,
    sendImage,
    setSendImage,
    sendMessageMutation,
  } = useChat();

  return (
    <div className="bg-white px-4 py-3 border-t border-gray-200  flex-shrink-0">
      {/* File Upload with Preview */}
      <FileUpload
        onFileSelect={setSendImage}
        onFileRemove={() => setSendImage(null)}
        selectedFile={sendImage}
        accept="image/*"
        maxSizeMB={10}
        compressionOptions={{
          maxSizeMB: 1,
          maxWidthOrHeight: 1280,
          useWebWorker: true,
        }}
        className="mb-3"
        showPreview={true}
        previewSize="w-16 h-16"
      />

      <div className="flex items-center space-x-3">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
          disabled={sendMessageMutation.isLoading}
          placeholder="Type a message..."
          className="flex-1 px-4 py-2 bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white"
        />
        <button
          onClick={sendMessage}
          disabled={
            sendMessageMutation.isLoading ||
            (!newMessage.trim() && !sendImage)
          }
          className={`bg-green-500 text-white p-2 rounded-full hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors
            ${
              sendMessageMutation.isLoading
                ? "opacity-50 cursor-not-allowed"
                : ""
            }
            `}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
