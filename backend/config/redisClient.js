import dotenv from "dotenv";
dotenv.config();

import { createClient } from "redis";

// ⚠️ DO NOT LOG SENSITIVE CREDENTIALS IN PRODUCTION
if (process.env.NODE_ENV === "development") {
  console.log("Redis Config: Connecting to", process.env.REDIS_HOST);
}

const redisClient = createClient({
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD,
  socket: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT),
  },
});

redisClient.on("error", (err) => console.log("Redis Client Error", err));

const connectRedis = async () => {
  try {
    await redisClient.connect();
    console.log("Connected to Redis successfully");
  } catch (error) {
    console.error("Error connecting to Redis:", error);
  }
};
connectRedis();
redisClient.on("connect", () => {
  console.log("Redis client connected successfully");
});

export { redisClient };
export default connectRedis;
