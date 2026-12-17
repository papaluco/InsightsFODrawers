// PROTOTYPE STAND-IN for production src/lib/service/dashboard/pna.ts. Do NOT copy back.
/* eslint-disable @typescript-eslint/no-unused-vars */
import { fake } from '../../../fixtures/fakeBackend';
export const getPna = (..._a: unknown[]) => fake.pnaRegion();
export const getPnaMultiSelect = (..._a: unknown[]) => fake.pnaRegion();
export const getPnaDetail = (..._a: unknown[]) => fake.pnaDetails();
