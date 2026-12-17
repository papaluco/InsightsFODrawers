// PROTOTYPE STAND-IN for production src/lib/service/dashboard/mplh.ts. Do NOT copy back.
/* eslint-disable @typescript-eslint/no-unused-vars */
import { fake } from '../../../fixtures/fakeBackend';
export const getMplh = (..._a: unknown[]) => fake.mplhRegion();
export const getMplhMultiSelect = (..._a: unknown[]) => fake.mplhRegion();
export const getMplhDetails = (...a: unknown[]) => fake.mplhDetails(Boolean((a[0] as { siteId?: number } | undefined)?.siteId));
