import axiosInstance from "./axiosInstance";

export const getUserData = async () => {
  const response = await axiosInstance.get("/api/users/getUserData");
  return response.data;
};

export const updateProfile = async (formData) => {
  const response = await axiosInstance.put(
    "/api/users/updateprofile",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
    }
  );
  return response.data;
};

export const getUserList = async ({ email } = {}) => {
  const query = (email || "").trim();
  if (query.length < 2) {
    return [];
  }

  const response = await axiosInstance.get("/api/users/userList", {
    params: { email: query },
  });

  return response.data?.users || [];
};

export const userAPI = {
  getUserData,
  updateProfile,
  getUserList,
};