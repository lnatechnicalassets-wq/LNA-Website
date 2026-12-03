import { z } from "zod";
import content from "../../../content/site/loading.json";

export const loadingContent = z
  .object({
    logo: z.string().startsWith("/images/brand/"),
    opening: z.string().min(1),
    page: z.string().min(1),
    enrollment: z.string().min(1),
    program: z.string().min(1),
    admin: z.string().min(1),
    slow: z.string().min(1),
    partners: z.string().min(1),
    courses: z.string().min(1),
    mentors: z.string().min(1),
    stories: z.string().min(1),
  })
  .parse(content);
