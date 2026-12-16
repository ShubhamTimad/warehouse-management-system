import { api } from "./config";
import { ENDPOINTS } from "./endpoints";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface ScopedPlant {
  id: number;
  code: string;
  name: string;
}

export interface ScopedWarehouse {
  id: string;
  warehouse_code: string;
  warehouse_name: string;
  plant_id: number;
  plant_code?: string | null;
  is_quality_inspection_enabled?: boolean;
  is_rfid_enabled?: boolean;
  material_scan_mode?: string;
  bin_scan_mode?: string;
}

export interface UserMe {
  id: number;
  full_name: string;
  email: string | null;
  phone: string | null;
  is_superuser: boolean;
  is_active: boolean;
  role: string | null;
  org_unit: string | null;
  permissions: string[];
  plant_scope_all?: boolean;
  plants?: ScopedPlant[];
  warehouse_scope_all?: boolean;
  warehouses?: ScopedWarehouse[];
}

class AuthService {
  async login(data: LoginRequest): Promise<LoginResponse> {
    const response = await api.post<LoginResponse>(
      ENDPOINTS.AUTH.LOGIN,
      data
    );

    return response.data;
  }

  async getMe(): Promise<UserMe> {
    const response = await api.get<UserMe>(ENDPOINTS.AUTH.ME);
    return response.data;
  }
}

export default new AuthService();
