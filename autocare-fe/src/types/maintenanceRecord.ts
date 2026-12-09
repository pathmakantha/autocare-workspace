export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  serviceType: string;
  serviceDate: string; // YYYY-MM-DD
  mileage: number;
  cost: number;
  notes?: string;
  garageName?: string | null;
  /** OIL_CHANGE | TYRES | BRAKES | BATTERY | FULL_SERVICE | REPAIR | AC | WASH | OTHER */
  categories?: string[];
}

export type MaintenanceRecordPayload = Omit<MaintenanceRecord, 'id' | 'vehicleId'>;
