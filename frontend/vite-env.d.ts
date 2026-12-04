/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The backend's address, e.g. http://localhost:4000. The only frontend setting. */
  readonly VITE_API_BASE_URL?: string;
}
