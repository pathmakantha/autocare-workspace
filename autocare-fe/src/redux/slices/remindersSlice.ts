import { scanSaved } from '../scanSaved';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import apiClient from '@/api/client';
import { Reminder, ReminderPayload } from '@/types/reminder';
import { LoadStatus, statusFromError } from '../loadStatus';

interface RemindersState {
  reminders: Reminder[];
  status: LoadStatus;
}

const initialState: RemindersState = { reminders: [], status: 'idle' };

export const fetchReminders = createAsyncThunk('reminders/fetchAll', async () => {
  const { data } = await apiClient.get<{ reminders: Reminder[] }>('/reminders');
  return data.reminders;
});

export const createReminder = createAsyncThunk(
  'reminders/create',
  async ({ vehicleId, ...payload }: ReminderPayload & { vehicleId: string }) => {
    const { data } = await apiClient.post<{ reminder: Reminder }>(`/vehicles/${vehicleId}/reminders`, payload);
    return data.reminder;
  }
);

export const updateReminder = createAsyncThunk(
  'reminders/update',
  async ({ vehicleId, id, ...payload }: Partial<ReminderPayload> & { vehicleId: string; id: string }) => {
    const { data } = await apiClient.patch<{ reminder: Reminder }>(`/vehicles/${vehicleId}/reminders/${id}`, payload);
    return data.reminder;
  }
);

export const deleteReminder = createAsyncThunk(
  'reminders/delete',
  async ({ vehicleId, id }: { vehicleId: string; id: string }) => {
    await apiClient.delete(`/vehicles/${vehicleId}/reminders/${id}`);
    return id;
  }
);

const slice = createSlice({
  name: 'reminders',
  initialState,
  reducers: {
    // Guest mode: everything lives on the device.
    upsertReminderLocal(state, action: PayloadAction<Reminder>) {
      const i = state.reminders.findIndex((r) => r.id === action.payload.id);
      if (i === -1) state.reminders.unshift(action.payload);
      else state.reminders[i] = action.payload;
    },
    removeReminderLocal(state, action: PayloadAction<string>) {
      state.reminders = state.reminders.filter((r) => r.id !== action.payload);
    },
    removeRemindersForVehicleLocal(state, action: PayloadAction<string>) {
      state.reminders = state.reminders.filter((r) => r.vehicleId !== action.payload);
    },
    setReminders(state, action: PayloadAction<Reminder[]>) {
      state.reminders = action.payload;
      state.status = 'ready';
    },
    clearReminders() {
      return initialState;
    },
  },
  extraReducers: (b) => {
    b.addCase(scanSaved, (state, { payload }) => {
      const item = payload.reminder;
      if (!item) return;
      const i = state.reminders.findIndex(row => row.id === item.id);
      if (i === -1) state.reminders.unshift(item);
      else state.reminders[i] = item;
    });
    b.addCase(fetchReminders.pending, (s) => {
      s.status = 'loading';
    })
      .addCase(fetchReminders.fulfilled, (s, a) => {
        s.reminders = a.payload;
        s.status = 'ready';
      })
      .addCase(fetchReminders.rejected, (s, a) => {
        s.status = statusFromError(a.error);
      })
      .addCase(createReminder.fulfilled, (s, a) => {
        s.reminders.unshift(a.payload);
      })
      .addCase(updateReminder.fulfilled, (s, a) => {
        const i = s.reminders.findIndex((r) => r.id === a.payload.id);
        if (i !== -1) s.reminders[i] = a.payload;
      })
      .addCase(deleteReminder.fulfilled, (s, a) => {
        s.reminders = s.reminders.filter((r) => r.id !== a.payload);
      });
  },
});

export const { upsertReminderLocal, removeReminderLocal, removeRemindersForVehicleLocal, setReminders, clearReminders } =
  slice.actions;
export default slice.reducer;
