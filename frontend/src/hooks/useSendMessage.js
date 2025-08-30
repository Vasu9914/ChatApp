// hooks/useSendMessage.js
import { useContext } from "react";
import { GlobalContext } from "../contexts/GlobalContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { toast } from "react-toastify";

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

      let requestData;
      let headers = { token };

      if (image) {
        requestData = new FormData();
        requestData.append("receiverId", receiverId);
        if (content) {
          requestData.append("content", content);
        }
        requestData.append("image", image);
        headers["Content-Type"] = "multipart/form-data";
      } else {
        requestData = { receiverId, content };
        headers["Content-Type"] = "application/json";
      }

      try {
        const { data } = await axios.post(
          `${backendUrl}/api/messages/sendmessage`,
          requestData,
          { headers }
        );
        console.log("✅ Message sent successfully:", data);
        return data;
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
