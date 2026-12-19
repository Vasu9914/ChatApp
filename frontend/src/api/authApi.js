import axiosInstance from "./axiosInstance";
export const login = async (credentials) => {
  const response = await axiosInstance.post("/api/auth/login", credentials);
  return response.data;
};

export const googleLogin = async (credential) => {
  const response = await axiosInstance.post("/api/auth/google", {
    credential,
  });
  return response.data;
};

export const linkGoogle = async (credential) => {
  const response = await axiosInstance.post("/api/auth/link-google", {
    credential,
  });
  return response.data;
};

export const register = async (userInfo) => {
  const response = await axiosInstance.post("/api/auth/signup", userInfo);
  return response.data;
};

// Password reset functions
export const forgotPassword = async (email) => {
  console.log("API call to forgotPassword with email:", email);
  const response = await axiosInstance.post("/api/otp/forgot-password", {
    email,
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
  googleLogin,
  linkGoogle,
  register,
  forgotPassword,
  resetPassword,
};
