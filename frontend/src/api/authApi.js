import axiosInstance from "./axiosInstance";
export const login = async (credentials) => {
  const response = await axiosInstance.post("/api/user/login", credentials);
  return response.data;
};

export const register = async (userInfo) => {
  const response = await axiosInstance.post("/api/user/signup", userInfo);
  return response.data;
};

export const getUserData = async () => {
  const response = await axiosInstance.get("/api/user/getUserData");
  return response.data;
};

export const updateProfile = async (formData) => {
  const response = await axiosInstance.put(
    "/api/user/updateprofile",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
    }
  );
  return response.data;
};

// OTP/Password Reset functions
export const forgotPassword = async (email) => {
  console.log("API call to forgotPassword with email:", email);
  const response = await axiosInstance.post("/api/otp/forgot-password", {
    email,
  });
  return response.data;
};

export const verifyOTP = async (email, otp) => {
  const response = await axiosInstance.post("/api/otp/verify-otp", {
    email,
    otp,
  });
  return response.data;
};

export const resetPassword = async (resetToken, newPassword) => {
  const response = await axiosInstance.post("/api/otp/reset-password", {
    resetToken,
    newPassword,
  });
  return response.data;
};

export  const authAPI = {
  login,
  register,
  getUserData,
  updateProfile,
  forgotPassword,
  verifyOTP,
  resetPassword,
};