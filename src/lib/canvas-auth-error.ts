/** Sync errors that mean the Canvas token stopped working (expired, revoked
 * or wrong), as opposed to Canvas being slow or down. */
export const CANVAS_AUTH_ERROR = /401|403|invalid.*token|token.*(invalid|expired|revoked)|unauthori[sz]ed|expired|access token|reconnect/i;
