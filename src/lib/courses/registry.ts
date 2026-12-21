import type { CourseDefinition } from "./course-definition";
import { irgpDefinition } from "./irgp";
import { mtoReadinessDefinition } from "./mto-readiness";

const DEFINITIONS: Record<string, CourseDefinition> = {
  "mto-readiness": mtoReadinessDefinition,
  mto: mtoReadinessDefinition,
  irgp: irgpDefinition,
};

export function getCourseDefinition(slug: string): CourseDefinition | undefined {
  return DEFINITIONS[slug];
}
