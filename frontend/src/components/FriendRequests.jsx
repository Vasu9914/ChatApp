import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { FriendRequestResponse } from "../api/friendApi.js";
import { toast } from "react-toastify";
import API from "../api/index.js";
import { UserContext } from "../contexts/UserContext.jsx";
import socket from "../services/socket.js";
import { SOCKET_EVENTS } from "../utils/constants.js";

const requestsCache = new Map();
const REQUESTS_CACHE_TTL_MS = 5 * 60 * 1000;

const getRequestsCacheKey = (userId) => `friend-requests:${userId}`;

const loadCachedRequests = (cacheKey) => {
  if (!cacheKey) return null;

  const memoryEntry = requestsCache.get(cacheKey);
  if (memoryEntry && Date.now() - memoryEntry.updatedAt < REQUESTS_CACHE_TTL_MS) {
    return memoryEntry.data;
  }

  try {
    const serialized = sessionStorage.getItem(cacheKey);
    if (!serialized) return null;

    const parsed = JSON.parse(serialized);
    if (!parsed || !parsed.updatedAt || !parsed.data) {
      sessionStorage.removeItem(cacheKey);
      return null;
    }

    if (Date.now() - parsed.updatedAt >= REQUESTS_CACHE_TTL_MS) {
      sessionStorage.removeItem(cacheKey);
      return null;
    }

    requestsCache.set(cacheKey, parsed);
    return parsed.data;
  } catch {
    sessionStorage.removeItem(cacheKey);
    return null;
  }
};

const saveCachedRequests = (cacheKey, data) => {
  if (!cacheKey) return;

  const entry = {
    data,
    updatedAt: Date.now(),
  };

  requestsCache.set(cacheKey, entry);

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // Ignore quota errors and keep in-memory cache.
  }
};

