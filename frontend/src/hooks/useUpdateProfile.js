import { useState, useContext } from "react";
import { UserContext } from "../contexts/UserContext";
import { updateProfile as updateProfileAPI } from "../api/authApi";
import { toast } from "react-toastify";

export const useUpdateProfile = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { setUserData } = useContext(UserContext);

  const updateProfile = async (profileData, avatarFile = null) => {
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append("name", profileData.name);
      formData.append("email", profileData.email);
      formData.append("status", profileData.status);

      if (avatarFile) {
        formData.append("profileImage", avatarFile);
      }

      const response = await updateProfileAPI(formData);

      if (response.success) {
        setUserData(response.user);
        toast.success("Profile updated successfully!");
        return { success: true, user: response.user };
      } else {
        toast.error(response.message || "Failed to update profile");
        return { success: false, error: response.message };
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      const errorMessage =
        error.response?.data?.message || "Failed to update profile";
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  return {
    updateProfile,
    isLoading,
  };
};
