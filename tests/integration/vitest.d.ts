import "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrls: { superuser: string; migrator: string; app: string };
  }
}
