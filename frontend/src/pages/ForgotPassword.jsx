import React, { useContext, useState } from "react";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import { toast } from "react-toastify";
import axios from "axios";
import { Link } from "react-router-dom";

const ForgotPassword = () => {
  const { backendUrl, navigate } = useContext(GlobalContext);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isValidEmail, setIsValidEmail] = useState(true);
  const [formError, setFormError] = useState("");

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    setIsValidEmail(true);
    setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    console.log("enter email " , email);
    if (!email.trim()) {
      setIsValidEmail(false);
      setFormError("Please enter your email address");
      toast.error("Please enter your email address");
      return;
    }
    // Simple email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setIsValidEmail(false);
      setFormError("Please enter a valid email address");
      toast.error("Please enter a valid email address");
      return;
    }
    setFormError("");
    setIsLoading(true);
    try {
      sessionStorage.removeItem("passwordResetToken");
      sessionStorage.removeItem("passwordResetEmail");

      const responce = await axios.post(`${backendUrl}/api/otp/forgot-password`, {
        email,
      });

      console.log("responce from send otp ", responce);
      if (responce.data.success) {
        toast.success("OTP sent successfully!");
        sessionStorage.setItem("passwordResetEmail", email);
        setTimeout(() => {
          navigate("/verify-otp");
        }, 2000);
      } 
    } catch (error) {
      console.error("Error sending OTP:", error);
      setFormError(
        error?.response?.data?.message ||
          "Failed to send OTP. Please try again."
      );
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
              Forgot Password?
            </h2>
            <p className="text-gray-600">
              Enter your email address and we'll send you an OTP to reset your
              password
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 block">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={handleEmailChange}
                required
                placeholder="Enter your email address"
                className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 bg-gray-50 focus:bg-white ${
                  !isValidEmail
                    ? "border-red-300 focus:ring-red-500"
                    : "border-gray-300 focus:ring-blue-500"
                }`}
                disabled={isLoading}
              />
              {(!isValidEmail || formError) && (
                <p className="text-sm text-red-600 mt-1">
                  {formError || "Please enter a valid email address"}
                </p>
              )}
            </div>

            {/* Send OTP Button */}
            <button
              type="submit"
              disabled={isLoading || !email.trim()}
              className="w-full bg-blue-600 text-white font-semibold py-3 rounded-xl hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Sending OTP...
                </div>
              ) : (
                "Send OTP"
              )}
            </button>
          </form>

          {/* Back to Login */}
          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200"
            >
              ← Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
