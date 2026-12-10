export type ReminderTrigger = 'DATE' | 'MILEAGE' | 'BOTH';

export interface Reminder {
  id: string;
  vehicleId: string;
  title: string;
  triggerType: ReminderTrigger;
  dueDate: string | null; // YYYY-MM-DD
  dueMileage: number | null;
  notifyDaysBefore: number | null;
  notifyKmBefore: number | null;
  notes: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ReminderPayload {
  title: string;
  triggerType: ReminderTrigger;
  dueDate?: string | null;
  dueMileage?: number | null;
  notifyDaysBefore?: number | null;
  notifyKmBefore?: number | null;
  notes?: string | null;
  completed?: boolean;
}
