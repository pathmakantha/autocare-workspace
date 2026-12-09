export type ExpenseCategory = 'FUEL' | 'INSURANCE' | 'LICENCE' | 'REPAIR' | 'PARKING' | 'WASH' | 'OTHER';
export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['FUEL', 'INSURANCE', 'LICENCE', 'REPAIR', 'PARKING', 'WASH', 'OTHER'];

export interface Expense {
  id: string;
  vehicleId: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  title: string | null;
  notes: string | null;
  createdAt: string;
}

export type ExpensePayload = Omit<Expense, 'id' | 'vehicleId' | 'createdAt'>;
