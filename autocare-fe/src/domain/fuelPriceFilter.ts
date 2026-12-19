/** CPC and fallback price labels use English fuel grade names. */
export function matchesVehicleFuel(name: string, fuelType?: string | null): boolean {
  const petrol = /petrol|gasoline/i.test(name);
  const diesel = /diesel/i.test(name);
  if (!fuelType) return petrol || diesel;
  if (fuelType === 'DIESEL') return diesel;
  return (fuelType === 'PETROL' || fuelType === 'HYBRID') && petrol;
}
