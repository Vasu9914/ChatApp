import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FriendRequestResponse, getAllRequests } from "../api/friendApi.js";
import API from "../api/index.js";
import { UserContext } from "../contexts/UserContext.jsx";

const FriendRequests = () => {
  const { setUserData, setFriendData } = useContext(UserContext);
  const [requestsData, setRequestsData] = useState({
    pendingRequests: [],
    sentRequests: []
  });
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);

  const fetchRequests = async () => {
    try {
      setIsLoadingRequests(true);
      const response = await API.friend.getAllRequests();
      console.log("Fetched requests:", response);
      setRequestsData({
        pendingRequests: response.pendingRequests || [],
        sentRequests: response.sentRequests || []
      });
    } catch (error) {
      console.error("Error fetching requests:", error);
    
    } finally {
      setIsLoadingRequests(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const FriendRequestResponseCall = async (friendId, action) => {
    try {
      const response = await FriendRequestResponse(friendId, action);
      if (response.success) {
        if (action === 'accept') {
          // Update context with complete user data
          if (response.user) {
            setUserData(response.user);
            setFriendData(response.user.friends || []);
          }
          
          setRequestsData((prev) => ({
            ...prev,
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));
          toast.success("Friend request accepted!");
          
        } else if (action === 'reject') {
          // Update context with complete user data
          if (response.user) {
            setUserData(response.user);
          }
          
          setRequestsData((prev) => ({
            ...prev,
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));
          toast.info("Friend request rejected");
        }
      } else {
        toast.error(response.message || "Failed to process request");
      }
    } catch (error) {
      console.error("Error handling friend request:", error);
      toast.error("Error processing friend request");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white">
      {/* Header with refresh button */}
      <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between sticky top-0">
        <h2 className="text-lg font-semibold text-gray-800">Friend Requests</h2>
        <button
          onClick={fetchRequests}
          disabled={isLoadingRequests}
          className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          {isLoadingRequests ? "⟳" : "↻"} Refresh
        </button>
      </div>

      {/* Pending Requests Section */}
      <div className="border-b border-gray-200 pb-2">
        <h3 className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-50">
          Pending Requests ({requestsData?.pendingRequests?.length || 0})
        </h3>
        {isLoadingRequests ? (
          <div className="flex items-center justify-center p-4">
            <div className="text-gray-500">Loading requests...</div>
          </div>
        ) : !requestsData?.pendingRequests || requestsData.pendingRequests.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            No pending requests
          </div>
        ) : (
          requestsData.pendingRequests.map((request) => (
            <div
              key={request._id}
              className="flex items-center px-4 py-3 border-l-4 border-l-blue-400 bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              <div className="relative">
                <img
                  src={request.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL}
                  alt={request.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <h3 className="text-sm font-semibold truncate text-blue-700">
                  {request.name}
                </h3>
                <p className="text-xs truncate mt-1 text-blue-600">
                  {request.email}
                </p>
                <p className="text-xs text-blue-500 mt-1">
                  Wants to be your friend
                </p>
              </div>
              <div className="flex gap-2 ml-2">
                <button
                  onClick={() => FriendRequestResponseCall(request._id, 'accept')}
                  className="w-8 h-8 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors flex items-center justify-center"
                  title="Accept Request"
                >
                  ✅
                </button>
                <button
                  onClick={() => FriendRequestResponseCall(request._id, 'reject')}
                  className="w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center"
                  title="Reject Request"
                >
                  ❌
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Sent Requests Section */}
      <div>
        <h3 className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-50">
          Sent Requests ({requestsData?.sentRequests?.length || 0})
        </h3>
        {!requestsData?.sentRequests || requestsData.sentRequests.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            No sent requests
          </div>
        ) : (
          requestsData.sentRequests.map((request) => (
            <div
              key={request._id}
              className="flex items-center px-4 py-3 border-l-4 border-l-yellow-400 bg-yellow-50 hover:bg-yellow-100 transition-colors"
            >
              <div className="relative">
                <img
                  src={request.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL}
                  alt={request.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <h3 className="text-sm font-semibold truncate text-yellow-700">
                  {request.name}
                </h3>
                <p className="text-xs truncate mt-1 text-yellow-600">
                  {request.email}
                </p>
                <p className="text-xs text-yellow-500 mt-1">
                  Request sent - waiting for response
                </p>
              </div>
              <div className="ml-2">
                <span className="px-2 py-1 bg-yellow-200 text-yellow-800 text-xs rounded">
                  Pending
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default FriendRequests;
