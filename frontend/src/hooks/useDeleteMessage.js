import { useContext } from "react";
import { GlobalContext } from "../contexts/GlobalContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

export const useDeleteMessage = () => {
  const { backendUrl, token } = useContext(GlobalContext);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (messageId) => {

      try {
        const { data } = await axios.delete(
          `${backendUrl}/api/messages/deletemessage`,
          {
            headers: { token },
            data: { messageId },
          }
        );
        return data;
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
