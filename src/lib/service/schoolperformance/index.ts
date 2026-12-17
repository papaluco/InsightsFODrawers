/* eslint-disable @typescript-eslint/no-unused-vars */
// PROTOTYPE STAND-IN for production src/lib/service/schoolperformance/index.ts. Do NOT copy back.
import { fake } from '../../../fixtures/fakeBackend';
export type SchoolPerformanceRequest = Record<string, unknown>;
export const getSchoolPerformance = (..._a: unknown[]) => fake.schoolPerformance();
export const getSchoolPerformanceMultiSelect = (..._a: unknown[]) => fake.schoolPerformance();
