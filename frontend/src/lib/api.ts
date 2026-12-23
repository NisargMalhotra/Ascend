import type {
  AuthUser,
  PlayerStats,
  ActivityCreate,
  ActivityPreviewResponse,
  ActivityResponse,
  ActivityLogResult,
  QuestTemplate,
  UserQuest,
  QuestSection,
  TodayQuestsResponse,
  QuestCompleteRequest,
  QuestCompleteResponse,
  FrontierOverviewResponse,
  ProgressSummary,
  XPHistoryPoint,
  CategoryBreakdown,
  TimelineEvent,
  SectionProgressResponse,
  UserAchievement,
  OnboardingCatalog,
  UserPreferences,
  QuestMatchCandidate,
  ThemeKey,
} from "./types";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const AUTH_PATHS = new Set(["/login", "/login/register", "/register"]);

export class QuestMatchAmbiguousError extends Error {
  candidates: QuestMatchCandidate[];

  constructor(message: string, candidates: QuestMatchCandidate[]) {
    super(message);
    this.name = "QuestMatchAmbiguousError";
    this.candidates = candidates;
  }
}

function extractErrorMessage(errorBody: unknown, fallback: string): string {
  if (!errorBody || typeof errorBody !== "object") return fallback;
  const detail = (errorBody as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string; loc?: unknown[] };
    if (typeof first?.msg === "string") {
      return first.msg.replace(/^Value error,\s*/i, "");
    }
  }
  return fallback;
}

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
      if (
        typeof window !== "undefined" &&
        !AUTH_PATHS.has(window.location.pathname)
      ) {
        window.location.assign("/login");
      }
      throw new Error("Unauthorized");
    }

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      if (
        response.status === 409 &&
        errorBody &&
        typeof errorBody === "object" &&
        (errorBody as { code?: string }).code === "QUEST_MATCH_AMBIGUOUS"
      ) {
        const payload = errorBody as {
          detail?: string;
          candidates?: QuestMatchCandidate[];
        };
        throw new QuestMatchAmbiguousError(
          payload.detail ||
            "This activity may match an open quest. Confirm whether to link it or log separately.",
          Array.isArray(payload.candidates) ? payload.candidates : []
        );
      }
      throw new Error(
        extractErrorMessage(
          errorBody,
          `Request failed with status ${response.status}`
        )
      );
    }

    return response.json() as Promise<T>;
  }

  // ─── Auth ───────────────────────────────────────────────

  async login(
    email: string,
    password: string
  ): Promise<{ access_token: string; token_type: string }> {
    const body = new URLSearchParams();
    body.append("username", email.trim().toLowerCase());
    body.append("password", password);

    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(extractErrorMessage(errorBody, "Login failed"));
    }

    const data = await response.json();
    this.setToken(data.access_token);
    return data;
  }

  async register(
    username: string,
    email: string,
    password: string,
    timezone?: string
  ): Promise<{ access_token: string; token_type: string }> {
    const response = await fetch(`${BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password,
        timezone,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(extractErrorMessage(errorBody, "Registration failed"));
    }

    const data = await response.json();
    this.setToken(data.access_token);
    return data;
  }

  async getMe(): Promise<AuthUser> {
    return this.request<AuthUser>("/auth/me");
  }

  // ─── Player & Profile Preferences ──────────────────────

  async getPlayerStats(): Promise<PlayerStats> {
    return this.request<PlayerStats>("/player/stats");
  }

  async getOnboardingCatalog(): Promise<OnboardingCatalog> {
    return this.request<OnboardingCatalog>("/profile/catalog");
  }

  async getPreferences(): Promise<UserPreferences> {
    return this.request<UserPreferences>("/profile/preferences");
  }

  async updatePreferences(
    preferences: UserPreferences
  ): Promise<UserPreferences> {
    return this.request<UserPreferences>("/profile/preferences", {
      method: "PUT",
      body: JSON.stringify(preferences),
    });
  }

  async updateTheme(theme: ThemeKey): Promise<{ theme: ThemeKey }> {
    return this.request<{ theme: ThemeKey }>("/profile/theme", {
      method: "PATCH",
      body: JSON.stringify({ theme }),
    });
  }

  // ─── Activities ─────────────────────────────────────────

  async getActivities(
    offset = 0,
    limit = 50
  ): Promise<ActivityResponse[]> {
    return this.request<ActivityResponse[]>(
      `/activities?offset=${offset}&limit=${limit}`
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
    return this.request<ActivityLogResult>("/activities", {
      method: "POST",
      body: JSON.stringify(activity),
    });
  }

  // ─── Personalized Quests & Frontier ────────────────────

  async getTodayQuests(section?: QuestSection): Promise<TodayQuestsResponse> {
    const query = section ? `?section=${section}` : "";
    return this.request<TodayQuestsResponse>(`/quests/today${query}`);
  }

  async completeQuest(
    questId: string,
    payload: QuestCompleteRequest
  ): Promise<QuestCompleteResponse> {
    return this.request<QuestCompleteResponse>(`/quests/${questId}/complete`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async getFrontierOverview(): Promise<FrontierOverviewResponse> {
    return this.request<FrontierOverviewResponse>("/quests/frontier/available");
  }

  async acceptFrontier(frontierKey: string): Promise<UserQuest> {
    return this.request<UserQuest>("/quests/frontier/accept", {
      method: "POST",
      body: JSON.stringify({ frontier_key: frontierKey }),
    });
  }

  async swapFrontier(
    questId: string,
    newFrontierKey: string
  ): Promise<UserQuest> {
    return this.request<UserQuest>(`/quests/frontier/${questId}/swap`, {
      method: "POST",
      body: JSON.stringify({ new_frontier_key: newFrontierKey }),
    });
  }

  async completeFrontierMilestone(
    questId: string,
    milestoneIndex: number
  ): Promise<QuestCompleteResponse> {
    return this.request<QuestCompleteResponse>(
      `/quests/frontier/${questId}/milestone/${milestoneIndex}/complete`,
      { method: "POST" }
    );
  }

  async getAvailableQuests(questType = "DAILY"): Promise<QuestTemplate[]> {
    return this.request<QuestTemplate[]>(
      `/quests/available?quest_type=${questType}`
    );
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

  async getSectionProgress(
    section: "GYM" | "ACADEMICS" | "HOBBIES"
  ): Promise<SectionProgressResponse> {
    return this.request<SectionProgressResponse>(`/progress/section/${section}`);
  }

  async getTimeline(limit = 20): Promise<TimelineEvent[]> {
    return this.request<TimelineEvent[]>(`/progress/timeline?limit=${limit}`);
  }

  // ─── Achievements ───────────────────────────────────────

  async getAchievements(): Promise<UserAchievement[]> {
    return this.request<UserAchievement[]>("/player/achievements");
  }
}

export const api = new ApiClient();
