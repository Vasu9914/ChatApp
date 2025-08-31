import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteMessage } from "../api/messagesApi";

export const useDeleteMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (messageId) => {
      try {
        const result = await deleteMessage(messageId);
        return result;
      } catch (error) {
        console.error(
          "Delete message error:",
          error.response?.data || error.message
        );
        throw error;
      }
    },
    onSuccess: (data, messageId) => {
      queryClient.invalidateQueries(["messages"]);
    },
    onError: (error) => {
      console.error("Delete message mutation error:", error);
    },
  });
};
