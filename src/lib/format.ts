/** "2026-10-30 23:20" in Taipei time (DB timestamps are UTC wall-clock, JS Dates are real instants). */
export const taipeiDateTime = (d: Date) => d.toLocaleString("sv-SE", { timeZone: "Asia/Taipei" }).slice(0, 16);
