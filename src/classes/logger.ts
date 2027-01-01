import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  transport: {
    targets: [
      { target: "pino-pretty", level: "warn", options: { colorize: true } },
      { target: "pino/file", level: "debug", options: { destination: "logs/bot.log", mkdir: true } },
    ]
  }
})