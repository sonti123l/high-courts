/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The backend's address, e.g. http://localhost:4000. The only frontend setting. */
  readonly VITE_API_BASE_URL?: string;
  /** Backend address used only under `pnpm dev`, e.g. http://localhost:3001. Falls back to VITE_API_BASE_URL. */
  readonly VITE_LOCAL_API_BASE_URL?: string;
}
