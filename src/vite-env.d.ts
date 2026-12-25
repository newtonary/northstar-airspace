/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** Optional address of the deployed relay in worker/. Public, not a secret. */
  readonly VITE_RELAY_URL?: string
  /** Folder that the scheduled snapshot workflow writes to. */
  readonly VITE_SNAPSHOT_URL?: string
  /** Optional address of an insight service; see src/lib/insights.ts. */
  readonly VITE_INSIGHT_URL?: string
}
declare module '*.md?raw' { const s: string; export default s }
