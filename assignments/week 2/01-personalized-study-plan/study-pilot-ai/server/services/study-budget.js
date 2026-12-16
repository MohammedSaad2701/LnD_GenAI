const millisecondsPerDay = 86_400_000;
const maximumDays = 30;

export function calculateStudyBudget({ deadline, hoursPerDay }, now = new Date()) {
  if (!(deadline instanceof Date) || !Number.isFinite(deadline.getTime())) {
    throw new RangeError('The goal must have a valid deadline.');
  }
  if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0) {
    throw new RangeError('Daily study hours must be a positive number.');
  }

  const today = new Date(now).setUTCHours(0, 0, 0, 0);
  const finalDay = new Date(deadline).setUTCHours(0, 0, 0, 0);
  const days = (finalDay - today) / millisecondsPerDay + 1;

  if (days < 1) {
    throw new RangeError('The goal deadline has passed.');
  }
  if (days > maximumDays) {
    throw new RangeError('A study plan can cover at most 30 calendar days.');
  }

  return { days, availableHours: days * hoursPerDay };
}
