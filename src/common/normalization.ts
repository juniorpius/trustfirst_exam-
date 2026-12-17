import { Transform } from "class-transformer";

export const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  );
export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export const normalizeUsername = (value: string) =>
  value.trim().replace(/^@+/, "").toLowerCase();
