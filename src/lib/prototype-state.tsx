"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { CURRENT_USER_ID, ME, NOTIFICATIONS, PROGRESS, SESSIONS } from "@/lib/mock-data";
import type {
  ActivityId,
  FitnessGoalId,
  FitnessLevelId,
  LagosAreaId,
  Session,
  TimeSlotId,
  WeekdayId,
  WearableId,
  Workout,
} from "@/lib/types";

// ============================================================
// Prototype state.
//
// One store drives every screen so the PRD §3 cycle
// Discover → Connect → Commit → Train → Track → Improve → Return
// actually closes on-screen instead of being described in a comment.
//
// Joining a community moves member counts, joining a session moves the
// spot meter, checking in moves the streak, logging a workout moves the
// dashboard and progress page. Persisted to localStorage so a refresh
// mid-flow doesn't reset the narrative.
//
// The store lives outside React and is subscribed to with
// useSyncExternalStore. That is deliberate: getServerSnapshot returns
// INITIAL, so prerendered HTML ships real content, hydration matches it
// exactly, and React then swaps in the persisted state. A plain
// useState + useEffect loader would either mismatch hydration or force
// every page behind a boot splash.
// ============================================================

export const STORAGE_KEY = "fitproto.v1";

export interface DraftProfile {
  name: string;
  /** Step-2 phone/email. Optional: drafts saved before this field existed
   *  simply carry none, and the sign-in step falls back to an empty value. */
  contact?: string;
  area: LagosAreaId;
  goals: FitnessGoalId[];
  activities: ActivityId[];
  fitnessLevel: FitnessLevelId;
  preferredDays: WeekdayId[];
  preferredSlots: TimeSlotId[];
  currentGym: string;
}

interface PersistedState {
  onboarded: boolean;
  draft: Partial<DraftProfile>;
  joinedCommunities: string[];
  joinedSessions: string[];
  checkedIn: string[];
  extraWorkouts: Workout[];
  /** Sessions the user hosts (Phase 1). Newest first; the host is joined. */
  extraSessions: Session[];
  /** Wearable connections (Phase 1). Saved preference only — no data is read. */
  connectedWearables: WearableId[];
  likedPosts: string[];
  readNotifications: string[];
  weeklyCompleted: number;
  streak: number;
  totalWorkouts: number;
  personalRecords: number;
  trainingMinutes: number;
  /** Profile → Settings. A saved preference, not a local-only toggle. */
  sessionReminders: boolean;
}

const INITIAL: PersistedState = {
  onboarded: false,
  draft: {},
  joinedCommunities: ["lekki-strength-crew", "lagos-runners"],
  joinedSessions: ["bench-squat-night", "sat-5km"],
  checkedIn: [],
  extraWorkouts: [],
  extraSessions: [],
  connectedWearables: [],
  likedPosts: ["p-1", "p-4"],
  readNotifications: ["n-4", "n-5", "n-6", "n-7", "n-8"],
  weeklyCompleted: PROGRESS.weeklyCompleted,
  streak: PROGRESS.streak,
  totalWorkouts: PROGRESS.workouts,
  personalRecords: PROGRESS.personalRecords,
  trainingMinutes: PROGRESS.trainingHours * 60,
  sessionReminders: true,
};

const DEFAULT_PROFILE: DraftProfile = {
  name: ME.name,
  contact: "",
  area: ME.area,
  goals: [...ME.goals],
  activities: [...ME.activities],
  fitnessLevel: ME.fitnessLevel,
  preferredDays: [...ME.preferredDays],
  preferredSlots: [...ME.preferredSlots],
  currentGym: ME.currentGym ?? "",
};

// ------------------------------------------------------------
// Store
// ------------------------------------------------------------

function readPersisted(): PersistedState {
  if (typeof window === "undefined") return INITIAL;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...INITIAL, ...(JSON.parse(raw) as Partial<PersistedState>) };
    }
  } catch {
    // Corrupt storage should never block the prototype.
  }
  return INITIAL;
}

let current: PersistedState = readPersisted();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PersistedState {
  return current;
}

/** Server always renders the seeded Lagos state; storage never leaks into HTML. */
function getServerSnapshot(): PersistedState {
  return INITIAL;
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage full or blocked — prototype still works in-memory.
  }
}

function commit(updater: (state: PersistedState) => PersistedState) {
  const next = updater(current);
  if (next === current) return;
  current = next;
  persist();
  notify();
}

// Keep every open tab in sync while someone is showing the demo around.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    current = readPersisted();
    notify();
  });
}

// ------------------------------------------------------------
// Actions — module level so they never invalidate the memoised context
// ------------------------------------------------------------

function setDraft(patch: Partial<DraftProfile>) {
  commit((s) => ({ ...s, draft: { ...s.draft, ...patch } }));
}

function completeOnboarding() {
  commit((s) => ({ ...s, onboarded: true }));
}

/**
 * Read the flag outside React. The server always renders INITIAL (see
 * getServerSnapshot), so the first snapshot after hydration still says
 * onboarded:false for everyone — a redirect that chose its destination from
 * that would bounce a finished user through /onboarding/welcome before the
 * store swap sent them on to /app. Reading the store directly picks the
 * right door in one hop.
 */
export function hasOnboarded(): boolean {
  return current.onboarded;
}

function reset() {
  current = { ...INITIAL, readNotifications: [...INITIAL.readNotifications] };
  persist();
  notify();
}

function toggleCommunity(id: string): boolean {
  const joined = current.joinedCommunities.includes(id);
  commit((s) => ({
    ...s,
    joinedCommunities: joined
      ? s.joinedCommunities.filter((c) => c !== id)
      : [...s.joinedCommunities, id],
  }));
  return !joined;
}

