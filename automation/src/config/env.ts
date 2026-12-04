import "dotenv/config";

/** Reads a value from automation/.env (or the real environment). */
export function env(key: string): string | undefined {
    const value = process.env[key]?.trim();
    return value ? value : undefined;
}

export const config = {
    port: Number(env("PORT") ?? 4000),
    /** Origins allowed to call the API (comma-separated in .env). */
    frontendOrigins: (env("FRONTEND_ORIGIN") ?? "http://localhost:3000").split(",")
        .map((o) => o.trim().replace(/\/+$/, ""))
        .filter(Boolean),
};
