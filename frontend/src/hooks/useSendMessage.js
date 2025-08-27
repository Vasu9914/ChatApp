// hooks/useSendMessage.js
import { useContext } from "react";
import { GlobalContext } from "../contexts/GlobalContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

export const useSendMessage = () => {
  const { backendUrl, token } = useContext(GlobalContext);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ receiverId, content, image }) => {
      if (!token) {
        throw new Error(
          "Authentication token is missing. Please log in again."
        );
      }

      // Use FormData if image is present, otherwise use JSON
      let requestData;
      let headers = {
        token: token,
      };

      if (image) {
        // Create FormData for file upload
        requestData = new FormData();
        requestData.append("receiverId", receiverId);
        if (content) {
          requestData.append("content", content);
        }
        requestData.append("image", image);
        headers["Content-Type"] = "multipart/form-data";
      } else {
        // Use JSON for text-only messages
        requestData = { receiverId, content };
        headers["Content-Type"] = "application/json";
      }

      const { data } = await axios.post(
        `${backendUrl}/api/messages/sendmessage`,
        requestData,
        {
          headers: headers,
        }
      );
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(["messages", variables.receiverId]);
    },
  });
};
