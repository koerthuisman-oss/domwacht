import { createCsrfMiddleware, createStart } from "@tanstack/react-start";

// server functions only take requests that come from the app itself
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware],
}));
