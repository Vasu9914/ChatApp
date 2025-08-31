// hooks/useSendMessage.js
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendMessage } from "../api/messagesApi";
import { toast } from "react-toastify";

export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ receiverId, content, image }) => {
      try {
        const result = await sendMessage({ receiverId, content, image });
        console.log("✅ Message sent successfully:", result);
        return result;
      } catch (error) {
        // Log full error response for debugging
        if (error.response) {
          toast.error(error.response.data.message || "Failed to send message");
        } else {
          console.error(" Network/Error:", error.message);
        }
        throw error; // rethrow so react-query handles it
      }
    },
    onSuccess: (_, variables) => {
      // queryClient.invalidateQueries(["messages", variables.receiverId]);
    },
    onError: (error, variables) => {
      console.error("onError called for:", variables);
      console.error("Error details:", error);
    },
  });
};
