import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateAiReply } from "./ai-core.server";

const ChatMsgSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(8000),
});

const InputSchema = z.object({
  prompt: z.string().min(1).max(8000),
  modeId: z.string().uuid().optional(),
  history: z.array(ChatMsgSchema).max(40).optional(),
  imageDataUrl: z.string().max(8_000_000).optional(), // base64 data URL
  imageDataUrls: z.array(z.string().max(8_000_000)).max(6).optional(),
});

export const sendMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => InputSchema.parse(data))
  .handler(async ({ data }) => {
    const allImages = (data.imageDataUrls && data.imageDataUrls.length
      ? data.imageDataUrls
      : data.imageDataUrl ? [data.imageDataUrl] : []);
    return generateAiReply({
      prompt: data.prompt,
      modeId: data.modeId,
      history: data.history,
      imageDataUrls: allImages,
    });
  });
