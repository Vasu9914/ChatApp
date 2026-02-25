// utils/helpers.js

/**
 * Formats time for display (e.g., "2:30" for 2 minutes 30 seconds)
 * @param {number} seconds - Time in seconds
 * @returns {string} - Formatted time string
 */
export const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
};

/**
 * Formats date for message display
 * @param {string|Date} date - The date to format
 * @returns {string} - Formatted date string
 */
export const formatMessageDate = (date) => {
  const messageDate = new Date(date);
  const now = new Date();
  const diffInMs = now - messageDate;
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInMinutes < 1) return "now";
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  if (diffInHours < 24) return `${diffInHours}h ago`;
  if (diffInDays < 7) return `${diffInDays}d ago`;

  return messageDate.toLocaleDateString();
};

/**
 * Generates initials from a name
 * @param {string} name - Full name
 * @returns {string} - Initials (max 2 characters)
 */
export const getInitials = (name) => {
  if (!name) return "?";
  return name
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase())
    .join("")
    .slice(0, 2);
};

/**
 * Truncates text to specified length
 * @param {string} text - Text to truncate
 * @param {number} maxLength - Maximum length
 * @returns {string} - Truncated text
 */
export const truncateText = (text, maxLength = 50) => {
  if (!text || text.length <= maxLength) return text || "";
  return text.substring(0, maxLength) + "...";
};

/**
 * Checks if user is online based on last seen
 * @param {string|Date} lastSeen - Last seen timestamp
 * @param {boolean} isOnline - Online status flag
 * @returns {boolean} - Whether user is online
 */
export const isUserOnline = (lastSeen, isOnline) => {
  if (isOnline) return true;

  const lastSeenDate = new Date(lastSeen);
  const now = new Date();
  const diffInMinutes = (now - lastSeenDate) / (1000 * 60);

  // Consider online if last seen within 5 minutes
  return diffInMinutes <= 5;
};

/**
 * Creates a preview URL for a file
 * @param {File} file - File object
 * @returns {string} - Preview URL
 */
export const createFilePreview = (file) => {
  return URL.createObjectURL(file);
};

/**
 * Cleans up preview URL
 * @param {string} url - Preview URL to cleanup
 */
export const cleanupFilePreview = (url) => {
  if (url && url.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
};

/**
 * Filters numeric input only
 * @param {string} value - Input value
 * @returns {string} - Filtered numeric value
 */
export const filterNumericInput = (value) => {
  return value.replace(/[^0-9]/g, "");
};

/**
 * Debounces a function call
 * @param {Function} func - Function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} - Debounced function
 */
export const debounce = (func, delay) => {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func.apply(null, args), delay);
  };
};

/**
 * Copies text to clipboard
 * @param {string} text - Text to copy
 * @returns {Promise<boolean>} - Success status
 */
export const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    // Fallback for older browsers
    console.log("err", err);
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    const success = document.execCommand("copy");
    document.body.removeChild(textArea);
    return success;
  }
};

/**
 * Scrolls element to bottom smoothly
 * @param {HTMLElement} element - Element to scroll
 * @param {boolean} smooth - Whether to scroll smoothly
 */
export const scrollToBottom = (element, smooth = true) => {
  if (!element) return;

  element.scrollTo({
    top: element.scrollHeight,
    behavior: smooth ? "smooth" : "auto",
  });
};


export const scrollToTop = (element, smooth = true) => {
  if (!element) return;

  element.scrollTo({
    top: 0,
    behavior: smooth ? "smooth" : "auto",
  });
};


export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};


