import { useMutation, useQueryClient } from "@tanstack/react-query";
import { markAsRead } from "../api/messagesApi";

export const useMarkAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (friendId) => {
      const result = await markAsRead(friendId);
      return result;
    },
    onSuccess: (_, friendId) => {
      // Invalidate both messages & friends list (so unread counts update)
      queryClient.invalidateQueries(["messages", friendId]);
      queryClient.invalidateQueries(["friends"]);
    },
  });
};
