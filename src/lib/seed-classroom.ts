/**
 * AGNI — seed the 3 inbuilt courses on first run.
 * Called lazily by /api/classroom when no seeded courses exist.
 */

import { db } from "@/lib/db";

interface SeedLesson {
  title: string;
  body: string;
}
interface SeedCourse {
  title: string;
  subject: string;
  description: string;
  lessons: SeedLesson[];
  assignments: Array<{ title: string; prompt: string; points: number }>;
}

const SEED: SeedCourse[] = [
  {
    title: "Fractions, Decimals & Percentages",
    subject: "Math",
    description:
      "Understand how fractions, decimals and percentages describe the same quantities, and convert between them confidently.",
    lessons: [
      {
        title: "What is a fraction?",
        body:
          "A **fraction** names a part of a whole. It has two numbers: the *numerator* (how many parts you have) and the *denominator* (how many equal parts the whole is split into).\n\nFor example, in `3/4`, the whole is split into 4 equal parts and you have 3 of them.\n\n**Key idea:** the denominator can never be zero — you cannot split a whole into zero parts.",
      },
      {
        title: "Equivalent fractions",
        body:
          "Two fractions are **equivalent** if they name the same amount. Multiply or divide both numbers by the same value:\n\n`1/2 = 2/4 = 3/6 = 50/100`\n\nThis is why `1/2`, `0.5` and `50%` all mean the same quantity.",
      },
      {
        title: "Fractions to decimals & percentages",
        body:
          "To turn a fraction into a **decimal**, divide the numerator by the denominator: `3/4 = 0.75`.\n\nTo turn a decimal into a **percentage**, multiply by 100: `0.75 × 100 = 75%`.\n\nSo `3/4 = 0.75 = 75%` — three ways to write one quantity.",
      },
    ],
    assignments: [
      {
        title: "Convert 5/8 to a decimal and a percentage",
        prompt: "Show your working. Round the decimal to 3 places.",
        points: 100,
      },
    ],
  },
  {
    title: "Plants, Light & Photosynthesis",
    subject: "Science",
    description:
      "How plants capture light energy and convert it into chemical energy stored as sugar — the foundation of nearly all life.",
    lessons: [
      {
        title: "What plants need",
        body:
          "Plants make their own food through **photosynthesis**. They need three inputs from their environment:\n\n- **Light** (usually from the sun)\n- **Water** (absorbed through roots)\n- **Carbon dioxide** (taken in through leaf pores called *stomata*)\n\nA green pigment called **chlorophyll** captures the light.",
      },
      {
        title: "The two stages",
        body:
          "Photosynthesis happens in two stages inside the chloroplasts:\n\n1. **Light reactions** — chlorophyll splits water, releasing **oxygen** as a by-product and storing energy.\n2. **Calvin cycle** — that stored energy is used to build **glucose** (sugar) from carbon dioxide.\n\nThe overall word equation: `carbon dioxide + water → glucose + oxygen` (using light).",
      },
      {
        title: "Why it matters",
        body:
          "Photosynthesis is the start of nearly every food chain. Plants store energy as sugar; animals get that energy by eating plants (or other animals). The oxygen we breathe is a by-product of the light reactions.\n\nWithout photosynthesis, there would be no food and no oxygen — so no animals, including us.",
      },
    ],
    assignments: [
      {
        title: "Write the word equation for photosynthesis",
        prompt: "Name the inputs and outputs, and state which stage makes the oxygen.",
        points: 100,
      },
    ],
  },
  {
    title: "Reading Circles: Stories & Meaning",
    subject: "Language",
    description:
      "Read a short story closely and discuss what the author is really saying — beyond the surface plot.",
    lessons: [
      {
        title: "Reading closely",
        body:
          "**Close reading** means slowing down and noticing choices the author made: which words, which details, what is *left out*.\n\nAsk three questions as you read:\n\n1. What is happening on the surface?\n2. What might the author want me to feel or notice?\n3. Which words or images repeat — and why?",
      },
      {
        title: "Theme vs topic",
        body:
          "The **topic** is what a story is *about* (e.g. a lost dog). The **theme** is the bigger idea the story explores (e.g. *belonging*, *loss*, *courage*).\n\nOne story can hold several themes. Your reading circle should share the themes you each noticed and find evidence in the text.",
      },
      {
        title: "Discussing in a circle",
        body:
          "In a reading circle, each person brings one passage they found important and explains *why*. Others respond with evidence from the text — agree, extend, or respectfully challenge.\n\nGood discussion moves from **'I think…'** to **'The text says…'** — always grounding claims in what the author wrote.",
      },
    ],
    assignments: [
      {
        title: "Pick a short story and name one theme with evidence",
        prompt: "Quote one sentence from the story that supports your theme.",
        points: 100,
      },
    ],
  },
];

/** Seed the inbuilt classroom courses against a system author. Idempotent. */
export async function seedClassroomIfNeeded(systemUserId: string): Promise<void> {
  const existing = await db.classCourse.count({ where: { seeded: true } });
  if (existing > 0) return;
  for (const c of SEED) {
    const course = await db.classCourse.create({
      data: {
        authorId: systemUserId,
        title: c.title,
        subject: c.subject,
        description: c.description,
        seeded: true,
      },
    });
    for (let i = 0; i < c.lessons.length; i++) {
      await db.classLesson.create({
        data: { courseId: course.id, title: c.lessons[i].title, body: c.lessons[i].body, order: i },
      });
    }
    for (const a of c.assignments) {
      await db.assignment.create({ data: { courseId: course.id, ...a } });
    }
  }
}
