export type Search = { airport: string; arrival: string; departure: string };
export const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;
export const tomorrow = () => new Date(Date.now() + 864e5).toLocaleDateString("sv-SE");
