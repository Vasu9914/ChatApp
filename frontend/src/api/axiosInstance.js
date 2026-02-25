import axios from "axios";
import { toast } from "react-toastify";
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
  (response) =>{
    const url = response.config.url;
    console.log("Response URL:", url);
    // Show success toast for specific endpoints
    
     if(response.data && response.data.success ){
      toast.success(response.data.message );
     }

    return response;
  },
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data?.message;
    console.log("Status:", status);
    console.log("Error Data:", data);
    // If token expired → redirect to login
     if(data){
        toast.error(data);
        return Promise.reject(error);
     }
    if (error.response?.status === 401) {
        toast.error("Session expired. Please log in again.");
    }else if(error.response?.status === 403){
        toast.error("You don't have permission to perform this action.");
    }else if(error.response?.status === 404){
        toast.error("Resource not found.");
    }else if(error.response?.status >= 500){
        toast.error("Server error. Please try again later.");
    }else{
        toast.error("An unexpected error occurred.");
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
