import React, { useState, useContext, useEffect } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { UserContext } from "../contexts/UserContext";
import { getInitials } from "../utils/helpers.js";
import API from "../api/index.js";

const Profile = () => {
  const { userData, setUserData } = useContext(UserContext);
  console.log("userdata ",userData);
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [name, setName] = useState(userData?.name || "");
  const [status, setStatus] = useState(userData?.status || "");
  const [avatar, setAvatar] = useState(null);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);

  useEffect(() => {
    if (!isEditing && userData) {
      setName(userData.name || "");
      setStatus(userData.status || "");
    }
  }, [userData, isEditing]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("name", name);
    formData.append("status", status);
    if (avatar) formData.append("profileImage", avatar);

    setIsLoading(true);
    try {
      console.log("okok")
      const response = await API.user.updateProfile(formData);
      console.log("responce ", response);
      if (response.success && response.user) {
        setUserData(response.user);
        setName(response.user.name || "");
        setStatus(response.user.status || "");
      }
    } catch (error) {
      console.error("Error updating profile:", error);
    } finally {
      setIsLoading(false);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setName(userData?.name || "");
    setStatus(userData?.status || "");
    setAvatar(null);
    setIsEditing(false);
  };

  const handleGoogleLink = async ({ credential }) => {
    if (!credential) return;

    setIsLinkingGoogle(true);
    try {
      const response = await API.auth.linkGoogle(credential);
      setUserData(response.user);
      toast.success(response.message || "Google account linked successfully.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to link Google account.");
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  if (!userData) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#f0f2f5]">
        <div className="w-8 h-8 border-4 border-green-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const profileImage = avatar ? URL.createObjectURL(avatar) : userData.avatar;
  const displayedName = isEditing ? name : (userData.name || name);
  const displayedStatus = isEditing ? status : (userData.status || status);

  return (
    <div className="min-h-screen bg-[#f0f2f5]">

      {/* ── Top bar ── */}
      <div className="bg-white border-b border-gray-100 shadow-sm px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => navigate("/")}
          className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition"
          title="Back to chats"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-[15px] font-semibold text-gray-900">Profile</h1>
      </div>

      {/* ── Content ── */}
      <div className="max-w-xl mx-auto px-4 py-8">

        {/* Header card */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-4 border border-gray-100">
          {/* Banner */}
          <div className="h-28 bg-gradient-to-r from-green-400 to-green-600" />

          <div className="px-6 pb-6">
            <div className="flex flex-col items-center -mt-16 mb-4">
              <div className="relative">
                <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-200 border-4 border-white shadow-lg">
                  {profileImage ? (
                    <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl font-bold text-white bg-green-500">
                      {getInitials(displayedName)}
                    </div>
                  )}
                </div>

                {isEditing && (
                  <label className="absolute bottom-1 right-1 bg-green-500 hover:bg-green-600 text-white p-2 rounded-full cursor-pointer shadow transition">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <input type="file" className="hidden" accept="image/*" onChange={(e) => setAvatar(e.target.files[0])} />
                  </label>
                )}
              </div>

              <h2 className="text-xl font-bold text-gray-900 mt-3">{displayedName}</h2>
              <p className="text-sm text-gray-400 mt-0.5">{userData.email}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-4">
          <h2 className="text-sm font-semibold text-gray-900">Account Settings</h2>
          <p className="text-sm text-gray-500 mt-1 mb-4">Google Account</p>
          {userData.googleId ? (
            <p className="text-sm text-green-600 font-medium">Google account linked</p>
          ) : isLinkingGoogle ? (
            <p className="text-sm text-gray-500">Linking Google account...</p>
          ) : (
            <GoogleLogin
              onSuccess={handleGoogleLink}
              onError={() => toast.error("Google authentication failed.")}
              text="continue_with"
            />
          )}
        </div>

        {/* Form card */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="space-y-5">

            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Full Name
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-800 focus:border-green-400 focus:outline-none focus:ring-2 focus:ring-green-50 bg-gray-50 transition"
                  placeholder="Enter your full name"
                />
              ) : (
                <div className="px-4 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-800 font-medium border border-gray-100">
                  {name}
                </div>
              )}
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Status
              </label>
              {isEditing ? (
                <textarea
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-800 focus:border-green-400 focus:outline-none focus:ring-2 focus:ring-green-50 bg-gray-50 resize-none transition"
                  rows="3"
                  placeholder="What's on your mind?"
                />
              ) : (
                <div className="px-4 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-600 min-h-[72px] border border-gray-100">
                  {displayedStatus || <span className="text-gray-300">No status message</span>}
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-3 pt-2 border-t border-gray-100">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={isLoading}
                    className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-600 rounded-xl text-sm font-semibold hover:bg-gray-50 transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 px-4 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-semibold transition active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Saving...
                      </>
                    ) : "Save Changes"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="w-full px-4 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-semibold transition active:scale-95 flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit Profile
                </button>
              )}
            </div>

          </div>
        </form>

      </div>
    </div>
  );
};

export default Profile;
