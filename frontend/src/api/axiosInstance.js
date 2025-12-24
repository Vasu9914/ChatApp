import axios from "axios";

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || "http://localhost:5000",
});

// Attach token automatically
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global error handler
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    // If token expired → redirect to login (only if a token exists to avoid nuking the login form)
    const hasToken = Boolean(localStorage.getItem("token"));
    if (error.response?.status === 401 && hasToken) {
      console.warn("Unauthorized, logging out..."); 
      localStorage.removeItem("token");
      window.location.href = "/login";
    }

    // You can also show toast notifications here
    return Promise.reject(error);
  }
);

export default axiosInstance;
