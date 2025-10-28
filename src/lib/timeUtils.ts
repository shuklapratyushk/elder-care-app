/**
 * Converts decimal hours to "Xh Ym" format
 * @param decimalHours - Duration in decimal hours (e.g., 1.5, 2.83)
 * @returns Formatted string like "1h 30m" or "2h 50m"
 */
export const formatDuration = (decimalHours: number): string => {
  const hours = Math.floor(decimalHours);
  const minutes = Math.round((decimalHours - hours) * 60);
  
  if (hours === 0) {
    return `${minutes}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
};

/**
 * Converts hours and minutes to decimal hours for storage
 * @param hours - Whole hours (0-5)
 * @param minutes - Minutes (0-50 in steps of 10)
 * @returns Decimal hours (e.g., 1.5, 2.83)
 */
export const hoursMinutesToDecimal = (hours: number, minutes: number): number => {
  return hours + (minutes / 60);
};
