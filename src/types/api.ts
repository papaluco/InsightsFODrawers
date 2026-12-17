
export interface Validation {
  Field: string;
  Description: string;
  Code: string;
}


export interface ExceptionData {
  Id: string | null;
  ConstraintId: string | null;
  Entity: string | null;
  EndUserMessage: string;
  Resource: string | null;
  Validations: Validation[];
}

export interface ExceptionDetails {
  ReferenceId: string;
  ExceptionData: ExceptionData;
}

export type ApiResponse<T> = {
  StatusCode: number;
  PayLoad?: T;
  ExceptionDetails?: ExceptionDetails;
};

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Overrides BASE_URL for endpoints hosted on other microservices (e.g. UserManagement, Administration). */
  baseUrl?: string;
  /**
   * Aborts the request when the caller no longer needs it — e.g. a filter
   * changed while a listing was still in flight. Optional; callers that don't
   * pass one behave exactly as before.
   */
  signal?: AbortSignal;
};
