// hooks/useForgotPassword.js
import { useState } from "react";
import {
  forgotPassword as forgotPasswordAPI,
  verifyOTP as verifyOTPAPI,
  resetPassword as resetPasswordAPI,
} from "../api/authApi";
import { toast } from "react-toastify";
import { SUCCESS_MESSAGES, ERROR_MESSAGES } from "../utils/constants";

export const useForgotPassword = () => {
  const [isLoading, setIsLoading] = useState(false);

  const sendOTP = async (email) => {
    setIsLoading(true);

    try {
      const response = await forgotPasswordAPI(email);

      if (response.data.success) {
        toast.success(SUCCESS_MESSAGES.OTP_SENT);
        return { success: true };
      } else {
        const errorMessage =
          response.data.message || ERROR_MESSAGES.NETWORK_ERROR;
        toast.error(errorMessage);
        return { success: false, error: errorMessage };
      }
    } catch (error) {
      console.error("Error sending OTP:", error);
      const errorMessage =
        error.response?.data?.message || ERROR_MESSAGES.NETWORK_ERROR;
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOTP = async (email, otp) => {
    setIsLoading(true);

    try {
      const response = await verifyOTPAPI(email, otp);

      if (response.data.success) {
        toast.success(SUCCESS_MESSAGES.OTP_VERIFIED);
        return { success: true };
      } else {
        const errorMessage =
          response.data.message || ERROR_MESSAGES.INVALID_OTP;
        toast.error(errorMessage);
        return { success: false, error: errorMessage };
      }
    } catch (error) {
      console.error("Error verifying OTP:", error);
      const errorMessage =
        error.response?.data?.message || ERROR_MESSAGES.INVALID_OTP;
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  const resetPassword = async (email, newPassword) => {
    setIsLoading(true);

    try {
      const response = await resetPasswordAPI(email, newPassword);

      if (response.data.success) {
        toast.success(SUCCESS_MESSAGES.PASSWORD_RESET);
        return { success: true };
      } else {
        const errorMessage =
          response.data.message || ERROR_MESSAGES.NETWORK_ERROR;
        toast.error(errorMessage);
        return { success: false, error: errorMessage };
      }
    } catch (error) {
      console.error("Error resetting password:", error);
      const errorMessage =
        error.response?.data?.message || ERROR_MESSAGES.NETWORK_ERROR;
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  return {
    sendOTP,
    verifyOTP,
    resetPassword,
    isLoading,
  };
};
