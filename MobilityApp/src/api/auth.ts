import client from "./client";
import { API_BASE_URL } from "../config/env";

export interface LoginRequest {
  email: string;
  password: string;
}

export const loginApi = async (
  data: LoginRequest,
) => {

  console.log("========== LOGIN REQUEST ==========");
  console.log("Full URL:", `${API_BASE_URL}/api/login`);
  console.log("Payload:", data);

  const response = await client.post(
    "/api/login",
    data,
  );

  console.log("========== LOGIN RESPONSE ==========");
  console.log("Status:", response.status);
  console.log("Data:", response.data);

  return response.data;
};