import { useMutation, useQueryClient } from "@tanstack/react-query";
import { editMessage } from "../api/messagesApi";

const useEditMessage = (messageId, initialText) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (newContent) => {
      const result = await editMessage(messageId, newContent);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["messages"]);
    },
  });

  return {
    ...mutation,
    initialText,
  };
};
export { useEditMessage };
