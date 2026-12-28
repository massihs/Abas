import type { ItemKind } from './content/catalog.ts';
import type { EmotionId } from './mood.ts';
import type { Recommendation } from './recommend.ts';
import type { Frequency } from './tasks.ts';
import type { Day } from './time.ts';

export type Role = 'patient' | 'therapist';
export interface Me {
  id: string; role: Role; name: string; phone: string; mustChangePassword: boolean; unread: number;
  patient?: PatientPrefs; therapist?: TherapistProfile;
}
export interface PatientPrefs {
  focus: string[]; birthYear: number | null; moodReminder: boolean; moodReminderMin: number;
  taskReminder: boolean; taskReminderMin: number; appointmentReminder: boolean;
}
export interface TherapistCard {
  id: string; name: string; title: string; bio: string; specialties: string[]; years: number; sessionMinutes: number; isLead: boolean; accepting: boolean;
}
export interface TherapistProfile extends TherapistCard { roomUrl: string | null }
export interface Mood {
  day: Day; mood: number; energy: number; anxiety: number; sleepHours: number | null; emotions: EmotionId[]; note: string;
}
export interface Goal {
  id: string; title: string; detail: string; target: number; unit: string; progress: number; dueDay: Day | null; status: 'active' | 'done' | 'archived'; byTherapist: boolean;
}
export interface Task {
  id: string; title: string; note: string; kind: ItemKind; refId: string | null; frequency: Frequency; weekdays: number[];
  startDay: Day; endDay: Day | null; byTherapist: boolean; programId: string | null; doneDays: Day[];
}
export interface TodayTask extends Task { done: boolean }
export interface ProgramItem {
  kind: ItemKind; refId: string | null; title: string; note: string; frequency: Frequency; weekdays: number[]; fromWeek: number; toWeek: number;
}
export interface Program { id: string; title: string; summary: string; weeks: number; items: ProgramItem[]; activeCount?: number }
export interface AssignedProgram { id: string; title: string; summary: string; startDay: Day; endDay: Day; status: 'active' | 'stopped'; due: number; done: number }
export interface Activity { id: string; kind: ItemKind; refId: string; title: string; seconds: number; score: number | null; at: string }
export interface JournalEntry { id: string; title: string; body: string; mood: number | null; shared: boolean; createdAt: string; updatedAt: string }
export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';
export interface Appointment {
  id: string; startsAt: string; endsAt: string; mode: 'online' | 'in_person'; status: AppointmentStatus; topic: string; summary: string;
  therapistId: string; therapistName: string; patientId: string; patientName: string; cancelledBy: Role | null; roomUrl: string | null; hasAccess?: boolean;
}
export interface Notification { id: string; kind: string; title: string; body: string; link: string | null; read: boolean; at: string }
export interface ReportData {
  from: Day; to: Day;
  moods: Mood[];
  avg: { mood: number | null; energy: number | null; anxiety: number | null; sleep: number | null };
  prev: { mood: number | null; energy: number | null; anxiety: number | null; sleep: number | null };
  loggedDays: number; totalDays: number;
  emotions: { id: EmotionId; count: number }[];
  tasks: { due: number; done: number; items: { title: string; due: number; done: number }[] };
  activities: { kind: ItemKind; count: number; minutes: number }[];
  sessions: number;
  insights: string[];
}
export interface SavedReport { id: string; from: Day; to: Day; comment: string; shared: boolean; therapistName: string; createdAt: string; data: ReportData }
export interface TodayView {
  mood: Mood | null; week: Mood[]; streak: number; tasks: TodayTask[]; goals: Goal[]; nextAppointment: Appointment | null; recommendations: Recommendation[];
}
export type AttentionReason = 'low_mood' | 'high_anxiety' | 'silent' | 'low_adherence';
export const ATTENTION_LABELS: Record<AttentionReason, string> = {
  low_mood: 'خلق پایین در چند ثبت اخیر', high_anxiety: 'اضطراب بالا در چند ثبت اخیر', silent: 'چند روز بدون ثبت حال', low_adherence: 'انجام کمتر تمرین‌ها',
};
export interface PatientRow {
  id: string; name: string; phone: string; focus: string[]; since: Day; lastMood: { day: Day; mood: number } | null; /** The last 14 days, oldest first. */ moodTrend: (number | null)[];
  adherence: number | null; nextAppointment: string | null; attention: AttentionReason[];
}
export interface ClinicalNote { id: string; kind: 'session' | 'observation' | 'plan'; body: string; createdAt: string; updatedAt: string }
