import jwt from "jsonwebtoken";

export const socketAuthMiddleware = (socket, next) => {
  
  const token = socket.handshake.auth?.token;
  console.log("Socket authenticated for user:",token ? jwt.decode(token)?.id : "No token provided");
  if (!token) {
    return next(new Error("No token, authentication failed"));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id?.toString(); // trusted, comes from token not client
    if(!socket.userId) {
      return next(new Error("Invalid token, authentication failed"));
    }
    next();
  } catch (err) {
    next(new Error("Invalid token, authentication failed"));
  }
};