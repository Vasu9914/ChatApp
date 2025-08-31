// hooks/useAddFriend.js
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addFriend } from "../api/friendApi";

export const useAddFriend = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email }) => {
      try {
        const result = await addFriend(email);
        console.log("Add friend response:", result);
        return result;
      } catch (error) {
        console.error(
          "Add friend API error:",
          error.response?.data || error.message
        );
        // Re-throw the error to be handled by onError
        throw error;
      }
    },
    onSuccess: () => {
      // Invalidate and refetch friends list
      queryClient.invalidateQueries(["friends"]);
      queryClient.invalidateQueries(["userData"]);
    },
    onError: (error) => {
      console.error("Error adding friend:", error);
      // Log the full error for debugging
      if (error.response) {
        console.error("Error response:", error.response.data);
      }
    },
  });
};
