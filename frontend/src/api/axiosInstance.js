import axios from "axios";
import { toast } from "react-toastify";
const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || "http://localhost:5000",
});
const isAuthError = false;
// Attach token automatically
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRedirecting = false;
let isNetworkError = false;
axiosInstance.interceptors.response.use(
  (response) => {
    if (response.data?.success) {
      toast.success(response.data.message);
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message;

    if (status === 401) {
      if (!isRedirecting) {
        isRedirecting = true;

        toast.error(message || "Session expired. Please log in again.");

        localStorage.removeItem("token");

        setTimeout(() => {
          window.location.href = "/login";
        }, 1500);
      }

      return Promise.reject(error);
    }
    if(error.message === "Network Error"){
      if (!isNetworkError) {
        isNetworkError = true;
        toast.error("Network error. Please check your connection.");
        setTimeout(() => {
          isNetworkError = false;
        }, 3000);
      }
      return Promise.reject(error);
    }
    
    toast.error(message || "Something went wrong");
    return Promise.reject(error);
  }
);
export default axiosInstance;
