// Captures the last uncaught server error so server.ts can log it when h3
// swallows an in-handler throw into a generic 500 response.

let lastError: unknown;

export function captureError(error: unknown) {
  lastError = error;
}

export function consumeLastCapturedError(): unknown {
  const e = lastError;
  lastError = undefined;
  return e;
}

if (typeof process !== "undefined" && typeof process.on === "function") {
  process.on("unhandledRejection", (reason) => captureError(reason));
  process.on("uncaughtException", (err) => captureError(err));
}
