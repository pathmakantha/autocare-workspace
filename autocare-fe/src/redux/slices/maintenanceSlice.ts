import { scanSaved } from '../scanSaved';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import apiClient from '@/api/client';
import { MaintenanceRecord, MaintenanceRecordPayload } from '@/types/maintenanceRecord';
import { LoadStatus, statusFromError } from '../loadStatus';

interface MaintenanceState {
  records: MaintenanceRecord[];
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
  /** Status of the account-wide load used by the dashboard and reports. */
  allStatus: LoadStatus;
}

const initialState: MaintenanceState = {
  records: [],
  status: 'idle',
  error: null,
  allStatus: 'idle',
};

/**
 * Loads every record across the account in one request. Falls back to one request per
 * vehicle when the server predates GET /records (404), so dashboards still work against
 * an older API.
 */
export const fetchAllRecords = createAsyncThunk('maintenance/fetchAll', async (vehicleIds: string[]) => {
  try {
    const { data } = await apiClient.get<{ records: MaintenanceRecord[] }>('/records');
    return data.records;
  } catch (e: any) {
    if (e?.response?.status !== 404) throw e;
    const lists = await Promise.all(
      vehicleIds.map((id) =>
        apiClient
          .get<{ records: any[] }>(`/vehicles/${id}/records`)
          .then((r) => r.data.records.map((x) => ({ ...x, vehicleId: id }) as MaintenanceRecord))
      )
    );
    return lists.flat();
  }
});

export const fetchRecords = createAsyncThunk('maintenance/fetch', async (vehicleId: string) => {
  const { data } = await apiClient.get<{ records: any[] }>(`/vehicles/${vehicleId}/records`);
  return data.records.map((r) => ({ ...r, vehicleId })) as MaintenanceRecord[];
});

export const createRecord = createAsyncThunk(
  'maintenance/create',
  async ({ vehicleId, ...payload }: MaintenanceRecordPayload & { vehicleId: string }) => {
    const { data } = await apiClient.post<{ record: any }>(`/vehicles/${vehicleId}/records`, payload);
    return { ...data.record, vehicleId } as MaintenanceRecord;
  }
);

export const updateRecord = createAsyncThunk(
  'maintenance/update',
  async ({ vehicleId, id, ...payload }: MaintenanceRecordPayload & { vehicleId: string; id: string }) => {
    const { data } = await apiClient.patch<{ record: any }>(`/vehicles/${vehicleId}/records/${id}`, payload);
    return { ...data.record, vehicleId } as MaintenanceRecord;
  }
);

export const deleteRecord = createAsyncThunk(
  'maintenance/delete',
  async ({ vehicleId, id }: { vehicleId: string; id: string }) => {
    await apiClient.delete(`/vehicles/${vehicleId}/records/${id}`);
    return id;
  }
);

const maintenanceSlice = createSlice({
  name: 'maintenance',
  initialState,
  reducers: {
    // Local-only mutations for guest mode, which has no backend account to persist against.
    addRecordLocal(state, action: PayloadAction<MaintenanceRecord>) {
      state.records.unshift(action.payload);
    },
    removeRecordLocal(state, action: PayloadAction<string>) {
      state.records = state.records.filter((r) => r.id !== action.payload);
    },
    removeRecordsForVehicleLocal(state, action: PayloadAction<string>) {
      state.records = state.records.filter((r) => r.vehicleId !== action.payload);
    },
    setRecords(state, action: PayloadAction<MaintenanceRecord[]>) {
      state.records = action.payload;
      state.allStatus = 'ready';
    },
    clearRecords() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(scanSaved, (state, { payload }) => {
      const item = payload.record;
      if (!item) return;
      const i = state.records.findIndex(row => row.id === item.id);
      if (i === -1) state.records.unshift(item);
      else state.records[i] = item;
    });
    builder
      .addCase(fetchAllRecords.pending, (state) => {
        state.allStatus = 'loading';
      })
      .addCase(fetchAllRecords.fulfilled, (state, action) => {
        state.allStatus = 'ready';
        state.records = action.payload;
      })
      .addCase(fetchAllRecords.rejected, (state, action) => {
        state.allStatus = statusFromError(action.error);
      })
      .addCase(fetchRecords.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchRecords.fulfilled, (state, action) => {
        state.status = 'idle';
        const vehicleId = action.meta.arg;
        state.records = state.records.filter((r) => r.vehicleId !== vehicleId).concat(action.payload);
      })
      .addCase(fetchRecords.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message || 'Failed to load records';
      })
      .addCase(createRecord.fulfilled, (state, action) => {
        state.records.unshift(action.payload);
      })
      .addCase(updateRecord.fulfilled, (state, action) => {
        const idx = state.records.findIndex((r) => r.id === action.payload.id);
        if (idx !== -1) state.records[idx] = action.payload;
      })
      .addCase(deleteRecord.fulfilled, (state, action) => {
        state.records = state.records.filter((r) => r.id !== action.payload);
      });
  },
});

export const { addRecordLocal, removeRecordLocal, removeRecordsForVehicleLocal, setRecords, clearRecords } =
  maintenanceSlice.actions;
export default maintenanceSlice.reducer;