function toggleSession(id: string): boolean {
  const joined = current.joinedSessions.includes(id);
  commit((s) => ({
    ...s,
    joinedSessions: joined
      ? s.joinedSessions.filter((x) => x !== id)
      : [...s.joinedSessions, id],
  }));
  return !joined;
}

function checkIn(id: string) {
  commit((s) =>
    s.checkedIn.includes(id)
      ? s
      : { ...s, checkedIn: [...s.checkedIn, id], streak: s.streak + 1 },
  );
}

function toggleLike(id: string) {
  commit((s) => ({
    ...s,
    likedPosts: s.likedPosts.includes(id)
      ? s.likedPosts.filter((p) => p !== id)
      : [...s.likedPosts, id],
  }));
}

function markAllNotificationsRead() {
  const all = NOTIFICATIONS.map((n) => n.id);
  commit((s) =>
    all.every((id) => s.readNotifications.includes(id))
      ? s
      : { ...s, readNotifications: all },
  );
}

function setSessionReminders(on: boolean) {
  commit((s) => ({ ...s, sessionReminders: on }));
}

function addWorkout(w: Omit<Workout, "id" | "userId">) {
  commit((s) => {
    const workout: Workout = {
      ...w,
      id: `w-live-${Date.now()}`,
      userId: CURRENT_USER_ID,
    };
    return {
      ...s,
      extraWorkouts: [workout, ...s.extraWorkouts],
      weeklyCompleted: Math.min(PROGRESS.weeklyTarget, s.weeklyCompleted + 1),
      totalWorkouts: s.totalWorkouts + 1,
      trainingMinutes: s.trainingMinutes + w.durationMin,
      personalRecords: w.isPR ? s.personalRecords + 1 : s.personalRecords,
    };
  });
}

/**
 * What the host form submits — the id, the host's own attendance and the
 * capacity counters are derived here so no caller can create a session the
 * rest of the app cannot render (the host is always attendee #1 and joined).
 */
export type HostedSessionDraft = Omit<
  Session,
  "id" | "organizerName" | "attendeeIds" | "spotsTaken" | "status" | "joined" | "checkedIn"
>;

function addSession(draft: HostedSessionDraft): string {
  const id = `host-${Date.now().toString(36)}`;
  const session: Session = {
    ...draft,
    id,
    organizerName: current.draft.name || ME.name,
    attendeeIds: [CURRENT_USER_ID],
    spotsTaken: 1,
    status: "upcoming",
    joined: true,
    checkedIn: false,
  };
  commit((s) => ({
    ...s,
    extraSessions: [session, ...s.extraSessions],
    joinedSessions: s.joinedSessions.includes(id)
      ? s.joinedSessions
      : [...s.joinedSessions, id],
  }));
  return id;
}

/** Pair/unpair a wearable. A saved preference only — nothing is imported. */
function toggleWearable(id: WearableId): boolean {
  const on = current.connectedWearables.includes(id);
  commit((s) => ({
    ...s,
    connectedWearables: on
      ? s.connectedWearables.filter((w) => w !== id)
      : [...s.connectedWearables, id],
  }));
  return !on;
}

// ------------------------------------------------------------
// Context
// ------------------------------------------------------------

interface PrototypeStore {
  state: PersistedState;
  profile: DraftProfile;
  /** Every session the app can show: hosted ones first, then the seed board. */
  sessions: Session[];
  setDraft: (patch: Partial<DraftProfile>) => void;
  completeOnboarding: () => void;
  reset: () => void;
  toggleCommunity: (id: string) => boolean;
  toggleSession: (id: string) => boolean;
  isCommunityJoined: (id: string) => boolean;
  isSessionJoined: (id: string) => boolean;
  isCheckedIn: (id: string) => boolean;
  checkIn: (id: string) => void;
  isPostLiked: (id: string) => boolean;
  toggleLike: (id: string) => void;
  isNotificationRead: (id: string) => boolean;
  markAllNotificationsRead: () => void;
  addWorkout: (w: Omit<Workout, "id" | "userId">) => void;
  addSession: (draft: HostedSessionDraft) => string;
  toggleWearable: (id: WearableId) => boolean;
  isWearableConnected: (id: WearableId) => boolean;
  setSessionReminders: (on: boolean) => void;
}

const StoreContext = createContext<PrototypeStore | null>(null);

export function PrototypeProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const value = useMemo<PrototypeStore>(
    () => ({
      state,
      profile: { ...DEFAULT_PROFILE, ...state.draft },
      // Hosted sessions lead so a session you just created is the first thing
      // every list (Sessions, Discover, Home, plan) shows. A fresh profile has
      // none, so the seed board keeps its exact original order.
      sessions: [...state.extraSessions, ...SESSIONS],
      setDraft,
      completeOnboarding,
      reset,
      toggleCommunity,
      toggleSession,
      isCommunityJoined: (id) => state.joinedCommunities.includes(id),
      isSessionJoined: (id) => state.joinedSessions.includes(id),
      isCheckedIn: (id) => state.checkedIn.includes(id),
      checkIn,
      isPostLiked: (id) => state.likedPosts.includes(id),
      toggleLike,
      isNotificationRead: (id) =>
        state.readNotifications.includes(id) ||
        INITIAL.readNotifications.includes(id),
      markAllNotificationsRead,
      addWorkout,
      addSession,
      toggleWearable,
      isWearableConnected: (id) => state.connectedWearables.includes(id),
      setSessionReminders,
    }),
    [state],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function usePrototype(): PrototypeStore {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("usePrototype must be used inside <PrototypeProvider>");
  }
  return ctx;
}
