import { useEffect, useState ,useContext} from "react";
import { validateEmail } from "../utils/helpers.js";
import API from "../api/index.js";
import { UserContext } from "../contexts/UserContext.jsx";

const AddFriendModal = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState("");
  const [isValidEmail, setIsValidEmail] = useState(true);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [isSuggestionsLoading, setIsSuggestionsLoading] = useState(false);

  const {userData, setUserData} =  useContext(UserContext);

  useEffect(() => {
    if (!isOpen) {
      setSuggestions([]);
      setIsSuggestionsLoading(false);
      return;
    }

    const query = email.trim();

    if (query.length < 2 || validateEmail(query)) {
      setSuggestions([]);
      setIsSuggestionsLoading(false);
      return;
    }

    const debounceId = setTimeout(async () => {
      try {
        setIsSuggestionsLoading(true);
        const users = await API.user.getUserList({ email: query });
        setSuggestions(users || []);
      } catch (error) {
        console.error("Error fetching user suggestions:", error);
        setSuggestions([]);
      } finally {
        setIsSuggestionsLoading(false);
      }
    }, 400);

    return () => clearTimeout(debounceId);
  }, [email, isOpen]);

  const handleEmailChange = (e) => {
    const newEmail = e.target.value;
    setEmail(newEmail);
    setIsValidEmail(validateEmail(newEmail) || newEmail === "");
  };

  const handleSuggestionSelect = (selectedEmail) => {
    setEmail(selectedEmail);
    setIsValidEmail(true);
    setSuggestions([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateEmail(email)) {
      setIsValidEmail(false);
      return;
    }
    setLoading(true);
    try {
      const response = await API.friend.addFriend(email);
      console.log("Add friend response: in compontnt", response);      
      setUserData((prev) => ({
      ...prev,
    sentRequests: [...(prev?.sentRequests || []), response.friend],
      }));
      setSuggestions([]);
      setEmail("");
      onClose();
    } catch (error) {
      console.error("Error adding friend:", error);
    }finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      handleSubmit(e);
    }
    if (e.key === "Escape") {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Add New Friend</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-4">
            <label
              htmlFor="modal-email"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Friend's Email Address
            </label>
            <input
              id="modal-email"
              name="email"
              type="email"
              value={email}
              onChange={handleEmailChange}
              onKeyPress={handleKeyPress}
              disabled={loading}
              className={`w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-green-500 focus:border-green-500 sm:text-sm ${
                !isValidEmail
                  ? "border-red-300 text-red-900 placeholder-red-300"
                  : "border-gray-300"
              }`}
              placeholder="friend@example.com"
              autoFocus
            />
            {!isValidEmail && email && (
              <p className="mt-1 text-sm text-red-600">
                Please enter a valid email address
              </p>
            )}
            {isSuggestionsLoading && email.trim().length >= 2 && !validateEmail(email.trim()) && (
              <p className="mt-2 text-xs text-gray-500">Searching users...</p>
            )}
            {!isSuggestionsLoading && suggestions.length > 0 && (
              <div className="mt-2 border border-gray-200 rounded-md bg-white max-h-44 overflow-y-auto">
                {suggestions.map((user) => (
                  <button
                    key={user._id}
                    type="button"
                    onClick={() => handleSuggestionSelect(user.email)}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                  >
                    <div className="flex items-center">
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user.name || user.email}
                          className="w-8 h-8 rounded-full object-cover mr-3"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-600 flex items-center justify-center mr-3 text-xs font-medium">
                          {user.name ? user.name.charAt(0).toUpperCase() : "?"}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium text-gray-800">{user.name}</p>
                        <p className="text-xs text-gray-500">{user.email}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                loading || !email.trim() || !isValidEmail
              }
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Adding...
                </>
              ) : (
                "Add Friend"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddFriendModal;
