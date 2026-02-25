import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";

const userAuth = async (req, res, next) => {
  //this consider as a Bearer token
  const token = req.headers.authorization?.split(" ")[1] || req.headers.token;
  console.log("Token received in userAuth middleware:", token); // Debug log
  if (!token) {
    console.log("No token found in headers or cookies");
    return res.status(401).json({
      success: false,
      message: "No authentication token provided. Please log in again.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await userModel.findById(decoded.id).select("-password");
    console.log("User found in database:", user); // Debug log
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found. Please log in again.",
      });
    }


    if (user.tokenVersion !== decoded.tokenVersion) {
      const io = req.app.get("io");
      io.to(user._id.toString()).emit("forceLogout", {
        message: "Your password is Changed ",
      });

      return res.status(401).json({
        success: false,
        message: "Token is invalid. Please log in again.",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("Authentication error:", error.message);
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token has expired. Please log in again.",
      });
    } else if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token format. Please log in again.",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Authentication failed. Please log in again.",
    });
  }
};
export { userAuth };
