import client from "./client";

export const pingServer = async () => {
  try {
    const response = await client.get("/");
    console.log("API Response:", response.data);
    return response.data;
  } catch (error) {
    console.log("API Error:", error);
    throw error;
  }
};