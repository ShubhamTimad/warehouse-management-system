import AsyncStorage from "@react-native-async-storage/async-storage";

const ACCESS_TOKEN = "access_token";
const REFRESH_TOKEN = "refresh_token";

export const saveTokens = async (
  accessToken: string,
  refreshToken: string,
) => {
  await AsyncStorage.setItem(
    ACCESS_TOKEN,
    accessToken,
    );

    await AsyncStorage.setItem(
    REFRESH_TOKEN,
    refreshToken,
    );
};

export const getAccessToken = async () => {
  return AsyncStorage.getItem(ACCESS_TOKEN);
};

export const clearTokens = async () => {
  await AsyncStorage.removeItem(
    ACCESS_TOKEN,
    );

    await AsyncStorage.removeItem(
    REFRESH_TOKEN,
    );
};