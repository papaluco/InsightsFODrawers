// PROTOTYPE STAND-IN for production src/lib/service/dashboard/enp.ts. Do NOT copy back.
/* eslint-disable @typescript-eslint/no-unused-vars */
import { fake } from '../../../fixtures/fakeBackend';
export const getEnp = (..._a: unknown[]) => fake.enpRegion();
export const getEnpMultiSelect = (..._a: unknown[]) => fake.enpRegion();
export const getEnpDetail = (..._a: unknown[]) => fake.enpDetails();
