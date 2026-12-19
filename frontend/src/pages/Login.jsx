import { useContext, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { AiFillEye, AiFillEyeInvisible } from "react-icons/ai";
import { Link, Navigate } from "react-router-dom";
import API from "../api/index.js";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import socket from "../services/socket.js";
const Login = () => {
  const { navigate, setToken, token } = useContext(GlobalContext);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  if (token) {
    return <Navigate to="/" replace />;
  }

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
      localStorage.setItem("token", response.token);
      socket.connect(); // Connect the socket after successful login
      navigate("/");
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async ({ credential }) => {
    if (!credential) return;

    setGoogleLoading(true);
    try {
      const response = await API.auth.googleLogin(credential);
      setToken(response.token);
      localStorage.setItem("token", response.token);
      socket.connect();
      navigate("/");
    } catch (error) {
      console.error("Google login failed:", error);
    } finally {
      setGoogleLoading(false);
    }
  };
  const textcolor ="text-blue-500" ;
  const bgcolor = "bg-gray-500";
  const buttoncolor = "bg-blue-600 hover:bg-blue-800 focus:ring-blue-900";
  return (
    <div className="flex items-center justify-center min-h-screen w-full bg-white">
      <div className="w-full max-w-md p-6 md:p-8 border border-gray-300 border-opacity-50 rounded-lg shadow-lg">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className={`text-5xl font-bold ${textcolor} mb-2`}>
            chatApp
          </h1>
          <p className="text-gray-600 text-base">Sign in to your account</p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-transparent transition-all duration-200 bg-white"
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
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-transparent transition-all duration-200 bg-white pr-12"
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 flex items-center px-4 text-gray-500 hover:text-gray-700 transition-colors duration-200"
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
            className={`w-full ${buttoncolor} text-white font-semibold py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-6`}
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

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-gray-300" />
            <span className="text-sm text-gray-500">OR</span>
            <div className="h-px flex-1 bg-gray-300" />
          </div>

          <div className="flex justify-center">
            {googleLoading ? (
              <span className="text-sm text-gray-500">Signing in with Google...</span>
            ) : (
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => console.error("Google login failed")}
              />
            )}
          </div>

          {/* Links */}
          <div className="space-y-3 mt-6">
            <Link
              to="/forgot-password"
              className={`block w-full text-center px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium transition-all duration-200`}
            >
              Forgot Password?
            </Link>
            <button
              type="button"
              onClick={() => navigate("/signup")}
              className={`block w-full text-center px-4 py-2 ${buttoncolor} text-white font-medium rounded-lg transition-all duration-200`}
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
  );
};

export default Login;
