import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../config/env";

console.log("API_BASE_URL =", API_BASE_URL);

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

client.interceptors.request.use(
  async config => {

    const token = await AsyncStorage.getItem("access_token");

    console.log("========== API REQUEST ==========");
    console.log("Base URL:", config.baseURL);
    console.log("URL:", config.url);
    console.log("Method:", config.method);
    console.log("Data:", config.data);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  error => Promise.reject(error),
);

client.interceptors.response.use(
  response => {

    console.log("========== API RESPONSE ==========");
    console.log("Status:", response.status);
    console.log("Data:", response.data);

    return response;
  },
  error => {

    console.log("========== API ERROR ==========");

    if (error.response) {
      console.log("Status:", error.response.status);
      console.log("Data:", error.response.data);
    } else {
      console.log("Message:", error.message);
    }

    return Promise.reject(error);
  },
);

export default client;