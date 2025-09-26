import { useState } from "react";
import { editMessage } from "../api/messagesApi";

const useEditMessage = (messageId, initialText) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const mutate = async (newContent, { onSuccess, onError } = {}) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await editMessage(messageId, newContent);
      setIsLoading(false);
      if (onSuccess) onSuccess(result);
      return result;
    } catch (err) {
      setError(err);
      setIsLoading(false);
      if (onError) onError(err);
      throw err;
    }
  };

  return {
    mutate,
    isLoading,
    error,
    initialText,
  };
};
export { useEditMessage };
