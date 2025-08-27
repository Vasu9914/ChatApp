import React, { useContext, useState } from "react";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import { toast } from "react-toastify";
import axios from "axios";
import { Link } from "react-router-dom";

const VerifyOTP = () => {
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { backendUrl, token, setToken, navigate } = useContext(GlobalContext);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!otp) {
      toast.error("Please enter the OTP");
      return;
    }
    handleOTPVerification(otp);
  };

  const handleResendOTP = async () => {
    const email = localStorage.getItem("email");
    if (!email) {
      toast.error("Email not found. Please start over.");
      navigate("/forgot-password");
      return;
    }
    setIsLoading(true);
    try {
      const response = await axios.post(`${backendUrl}/api/otp/send-otp`, {
        email,
      });
      if (response.data.success) {
        toast.success("OTP resent successfully!");
      } else {
        toast.error(response.data.message || "Failed to resend OTP");
      }
    } catch (error) {
      console.error("Failed to resend OTP:", error);
      toast.error("An error occurred while resending OTP. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPVerification = async (otp) => {
    try {
      setIsLoading(true);
      const response = await axios.post(
        `${backendUrl}/api/otp/verify-otp`,
        {
          otp,
          email: localStorage.getItem("email"),
        },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success("OTP verified successfully");
        navigate("/reset-password");
      } else {
        toast.error(response.data.message || "OTP verification failed");
      }
    } catch (error) {
      console.error("OTP verification error:", error);
      toast.error("An error occurred during OTP verification");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">
              Verify OTP
            </h2>
            <p className="text-gray-600">
              Enter the OTP sent to your email address
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 block">
                OTP Code
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
                placeholder="Enter 6-digit OTP"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:border-transparent focus:ring-blue-500 transition-all duration-200 bg-gray-50 focus:bg-white"
                disabled={isLoading}
              />
            </div>

            {/* Verify Button */}
            <button
              type="submit"
              disabled={isLoading || !otp.trim()}
              className="w-full bg-blue-600 text-white font-semibold py-3 rounded-xl hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Verifying...
                </div>
              ) : (
                "Verify OTP"
              )}
            </button>
          </form>

          {/* Resend OTP and Back buttons */}
          <div className="mt-6 text-center space-y-3">
            <button
              type="button"
              onClick={handleResendOTP}
              className="text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200"
              disabled={isLoading}
            >
              Resend OTP
            </button>
            <div>
              <Link
                to="/forgot-password"
                className="text-gray-600 hover:text-gray-700 font-medium transition-colors duration-200"
              >
                ← Back to Forgot Password
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyOTP;
