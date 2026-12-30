import { scanSaved } from '../scanSaved';
import { isAxiosError } from 'axios';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import apiClient from '@/api/client';
import type { AttachmentPolicy } from '@/domain/attachments';
import { Vehicle, VehiclePayload } from '@/types/vehicle';

interface VehicleState {
  vehicles: Vehicle[];
  accountPlan: 'free' | 'family';
  planTier: 'free' | 'home' | 'homePlus';
  vehicleLimit: number;
  planLimits: { free: number; home: number; homePlus: number };
  homePlusUntil: string | null;
  proUntil: string | null;
  attachmentPolicy: AttachmentPolicy | null;
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
  /** True once a fetch has finished (or data was set), so empty means really empty. */
  loaded: boolean;
  ownedSharedVehicleIds: string[];
}

const initialState: VehicleState = {
  vehicles: [],
  accountPlan: 'free',
  planTier: 'free',
  vehicleLimit: 1,
  planLimits: { free: 1, home: 3, homePlus: 10 },
  homePlusUntil: null,
  proUntil: null,
  attachmentPolicy: null,
  status: 'idle',
  error: null,
  loaded: false,
  ownedSharedVehicleIds: [],
};

function normalize(raw: any): Vehicle {
  return {
    ...raw,
    licenseExpiry: raw.licenseExpiry ?? '',
    insuranceExpiry: raw.insuranceExpiry ?? '',
    emissionTestExpiry: raw.emissionTestExpiry ?? '',
    serviceReminderDate: raw.serviceReminderDate ?? '',
  };
}

export const fetchVehicles = createAsyncThunk('vehicles/fetch', async () => {
  const { data } = await apiClient.get<{ vehicles: Vehicle[]; plan?: 'family' | 'free'; planTier?: VehicleState['planTier']; vehicleLimit?: number; planLimits?: VehicleState['planLimits']; homePlusUntil?: string | null; proUntil?: string | null; attachmentPolicy?: AttachmentPolicy }>('/vehicles');
  return { vehicles: data.vehicles.map(normalize), plan: data.plan ?? 'free', planTier: data.planTier ?? (data.plan === 'family' ? 'home' : 'free'), vehicleLimit: data.vehicleLimit ?? (data.plan === 'family' ? 3 : 1), planLimits: data.planLimits ?? initialState.planLimits, homePlusUntil: data.homePlusUntil ?? null, proUntil: data.proUntil ?? null, attachmentPolicy: data.attachmentPolicy ?? null };
});

export const createVehicle = createAsyncThunk<Vehicle, VehiclePayload, { rejectValue: { code: 'VEHICLE_LIMIT' } }>(
  'vehicles/create',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post<{ vehicle: Vehicle }>('/vehicles', payload);
      return normalize(data.vehicle);
    } catch (error) {
      if (isAxiosError(error) && error.response?.data?.code === 'VEHICLE_LIMIT') {
        return rejectWithValue({ code: 'VEHICLE_LIMIT' });
      }
      throw error;
    }
  }
);

export const updateVehicle = createAsyncThunk(
  'vehicles/update',
  async ({ id, ...payload }: VehiclePayload & { id: string }) => {
    const { data } = await apiClient.patch<{ vehicle: any }>(`/vehicles/${id}`, payload);
    return normalize(data.vehicle);
  }
);

export const setVehiclePhoto = createAsyncThunk(
  'vehicles/photo',
  async ({ id, photo }: { id: string; photo: string | null }) => {
    const { data } = photo
      ? await apiClient.post<{ vehicle: any }>(`/vehicles/${id}/photo`, { photo })
      : await apiClient.delete<{ vehicle: any }>(`/vehicles/${id}/photo`);
    return normalize(data.vehicle);
  }
);

export const deleteVehicle = createAsyncThunk('vehicles/delete', async (id: string) => {
  await apiClient.delete(`/vehicles/${id}`);
  return id;
});

