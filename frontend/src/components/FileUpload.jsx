import { useState } from "react";
import imageCompression from "browser-image-compression";
import { createFilePreview, cleanupFilePreview } from "../utils/helpers.js";

const FileUpload = ({
  onFileSelect,
  onFileRemove,
  selectedFile,
  accept = "image/*",
  maxSizeMB = 10,
  compressionOptions = {
    maxSizeMB: 1,
    maxWidthOrHeight: 1280,
    useWebWorker: true,
  },
  className = "",
  showPreview = true,
  previewSize = "w-16 h-16",
}) => {
  const [isCompressing, setIsCompressing] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file size
    const maxSize = maxSizeMB * 1024 * 1024;
    if (file.size > maxSize) {
      alert(`File size should be less than ${maxSizeMB}MB`);
      return;
    }

    // Check if it's an image and needs compression
    const isImage = file.type.startsWith("image/");

    if (isImage && compressionOptions) {
      try {
        setIsCompressing(true);
        const compressedFile = await imageCompression(file, compressionOptions);
        onFileSelect(compressedFile);
        console.log("File compressed successfully:", compressedFile);
      } catch (err) {
        console.error("File compression failed:", err);
        onFileSelect(file); // fallback to original
      } finally {
        setIsCompressing(false);
      }
    } else {
      onFileSelect(file);
    }
  };

  const handleRemoveFile = () => {
    if (selectedFile) {
      // Clean up preview URL if it exists
      if (selectedFile.preview) {
        cleanupFilePreview(selectedFile.preview);
      }
      onFileRemove();
    }
  };

  const getFileIcon = (fileType) => {
    if (fileType.startsWith("image/")) {
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      );
    }
    // Add other file type icons as needed
    return (
      <svg
        className="w-5 h-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
    );
  };

  return (
    <div className={className}>
      {/* File Preview */}
      {showPreview && selectedFile && (
        <div className="mb-3 flex items-center justify-between bg-gray-50 p-3 rounded-lg">
          <div className="flex items-center space-x-3">
            {selectedFile.type.startsWith("image/") ? (
              <img
                src={createFilePreview(selectedFile)}
                alt="Preview"
                className={`${previewSize} object-cover rounded-lg`}
              />
            ) : (
              <div
                className={`${previewSize} bg-gray-200 rounded-lg flex items-center justify-center`}
              >
                {getFileIcon(selectedFile.type)}
              </div>
            )}
            <div>
              <span className="text-sm text-gray-600 block">
                {selectedFile.name}
              </span>
              <span className="text-xs text-gray-400">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </span>
            </div>
          </div>
          <button
            onClick={handleRemoveFile}
            className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50 transition-colors"
            title="Remove file"
          >
            <svg
              className="w-5 h-5"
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
      )}

      {/* File Input */}
      <input
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
        id="fileUpload"
        disabled={isCompressing}
      />

      {/* Upload Button */}
      <label
        htmlFor="fileUpload"
        className={`cursor-pointer bg-gray-200 p-2 rounded-full hover:bg-gray-300 transition-colors inline-flex items-center justify-center ${
          isCompressing ? "opacity-50 cursor-not-allowed" : ""
        }`}
        title="Upload file"
      >
        {isCompressing ? (
          <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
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
        ) : (
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        )}
      </label>
    </div>
  );
};

export default FileUpload;
