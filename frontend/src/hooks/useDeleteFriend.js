import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { deleteFriend } from "../api/friendApi";

const useDeleteFriendMutation = () => {
  return useMutation({
    mutationFn: async (friendId) => {
      const result = await deleteFriend(friendId);

      if (!result?.success) {
        throw new Error(result?.message || "Failed to delete friend");
      }

      return result;
    },
    onSuccess: (data) => {
      toast.success(data.message);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });
};

export { useDeleteFriendMutation };
