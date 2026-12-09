import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import apiClient from '@/api/client';
import { Expense, ExpensePayload } from '@/types/expense';
import { LoadStatus, statusFromError } from '../loadStatus';

interface ExpensesState {
  expenses: Expense[];
  status: LoadStatus;
}

const initialState: ExpensesState = { expenses: [], status: 'idle' };

export const fetchExpenses = createAsyncThunk('expenses/fetchAll', async () => {
  const { data } = await apiClient.get<{ expenses: Expense[] }>('/expenses');
  return data.expenses;
});

export const createExpense = createAsyncThunk(
  'expenses/create',
  async ({ vehicleId, ...payload }: ExpensePayload & { vehicleId: string }) => {
    const { data } = await apiClient.post<{ expense: Expense }>(`/vehicles/${vehicleId}/expenses`, payload);
    return data.expense;
  }
);

export const deleteExpense = createAsyncThunk(
  'expenses/delete',
  async ({ vehicleId, id }: { vehicleId: string; id: string }) => {
    await apiClient.delete(`/vehicles/${vehicleId}/expenses/${id}`);
    return id;
  }
);

const slice = createSlice({
  name: 'expenses',
  initialState,
  reducers: {
    addExpenseLocal(state, action: PayloadAction<Expense>) {
      state.expenses.unshift(action.payload);
    },
    removeExpenseLocal(state, action: PayloadAction<string>) {
      state.expenses = state.expenses.filter((e) => e.id !== action.payload);
    },
    removeExpensesForVehicleLocal(state, action: PayloadAction<string>) {
      state.expenses = state.expenses.filter((e) => e.vehicleId !== action.payload);
    },
    setExpenses(state, action: PayloadAction<Expense[]>) {
      state.expenses = action.payload;
      state.status = 'ready';
    },
    clearExpenses() {
      return initialState;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchExpenses.pending, (s) => {
      s.status = 'loading';
    })
      .addCase(fetchExpenses.fulfilled, (s, a) => {
        s.expenses = a.payload;
        s.status = 'ready';
      })
      .addCase(fetchExpenses.rejected, (s, a) => {
        s.status = statusFromError(a.error);
      })
      .addCase(createExpense.fulfilled, (s, a) => {
        s.expenses.unshift(a.payload);
      })
      .addCase(deleteExpense.fulfilled, (s, a) => {
        s.expenses = s.expenses.filter((e) => e.id !== a.payload);
      });
  },
});

export const { addExpenseLocal, removeExpenseLocal, removeExpensesForVehicleLocal, setExpenses, clearExpenses } =
  slice.actions;
export default slice.reducer;
