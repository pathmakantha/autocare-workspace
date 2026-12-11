export interface Vehicle {
  id: string;
  locked?: boolean;
  name: string;
  registrationNumber: string;
  vehicleType: string;
  brand: string;
  model: string;
  year: number;
  mileage: number; // current odometer reading, km
  fuelType?: string | null; // PETROL | DIESEL | HYBRID | ELECTRIC | OTHER
  licenseExpiry: string; // YYYY-MM-DD
  insuranceExpiry: string; // YYYY-MM-DD
  emissionTestExpiry: string; // YYYY-MM-DD
  serviceReminderDate: string; // YYYY-MM-DD
  /** Optional photo, a small image data URI. Set through its own endpoint, never in PATCH. */
  photo?: string | null;
}

export type VehiclePayload = Omit<Vehicle, 'id' | 'locked'>;


export type VehicleFormData = {
  name: string;
  registrationNumber: string;
  vehicleType: string;
  brand: string;
  model: string;
  year: string;
  mileage: string;
  licenseExpiry: string;
  insuranceExpiry: string;
  emissionTestExpiry: string;
  serviceReminderDate: string;
};
