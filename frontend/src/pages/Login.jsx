import React from "react";
import { useContext, useEffect, useState } from "react";
import { AiFillEye, AiFillEyeInvisible } from "react-icons/ai";
import { Link } from "react-router-dom";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import API from "../api/index.js";
import socket from "../services/socket.js";

const Login = () => {
  const { navigate, setToken, token } = useContext(GlobalContext);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await API.auth.login(formData);
      setToken(response.token);
      navigate("/");
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-full bg-white overflow-hidden">
      {/* Left Section - Chat Background with Illustration */}
      <div className="hidden md:flex md:w-1/2 relative flex-col items-center justify-center p-12 overflow-hidden bg-gradient-to-br from-emerald-50 via-blue-50 to-cyan-50">
        {/* Decorative Background Elements */}
        <div className="absolute top-10 left-10 w-72 h-72 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20"></div>
        <div className="absolute bottom-10 right-10 w-72 h-72 bg-cyan-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20"></div>
        <div className="absolute top-40 right-20 w-72 h-72 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20"></div>
        
        {/* Content */}
        <div className="relative z-10 text-center space-y-8">
          <div className="space-y-6">
            {/* Logo */}
            <div className="flex justify-center">
              <div className="w-24 h-24 bg-gradient-to-br from-emerald-400 to-cyan-400 rounded-3xl flex items-center justify-center shadow-2xl transform hover:scale-110 transition-transform duration-300">
                <span className="text-6xl">💬</span>
              </div>
            </div>
            
            {/* Main Text */}
            <div>
              <h1 className="text-5xl font-bold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent mb-3">
                ChatApp
              </h1>
              <p className="text-lg text-gray-600 font-medium">Connect, Chat & Share with Friends</p>
            </div>
          </div>
          
          {/* Features */}
          <div className="space-y-5 text-left max-w-sm">
            <div className="flex items-start gap-4 bg-white bg-opacity-60 backdrop-blur-md p-4 rounded-xl hover:shadow-lg transition-all duration-300">
              <span className="text-3xl flex-shrink-0">⚡</span>
              <div>
                <p className="font-semibold text-gray-800">Instant Messaging</p>
                <p className="text-gray-600 text-sm">Real-time chat with friends</p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 bg-white bg-opacity-60 backdrop-blur-md p-4 rounded-xl hover:shadow-lg transition-all duration-300">
              <span className="text-3xl flex-shrink-0">🔐</span>
              <div>
                <p className="font-semibold text-gray-800">Secure & Private</p>
                <p className="text-gray-600 text-sm">Your privacy is our priority</p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 bg-white bg-opacity-60 backdrop-blur-md p-4 rounded-xl hover:shadow-lg transition-all duration-300">
              <span className="text-3xl flex-shrink-0">👥</span>
              <div>
                <p className="font-semibold text-gray-800">Friend Network</p>
                <p className="text-gray-600 text-sm">Manage connections easily</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Section - Login Form */}
      <div className="w-full md:w-1/2 flex items-center justify-center p-6 md:p-12 bg-gradient-to-br from-white via-gray-50 to-gray-100">
        <div className="w-full max-w-md">
          {/* Header */}
          <div className="text-center mb-10">
            <h2 className="text-4xl font-bold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent mb-3">
              Welcome Back
            </h2>
            <p className="text-gray-600 text-lg">Sign in to continue chatting</p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email Field */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700 block">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="you@example.com"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all duration-200 bg-white hover:border-gray-300 shadow-sm"
              />
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700 block">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all duration-200 bg-white hover:border-gray-300 pr-12 shadow-sm"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex items-center px-4 text-gray-500 hover:text-emerald-600 transition-colors duration-200"
                  onClick={() => setShowPassword((prev) => !prev)}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <AiFillEyeInvisible className="w-5 h-5" />
                  ) : (
                    <AiFillEye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-semibold py-3 rounded-xl hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 mt-2"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Signing in...
                </div>
              ) : (
                "Sign In"
              )}
            </button>

            {/* Divider */}
            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-gradient-to-br from-white via-gray-50 to-gray-100 text-gray-600">Or</span>
              </div>
            </div>

            {/* Links */}
            <div className="space-y-3">
              <Link
                to="/forgot-password"
                className="block w-full text-center px-4 py-3 border border-gray-200 rounded-xl text-gray-700 font-medium hover:bg-gray-100 hover:border-gray-300 transition-all duration-200"
              >
                Forgot Password?
              </Link>
              <button
                type="button"
                onClick={() => navigate("/signup")}
                className="block w-full text-center px-4 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-medium rounded-xl hover:shadow-lg transition-all duration-200 transform hover:scale-105"
              >
                Create New Account
              </button>
            </div>
          </form>

          {/* Footer */}
          <p className="text-center text-xs text-gray-500 mt-8">
            By signing in, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
