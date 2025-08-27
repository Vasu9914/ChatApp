// utils/validation.js

/**
 * Validates email format using regex
 * @param {string} email - The email to validate
 * @returns {boolean} - Whether the email is valid
 */
export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validates password strength
 * @param {string} password - The password to validate
 * @returns {object} - Object containing validation results
 */
export const validatePassword = (password) => {
  return {
    isValid: password.length >= 8,
    minLength: password.length >= 8,
    hasUpperCase: /[A-Z]/.test(password),
    hasLowerCase: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };
};

/**
 * Validates file for image upload
 * @param {File} file - The file to validate
 * @param {number} maxSizeMB - Maximum size in MB (default: 5)
 * @returns {object} - Object containing validation results
 */
export const validateImageFile = (file, maxSizeMB = 5) => {
  if (!file) return { isValid: false, error: "No file selected" };

  const maxSizeBytes = maxSizeMB * 1024 * 1024;

  if (file.size > maxSizeBytes) {
    return {
      isValid: false,
      error: `Image size should be less than ${maxSizeMB}MB`,
    };
  }

  if (!file.type.startsWith("image/")) {
    return { isValid: false, error: "Please select a valid image file" };
  }

  return { isValid: true, error: null };
};

/**
 * Validates OTP format (6 digits)
 * @param {string} otp - The OTP to validate
 * @returns {boolean} - Whether the OTP is valid
 */
export const validateOTP = (otp) => {
  return /^\d{6}$/.test(otp);
};
