export const mentorShowcaseLayouts = [
  { id: "current", label: "1. Refined Carousel" },
  { id: "industry", label: "2. Industry Spotlight" },
  { id: "editorial", label: "3. Editorial Roster" },
  { id: "spotlight-roster", label: "4. Spotlight Roster" },
] as const;

export type MentorShowcaseLayout = (typeof mentorShowcaseLayouts)[number]["id"];

export const defaultMentorShowcaseLayout: MentorShowcaseLayout = "current";

export const mentorShowcaseCopy = {
  preview: "Compare mentor designs",
  featured: "Mentor spotlight",
  browse: "Browse mentors",
  choose: "Choose a mentor to spotlight",
  previousMentors: "Scroll to previous mentors",
  nextMentors: "Scroll to more mentors",
  view: "View profile",
  viewFor: (name: string) => `View profile for ${name}`,
  results: (count: number) => `${count} ${count === 1 ? "mentor" : "mentors"}`,
};
