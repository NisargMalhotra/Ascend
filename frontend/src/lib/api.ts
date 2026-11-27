import type {
  PlayerStats,
  ActivityCreate,
  ActivityPreviewResponse,
  ActivityResponse,
  ActivityLogResult,
  QuestTemplate,
  UserQuest,
  ProgressSummary,
  XPHistoryPoint,
  CategoryBreakdown,
  UserAchievement,
} from "./types";

const BASE_URL = "http://localhost:8000/api/v1";

class ApiClient {
  private getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("ascend_token");
  }

  setToken(token: string): void {
    localStorage.setItem("ascend_token", token);
  }

  clearToken(): void {
    localStorage.removeItem("ascend_token");
  }

  hasToken(): boolean {
    return !!this.getToken();
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      this.clearToken();
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
      throw new Error("Unauthorized");
    }

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(
        errorBody.detail || `Request failed with status ${response.status}`
      );
    }

    return response.json() as Promise<T>;
  }

  // ─── Auth ───────────────────────────────────────────────

  async login(email: string, password: string): Promise<{ access_token: string; token_type: string }> {
    const body = new URLSearchParams();
    body.append("username", email);
    body.append("password", password);

    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || "Login failed");
    }

    const data = await response.json();
    this.setToken(data.access_token);
    return data;
  }

  async register(
    username: string,
    email: string,
    password: string
  ): Promise<{ access_token: string; token_type: string }> {
    const response = await fetch(`${BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || "Registration failed");
    }

    const data = await response.json();
    this.setToken(data.access_token);
    return data;
  }

  async getMe(): Promise<PlayerStats> {
    return this.request<PlayerStats>("/auth/me");
  }

  // ─── Player ─────────────────────────────────────────────

  async getPlayerStats(): Promise<PlayerStats> {
    return this.request<PlayerStats>("/player/stats");
  }

  // ─── Activities ─────────────────────────────────────────

  async getActivities(
    skip = 0,
    limit = 50
  ): Promise<ActivityResponse[]> {
    return this.request<ActivityResponse[]>(
      `/activities/?skip=${skip}&limit=${limit}`
    );
  }

  async previewActivity(
    activity: ActivityCreate
  ): Promise<ActivityPreviewResponse> {
    return this.request<ActivityPreviewResponse>("/activities/preview", {
      method: "POST",
      body: JSON.stringify(activity),
    });
  }

  async logActivity(activity: ActivityCreate): Promise<ActivityLogResult> {
    return this.request<ActivityLogResult>("/activities/", {
      method: "POST",
      body: JSON.stringify(activity),
    });
  }

  // ─── Quests ─────────────────────────────────────────────

  async getAvailableQuests(questType = "DAILY"): Promise<QuestTemplate[]> {
    return this.request<QuestTemplate[]>(`/quests/available?quest_type=${questType}`);
  }

  async getActiveQuests(questType?: string): Promise<UserQuest[]> {
    const params = questType ? `?quest_type=${questType}` : "";
    return this.request<UserQuest[]>(`/quests/active${params}`);
  }

  async acceptQuest(templateId: string): Promise<UserQuest> {
    return this.request<UserQuest>("/quests/accept", {
      method: "POST",
      body: JSON.stringify({ template_id: templateId }),
    });
  }

  // ─── Progress ───────────────────────────────────────────

  async getProgressSummary(): Promise<ProgressSummary> {
    return this.request<ProgressSummary>("/progress/summary");
  }

  async getXPHistory(days = 30): Promise<XPHistoryPoint[]> {
    return this.request<XPHistoryPoint[]>(`/progress/xp-history?days=${days}`);
  }

  async getCategoryBreakdown(): Promise<CategoryBreakdown[]> {
    return this.request<CategoryBreakdown[]>("/progress/category-breakdown");
  }

  // ─── Achievements ───────────────────────────────────────

  async getAchievements(): Promise<UserAchievement[]> {
    return this.request<UserAchievement[]>("/player/achievements");
  }
}

export const api = new ApiClient();
