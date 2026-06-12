import client from "./client";
import { API_BASE_URL } from "../config/env";
import { ENDPOINTS } from "../constants/endpoints";

export interface LoginRequest {
  email: string;
  password: string;
}

export const loginApi = async (
  data: LoginRequest,
) => {

  console.log("========== LOGIN REQUEST ==========");
  console.log(
    "Full URL:",
    `${API_BASE_URL}${ENDPOINTS.AUTH.LOGIN}`
  );
  console.log("Payload:", data);

  const response = await client.post(
    ENDPOINTS.AUTH.LOGIN,
    data,
  );

  console.log("========== LOGIN RESPONSE ==========");
  console.log("Status:", response.status);
  console.log("Data:", response.data);

  return response.data;
};