const vehicleSlice = createSlice({
  name: 'vehicles',
  initialState,
  reducers: {
    // Local-only mutations for guest mode, which has no backend account to persist against.
    addVehicleLocal(state, action: PayloadAction<Vehicle>) {
      state.vehicles.unshift(action.payload);
    },
    updateVehicleLocal(state, action: PayloadAction<Vehicle>) {
      const idx = state.vehicles.findIndex((v) => v.id === action.payload.id);
      if (idx !== -1) state.vehicles[idx] = action.payload;
    },
    removeVehicleLocal(state, action: PayloadAction<string>) {
      state.vehicles = state.vehicles.filter((v) => v.id !== action.payload);
    },
    setVehicles(state, action: PayloadAction<Vehicle[]>) {
      state.vehicles = action.payload;
      state.loaded = true;
    },
    setOwnedSharedVehicleIds(state, action: PayloadAction<string[]>) {
      state.ownedSharedVehicleIds = action.payload;
    },
    setOwnedVehicleShareStatus(state, action: PayloadAction<{ vehicleId: string; shared: boolean }>) {
      const { vehicleId, shared } = action.payload;
      const ids = state.ownedSharedVehicleIds;
      if (shared && !ids.includes(vehicleId)) ids.push(vehicleId);
      if (!shared) state.ownedSharedVehicleIds = ids.filter((id) => id !== vehicleId);
    },
    clearVehicles(state) {
      state.ownedSharedVehicleIds = [];
      state.vehicles = [];
      state.accountPlan = 'free';
      state.planTier = 'free';
      state.vehicleLimit = 1;
      state.planLimits = initialState.planLimits;
      state.homePlusUntil = null;
      state.proUntil = null;
      state.attachmentPolicy = null;
      state.status = 'idle';
      state.error = null;
      state.loaded = false;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(scanSaved, (state, { payload }) => {
      const item = payload.vehicle;
      if (!item) return;
      const i = state.vehicles.findIndex(row => row.id === item.id);
      if (i === -1) state.vehicles.unshift(item);
      else state.vehicles[i] = item;
    });
    builder
      .addCase(fetchVehicles.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchVehicles.fulfilled, (state, action) => {
        state.status = 'idle';
        state.loaded = true;
        state.vehicles = action.payload.vehicles;
        state.accountPlan = action.payload.plan;
        state.planTier = action.payload.planTier;
        state.vehicleLimit = action.payload.vehicleLimit;
        state.planLimits = action.payload.planLimits;
        state.homePlusUntil = action.payload.homePlusUntil;
        state.proUntil = action.payload.proUntil;
        state.attachmentPolicy = action.payload.attachmentPolicy;
      })
      .addCase(fetchVehicles.rejected, (state, action) => {
        state.status = 'failed';
        state.loaded = true;
        state.error = action.error.message || 'Failed to load vehicles';
      })
      .addCase(createVehicle.fulfilled, (state, action) => {
        state.vehicles.unshift(action.payload);
      })
      .addCase(updateVehicle.fulfilled, (state, action) => {
        const idx = state.vehicles.findIndex((v) => v.id === action.payload.id);
        if (idx !== -1) state.vehicles[idx] = action.payload;
      })
      .addCase(setVehiclePhoto.fulfilled, (state, action) => {
        const idx = state.vehicles.findIndex((v) => v.id === action.payload.id);
        if (idx !== -1) state.vehicles[idx] = action.payload;
      })
      .addCase(deleteVehicle.fulfilled, (state, action) => {
        state.vehicles = state.vehicles.filter((v) => v.id !== action.payload);
      });
  },
});

export const { addVehicleLocal, updateVehicleLocal, removeVehicleLocal, setVehicles, clearVehicles, setOwnedSharedVehicleIds, setOwnedVehicleShareStatus } =
  vehicleSlice.actions;
export default vehicleSlice.reducer;