const FriendRequests = () => {
  const { setUserData, setFriendData, userData } = useContext(UserContext);
  const [requestsData, setRequestsData] = useState({
    pendingRequests: [],
    sentRequests: []
  });
  const [rawRequestsData, setRawRequestsData] = useState({
    pendingRequests: [],
    sentRequests: []
  });
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const cacheKey = userData?._id ? getRequestsCacheKey(userData._id) : null;

  const blockedUserIds = useMemo(
    () => (userData?.blockedUsers?.map((u) => u._id || u) || []),
    [userData?.blockedUsers]
  );

  const applyBlockedFilter = useCallback(
    (data) => {
      const filteredPending = (data.pendingRequests || []).filter(
        (req) => !blockedUserIds.includes(req._id)
      );
      const filteredSent = (data.sentRequests || []).filter(
        (req) => !blockedUserIds.includes(req._id)
      );

      setRequestsData({
        pendingRequests: filteredPending,
        sentRequests: filteredSent,
      });
    },
    [blockedUserIds]
  );

  const fetchRequests = useCallback(async (options = {}) => {
    const { silent = false } = options;

    try {
      if (!silent) {
        setIsLoadingRequests(true);
      }

      const response = await API.friend.getAllRequests();
      console.log("Fetched requests:", response);

      const latestData = {
        pendingRequests: response.pendingRequests || [],
        sentRequests: response.sentRequests || [],
      };

      setRawRequestsData(latestData);
      saveCachedRequests(cacheKey, latestData);
    } catch (error) {
      console.error("Error fetching requests:", error);
    } finally {
      if (!silent) {
        setIsLoadingRequests(false);
      }
    }
  }, [cacheKey]);

  // Re-apply local filtering when blocked users change without refetching from API.
  useEffect(() => {
    applyBlockedFilter(rawRequestsData);
  }, [rawRequestsData, applyBlockedFilter]);

  useEffect(() => {
    const cachedRequests = loadCachedRequests(cacheKey);
    if (cachedRequests) {
      setRawRequestsData(cachedRequests);
      fetchRequests({ silent: true });
    } else {
      fetchRequests();
    }
    
    // Listen for real-time friend request events
    const handleFriendRequestReceived = () => {
      console.log("New friend request received - refetching requests");
      fetchRequests();
    };
    
    const handleFriendRequestSent = () => {
      console.log("Friend request response received - refetching requests");
      fetchRequests();
    };
    
    const handleFriendRequestAccepted = () => {
      console.log("Friend request accepted - refetching sent requests");
      fetchRequests();
    };
    
    const handleFriendRequestRejected = () => {
      console.log("Friend request rejected - refetching sent requests");
      fetchRequests();
    };
    const handleFriendRequestCancelled = () => {
      console.log("Friend request cancelled - refetching requests");
      fetchRequests();
    };
    
    // Subscribe to socket events
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, handleFriendRequestReceived);
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_SENT, handleFriendRequestSent);
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, handleFriendRequestAccepted);
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_REJECTED, handleFriendRequestRejected);
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_CANCELLED, handleFriendRequestCancelled);
    
    return () => {
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, handleFriendRequestReceived);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_SENT, handleFriendRequestSent);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, handleFriendRequestAccepted);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_REJECTED, handleFriendRequestRejected);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_CANCELLED, handleFriendRequestCancelled);
    };
  }, [cacheKey, fetchRequests]);

  const FriendRequestResponseCall = async (friendId, action) => {
    try {
      const response = await FriendRequestResponse(friendId, action);
      console.log(`Response for ${action} request:`, response);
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

          setRawRequestsData((prev) => {
            const updated = {
              ...prev,
              pendingRequests: prev.pendingRequests.filter((request) => request._id !== friendId),
            };
            saveCachedRequests(cacheKey, updated);
            return updated;
          });
          
          
        } else if (action === 'reject') {
          // Update context with complete user data
          if (response.user) {
            setUserData(response.user);
          }
          
          setRequestsData((prev) => ({
            ...prev,
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));

          setRawRequestsData((prev) => {
            const updated = {
              ...prev,
              pendingRequests: prev.pendingRequests.filter((request) => request._id !== friendId),
            };
            saveCachedRequests(cacheKey, updated);
            return updated;
          });
          
        }
      }
    } catch (error) {
      console.error("Error handling friend request:", error);
    }
  };

  const cancelSentRequest = async (friendId) => {
    try {
      const response = await API.friend.cancelRequest(friendId);
      if (response.success) {
        toast.info('Friend request cancelled');

        // Update UI: remove from sentRequests
        setRequestsData((prev) => ({
          ...prev,
          sentRequests: prev.sentRequests.filter(request => request._id !== friendId)
        }));

        setRawRequestsData((prev) => {
          const updated = {
            ...prev,
            sentRequests: prev.sentRequests.filter(request => request._id !== friendId)
          };
          saveCachedRequests(cacheKey, updated);
          return updated;
        });

        // Update context user data if provided
        if (response.user) {
          setUserData(response.user);
          setFriendData(response.user.friends || []);
        }
      }
    } catch (error) {
      console.error('Error cancelling sent request:', error);
      toast.error('Failed to cancel request');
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
                {request.avatar ? (
                  <img
                    src={request.avatar}
                    alt={request.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-blue-500 text-white flex items-center justify-center font-semibold text-lg">
                    {request.name?.charAt(0).toUpperCase()}
                  </div>
                )}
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
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  
                </button>
                <button
                  onClick={() => FriendRequestResponseCall(request._id, 'reject')}
                  className="w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center"
                  title="Reject Request"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  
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
                {request.avatar ? (
                  <img
                    src={request.avatar}
                    alt={request.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-blue-500 text-white flex items-center justify-center font-semibold text-lg">
                    {request.name?.charAt(0).toUpperCase()}
                  </div>
                )}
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
              <div className="ml-2 flex items-center gap-2">
                <span className="px-2 py-1 bg-yellow-200 text-yellow-800 text-xs rounded">
                  Pending
                </span>
                <button
                  onClick={() => cancelSentRequest(request._id)}
                  className="w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center"
                  title="Cancel Request"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default FriendRequests;
