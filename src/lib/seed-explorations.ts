/**
 * AGNI — interactive explorations (seed data).
 *
 * Each exploration is a state graph ported to the AGNI engine from
 * the exploration model: cards linked by answer rules, with
 * feedback, tagged misconceptions, progressive hints, solutions and
 * checkpoints. Authored for the existing seed lessons.
 */

import { ExplorationDoc } from "@/lib/types";

// ─── mth-ch1-l2 · Rational vs Irrational Numbers ───────────────────────────

const rationalVsIrrational: ExplorationDoc = {
  version: 1,
  initState: "intro",
  states: {
    intro: {
      name: "intro",
      isCheckpoint: true,
      content: `## A number that broke a brotherhood

Around 2500 years ago, the Pythagoreans believed **every** number could be written as a fraction — until one of them, Hippasus, examined the diagonal of a unit square.

That diagonal has length **√2**. Try as he might, no fraction p/q could ever equal it. Legend says the brotherhood was so shocked they threw him off a boat!

In this lesson *you* will learn to tell the two families apart — the **rationals** (fractions, terminating or repeating decimals) and the **irrationals** (√2, π, and friends that refuse to repeat).`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: {
          dest: "warmup",
          feedback: "Let's begin. 🔥",
          correct: true,
        },
        hints: [],
      },
    },
    warmup: {
      name: "warmup",
      isCheckpoint: true,
      content: `## Warm-up: spot the rational

Remember the rule: a number is **rational** exactly when it can be written as a fraction of two integers — which means its decimal expansion either **terminates** or **repeats in a block**.

Which of these is a rational number?`,
      interaction: {
        id: "MultipleChoiceInput",
        choices: [
          "0.75",
          "√2",
          "π",
          "0.101001000100001… (the 1s keep spreading further apart)",
        ],
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 0 }],
            outcome: {
              dest: "fraction-practice",
              feedback:
                "**Correct!** 0.75 = 3/4 — a terminating decimal, so it is rational. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "warmup",
              feedback:
                "Not quite — **√2 ≈ 1.41421356…** never terminates and never falls into a repeating block, so it cannot be a fraction. That's exactly what makes it irrational.",
              correct: false,
            },
            misconception: "confuses famous irrational with rational",
          },
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "warmup",
              feedback:
                "π is the most famous irrational of all — 3.14159265… with no repeating block ever. Try again!",
              correct: false,
            },
            misconception: "assumes π is a fraction like 22/7",
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "warmup",
              feedback:
                "Tricky! The pattern 1-0-1-00-1-000… is *described* by a rule, but the decimal never **repeats a fixed block**, so it is not rational. Pick the one that does settle down.",
              correct: false,
            },
            misconception: "confuses 'has a pattern' with 'repeats a block'",
          },
        ],
        defaultOutcome: {
          dest: "warmup",
          feedback: "Look for the decimal that either **stops** or **repeats**. Try once more.",
          correct: false,
        },
        hints: [
          { content: "Ask each decimal: does it terminate, repeat, or do neither?" },
          { content: "Only one of the four either stops or repeats a block." },
        ],
        solution: {
          answer: "0.75",
          explanation: "0.75 stops after two digits — it equals 3/4, so it is rational.",
        },
      },
    },
    "fraction-practice": {
      name: "fraction-practice",
      isCheckpoint: true,
      content: `## Simplest form

A fraction is in **simplest form** (lowest terms) when the numerator and denominator share no common factor except 1.

The fraction **6/8** is rational, of course — but it is *not* in simplest form.

Write the same fraction in its simplest form.`,
      interaction: {
        id: "FractionInput",
        placeholder: "numerator / denominator",
        answerGroups: [
          {
            rules: [
              { ruleType: "IsExactlyEqualTo", input: { num: 3, den: 4 } },
              { ruleType: "IsEquivalentTo", input: { num: 3, den: 4 } },
            ],
            outcome: {
              dest: "classify-root2",
              feedback:
                "**3/4** — correct! Divide top and bottom by the common factor 2 and 6/8 reduces to 3/4. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "IsExactlyEqualTo", input: { num: 6, den: 8 } }],
            outcome: {
              dest: "fraction-practice",
              feedback:
                "6/8 is the *same value*, but you haven't simplified it — find the biggest number that divides both 6 and 8, then divide both by it.",
              correct: false,
            },
            misconception: "equivalent value but not simplest form",
          },
        ],
        defaultOutcome: {
          dest: "fraction-practice",
          feedback:
            "That's a different value. Simplify 6/8: what single number divides evenly into both 6 and 8?",
          correct: false,
        },
        hints: [
          { content: "Both 6 and 8 are even — what does that tell you about a common factor?" },
          { content: "6 ÷ 2 = 3 and 8 ÷ 2 = 4." },
        ],
        solution: {
          answer: "3/4",
          explanation: "gcd(6, 8) = 2, so 6/8 = 3/4 in lowest terms.",
        },
      },
    },
    "classify-root2": {
      name: "classify-root2",
      content: `## The decimal that never settles

√2 = **1.41421356237…**

The digits go on forever. The question is: do they ever settle into a **repeating block** the way 0.727272… does?

If they did, √2 would be rational. Hippasus proved they **cannot** — the proof is by contradiction and it's one of the most beautiful in mathematics.

Do the digits of √2 ever repeat in a block? (type **yes** or **no**)`,
      interaction: {
        id: "TextInput",
        placeholder: "yes or no",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: "no" }],
            outcome: {
              dest: "number-line",
              feedback:
                "**No — they never repeat.** That is precisely what makes √2 irrational. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: "yes" }],
            outcome: {
              dest: "classify-root2",
              feedback:
                "If they repeated, √2 would be rational — but it isn't. The expansion of √2 is non-terminating **and** non-repeating. Try again.",
              correct: false,
            },
            misconception: "assumes every infinite decimal repeats eventually",
          },
        ],
        defaultOutcome: {
          dest: "classify-root2",
          feedback: "Type **yes** or **no** — does the decimal expansion of √2 ever repeat a block?",
          correct: false,
        },
        hints: [
          { content: "Rational ⇔ terminating or repeating. Which one is √2?" },
          { content: "√2 is famous precisely because it is neither." },
        ],
        solution: {
          answer: "no",
          explanation:
            "√2 is irrational: its decimal expansion never terminates and never repeats.",
        },
      },
    },
    "number-line": {
      name: "number-line",
      content: `## Trap √10 between two integers

Irrational numbers live on the number line between the tidy integers.

To find where **√10** sits, compare it with perfect squares:

- √9 = 3 (because 3² = 9)
- √16 = 4 (because 4² = 16)
- and 9 < 10 < 16

So 3 < √10 < 4. Type the **smaller** of the two consecutive integers that trap √10.`,
      interaction: {
        id: "NumericInput",
        placeholder: "an integer",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "finish",
              feedback:
                "**3** — correct! Since 3² = 9 < 10 < 16 = 4², we know 3 < √10 < 4, so √10 ≈ 3.16. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 4 }],
            outcome: {
              dest: "number-line",
              feedback:
                "4 is the *upper* trap — √16 = 4, and 10 < 16, so √10 is smaller than 4. Type the smaller integer.",
              correct: false,
            },
            misconception: "rounds to the nearest integer instead of trapping",
          },
        ],
        defaultOutcome: {
          dest: "number-line",
          feedback:
            "Find the two perfect squares closest to 10 — one just below, one just above — and take their square roots.",
          correct: false,
        },
        hints: [
          { content: "Which perfect square is just below 10?" },
          { content: "9 < 10 < 16, so √9 < √10 < √16." },
        ],
        solution: {
          answer: "3",
          explanation: "3² = 9 < 10 < 16 = 4², therefore 3 < √10 < 4.",
        },
      },
    },
    finish: {
      name: "finish",
      isCheckpoint: true,
      content: `## You survived Hippasus' discovery 🎉

You can now:

- **Classify** numbers as rational or irrational by looking at their decimal expansions
- **Simplify** fractions to lowest terms
- **Trap** irrational roots between consecutive integers

**The one-line summary:** *rational = fraction = terminating or repeating decimal; irrational = everything else on the number line.*

The reading version of this lesson has the full contradiction proof that √2 is irrational — worth a look!`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: {
          dest: "END",
          feedback: "Exploration complete — brilliant work! 🔥",
          correct: true,
        },
        hints: [],
      },
    },
  },
};

// ─── mth-ch1-l3 · Decimal Expansions ───────────────────────────────────────

const decimalExpansions: ExplorationDoc = {
  version: 1,
  initState: "intro",
  states: {
    intro: {
      name: "intro",
      isCheckpoint: true,
      content: `## Two kinds of long division

Divide 1 by 8 and the division **stops**: 1 ÷ 8 = 0.125. Done.

Divide 1 by 3 and something strange happens: 1 ÷ 3 = 0.333333… *forever*. The remainder 1 keeps coming back, so the digit 3 keeps coming back.

These are the two personalities of rational numbers — **terminating** and **repeating**. Let's learn to predict which one you'll get *before* you divide.`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: { dest: "terminating", feedback: "Predict, then verify. 🔥", correct: true },
        hints: [],
      },
    },
    terminating: {
      name: "terminating",
      isCheckpoint: true,
      content: `## The secret is in the denominator

A fraction terminates **only if** the denominator (in lowest terms) has no prime factors other than **2 and 5** — the factors of 10.

- 3/8 → 8 = 2³ → terminates: 0.375
- 2/3 → 3 is a foreign factor → repeats: 0.666…
- 5/6 → 6 = 2 × 3 → the 3 ruins it → repeats
- 7/9 → 9 = 3² → repeats: 0.777…

Which of these fractions has a **terminating** decimal expansion?`,
      interaction: {
        id: "MultipleChoiceInput",
        choices: ["3/40", "5/12", "7/15", "4/21"],
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 0 }],
            outcome: {
              dest: "repeat-block",
              feedback:
                "**Correct!** 40 = 2³ × 5 — only 2s and 5s, so 3/40 = 0.075 terminates. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "terminating",
              feedback:
                "12 = 2² × 3 — that factor of 3 means the expansion repeats (5/12 = 0.41666…). Look for a denominator made *only* of 2s and 5s.",
              correct: false,
            },
            misconception: "checks only some prime factors of the denominator",
          },
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "terminating",
              feedback:
                "15 = 3 × 5 — the 3 forces repetition (7/15 = 0.4666…). Find the denominator with *only* 2s and 5s.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "terminating",
              feedback:
                "21 = 3 × 7 — neither 3 nor 7 divides 10, so this repeats. One of the denominators is a product of pure 2s and 5s!",
              correct: false,
            },
          },
        ],
        defaultOutcome: {
          dest: "terminating",
          feedback: "Factor each denominator completely, then look for anything besides 2 and 5.",
          correct: false,
        },
        hints: [
          { content: "Factor each denominator into primes." },
          { content: "40 = 2 × 2 × 2 × 5 — that's only 2s and 5s." },
        ],
        solution: {
          answer: "3/40",
          explanation: "40 = 2³ × 5 contains only the primes 2 and 5, so the expansion terminates.",
        },
      },
    },
    "repeat-block": {
      name: "repeat-block",
      isCheckpoint: true,
      content: `## Repeating blocks and 9s

Here is a beautiful trick. The repeating decimal **0.727272…** can be captured with algebra:

Let x = 0.727272…. Then 100x = 72.7272…, so 99x = 72, which gives x = **72/99**.

The repeating block "72" has a length, and 99 = 10² − 1 matches a **2-digit** block.

How many digits are in the repeating block of 0.727272…?`,
      interaction: {
        id: "NumericInput",
        placeholder: "number of digits",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "convert",
              feedback:
                "**2** — the block is “72”, and indeed 99 = 10² − 1 has exactly two 9s. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "repeat-block",
              feedback:
                "Count the digits that repeat *together*: 7 and 2 always appear as the pair “72”, so the block length isn't 1. Look at “72, 72, 72…”",
              correct: false,
            },
            misconception: "counts distinct digits instead of block length",
          },
        ],
        defaultOutcome: {
          dest: "repeat-block",
          feedback:
            "Write out a few cycles: 0.72 72 72… How many digits are inside one repeating chunk?",
          correct: false,
        },
        hints: [
          { content: "One cycle of the repetition is the block." },
          { content: "The block is the pair “72”." },
        ],
        solution: { answer: "2", explanation: "The repeating block is “72” — two digits." },
      },
    },
    convert: {
      name: "convert",
      content: `## Convert 0.333… to a fraction

Use the same trick. Let x = 0.3333… Then 10x = 3.3333…, so 9x = 3 and x = 3/9.

Now simplify: divide top and bottom by 3.

Type your final answer as a fraction like a/b.`,
      interaction: {
        id: "TextInput",
        placeholder: "a/b",
        answerGroups: [
          {
            rules: [
              { ruleType: "Equals", input: "1/3" },
              { ruleType: "Equals", input: "1 / 3" },
            ],
            outcome: {
              dest: "non-repeating",
              feedback:
                "**1/3** — correct! 0.333… = 3/9 = 1/3, and multiplying back (1 ÷ 3) confirms it. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: "3/9" }],
            outcome: {
              dest: "convert",
              feedback:
                "3/9 is correct but not simplified — divide numerator and denominator by their common factor 3.",
              correct: false,
            },
            misconception: "stops before simplifying",
          },
        ],
        defaultOutcome: {
          dest: "convert",
          feedback:
            "Start from x = 0.333…, compute 9x = 3, so x = 3/9 — then simplify by dividing both by 3.",
          correct: false,
        },
        hints: [
          { content: "9x = 3, so x = 3/9." },
          { content: "3/9 simplifies: divide top and bottom by 3." },
        ],
        solution: { answer: "1/3", explanation: "0.333… = 3/9 = 1/3." },
      },
    },
    "non-repeating": {
      name: "non-repeating",
      content: `## And the ones that do neither?

Some decimals neither terminate nor repeat — like π = 3.14159265… and √2 = 1.41421356….

Which family do they belong to?`,
      interaction: {
        id: "MultipleChoiceInput",
        choices: ["Rational", "Irrational", "Integers", "They don't exist on the number line"],
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "finish",
              feedback:
                "**Irrational** — exactly. Non-terminating AND non-repeating is the signature of the irrationals. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 0 }],
            outcome: {
              dest: "non-repeating",
              feedback:
                "Rational numbers must terminate or repeat — π does neither, so it can't be rational.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "non-repeating",
              feedback: "Integers are whole numbers — π sits between 3 and 4 but isn't one.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "non-repeating",
              feedback:
                "They absolutely exist — every point on the number line is a real number, rational or irrational.",
              correct: false,
            },
          },
        ],
        defaultOutcome: {
          dest: "non-repeating",
          feedback: "Terminating or repeating → rational. Neither → ?",
          correct: false,
        },
        hints: [{ content: "Rational = fraction = terminating or repeating decimal." }],
        solution: { answer: "Irrational", explanation: "Non-terminating, non-repeating ⇒ irrational." },
      },
    },
    finish: {
      name: "finish",
      isCheckpoint: true,
      content: `## You can now read a fraction's future 🔮

- Denominator with **only 2s and 5s** → terminating decimal
- Any other prime in the denominator → **repeating** decimal
- **Repeating** decimals convert back to fractions via the 9s trick
- Neither terminates nor repeats → **irrational**

Next time a fraction stares you down, you already know how its decimal will behave.`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: { dest: "END", feedback: "Exploration complete! 🔥", correct: true },
        hints: [],
      },
    },
  },
};

// ─── sci-ch1-l1 · Describing Motion ────────────────────────────────────────

const describingMotion: ExplorationDoc = {
  version: 1,
  initState: "intro",
  states: {
    intro: {
      name: "intro",
      isCheckpoint: true,
      content: `## The 100-metre question

A sprinter crosses the finish line and the announcer reads the clock: **12 seconds**.

Is she fast? The question makes no sense until we ask *how far* — which is why physicists combine distance and time into **speed**:

$$\\text{speed} = \\frac{\\text{distance}}{\\text{time}}$$

In this exploration you'll compute speeds like a physicist and discover why *distance* and *displacement* are secretly different quantities.`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: { dest: "speed-calc", feedback: "Grab your stopwatch. 🔥", correct: true },
        hints: [],
      },
    },
    "speed-calc": {
      name: "speed-calc",
      isCheckpoint: true,
      content: `## First calculation

A cyclist rides **300 metres** in **60 seconds**.

Use speed = distance ÷ time and type her speed in **metres per second**.`,
      interaction: {
        id: "NumericInput",
        placeholder: "speed in m/s",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 5 }],
            outcome: {
              dest: "speed-calc2",
              feedback:
                "**5 m/s** — correct! 300 ÷ 60 = 5. Notice how the units divide too: metres ÷ seconds = m/s. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 0.2 }],
            outcome: {
              dest: "speed-calc",
              feedback:
                "That's time ÷ distance — you flipped the fraction. Speed is distance ÷ time, so divide 300 by 60.",
              correct: false,
            },
            misconception: "inverts the speed formula",
          },
        ],
        defaultOutcome: {
          dest: "speed-calc",
          feedback: "Divide the distance (300 m) by the time (60 s).",
          correct: false,
        },
        hints: [
          { content: "Speed = distance ÷ time." },
          { content: "300 ÷ 60 = ?" },
        ],
        solution: { answer: "5", explanation: "300 m ÷ 60 s = 5 m/s." },
      },
    },
    "speed-calc2": {
      name: "speed-calc2",
      content: `## Watch the units

The same cyclist now covers **2 kilometres** in **500 seconds**.

Careful — the distance is in kilometres but we want m/s. Convert first: 2 km = 2000 m.

Type her speed in **m/s**.`,
      interaction: {
        id: "NumericInput",
        placeholder: "speed in m/s",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 4 }],
            outcome: {
              dest: "distance-vs-displacement",
              feedback:
                "**4 m/s** — correct! 2000 ÷ 500 = 4. Always convert units *before* dividing. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 0.004 }],
            outcome: {
              dest: "speed-calc2",
              feedback:
                "You divided 2 by 500 without converting km → m. Multiply the distance by 1000 first.",
              correct: false,
            },
            misconception: "mixes km and m",
          },
        ],
        defaultOutcome: {
          dest: "speed-calc2",
          feedback: "Convert 2 km to metres, then divide by 500 s.",
          correct: false,
        },
        hints: [
          { content: "1 km = 1000 m, so 2 km = ?" },
          { content: "2000 m ÷ 500 s = ?" },
        ],
        solution: { answer: "4", explanation: "2 km = 2000 m; 2000 ÷ 500 = 4 m/s." },
      },
    },
    "distance-vs-displacement": {
      name: "distance-vs-displacement",
      isCheckpoint: true,
      content: `## The runner who went nowhere

A runner completes exactly **one full lap** of a 400 m track, finishing where she started.

- **Distance** = total path length = 400 m
- **Displacement** = shortest path from start to finish = **0 m** (start and finish are the same point!)

Which statement is true?`,
      interaction: {
        id: "MultipleChoiceInput",
        choices: [
          "Distance = 400 m, displacement = 0 m",
          "Distance = 0 m, displacement = 400 m",
          "Both distance and displacement are 400 m",
          "Both distance and displacement are 0 m",
        ],
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 0 }],
            outcome: {
              dest: "velocity-direction",
              feedback:
                "**Exactly!** Distance tracks the whole path (400 m); displacement only cares about start → end (0 m). ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "distance-vs-displacement",
              feedback:
                "Swapped! Distance is the *full path* — she definitely ran 400 m. Displacement is the start-to-end arrow, which is zero.",
              correct: false,
            },
            misconception: "swaps distance and displacement",
          },
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "distance-vs-displacement",
              feedback:
                "Displacement can't be 400 m — she ended exactly where she began, so the displacement vector is zero.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "distance-vs-displacement",
              feedback: "She ran a whole lap — distance is definitely not zero!",
              correct: false,
            },
          },
        ],
        defaultOutcome: {
          dest: "distance-vs-displacement",
          feedback: "Distance = how far you travelled. Displacement = start → finish arrow.",
          correct: false,
        },
        hints: [
          { content: "She finished where she started — what does that make the displacement?" },
        ],
        solution: {
          answer: "Distance = 400 m, displacement = 0 m",
          explanation: "Full path is 400 m; start and finish coincide so displacement is zero.",
        },
      },
    },
    "velocity-direction": {
      name: "velocity-direction",
      content: `## Speed vs velocity

We say the runner's speed is 8 m/s. But her **velocity** over a full lap is 0 m/s — because velocity is displacement ÷ time and her displacement was zero!

That's because velocity is a **vector**: it carries a direction.

Does velocity require a direction? (type **yes** or **no**)`,
      interaction: {
        id: "TextInput",
        placeholder: "yes or no",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: "yes" }],
            outcome: {
              dest: "finish",
              feedback:
                "**Yes** — velocity = speed **with direction** (“5 m/s east”). That's why one lap gives speed 8 m/s but velocity 0. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: "no" }],
            outcome: {
              dest: "velocity-direction",
              feedback:
                "If velocity had no direction it would just be speed. The direction is what made the lap-runner's velocity zero. Try again!",
              correct: false,
            },
          },
        ],
        defaultOutcome: {
          dest: "velocity-direction",
          feedback: "Type **yes** or **no**.",
          correct: false,
        },
        hints: [{ content: "Velocity is a vector quantity…" }],
        solution: { answer: "yes", explanation: "Velocity is speed in a stated direction." },
      },
    },
    finish: {
      name: "finish",
      isCheckpoint: true,
      content: `## Motion, described 🔥

You can now:

- Compute **speed** = distance ÷ time (with unit conversions)
- Distinguish **distance** (path length) from **displacement** (start → finish)
- Explain why **velocity** needs a direction — and why a full lap has zero velocity

Next stop: Newton's laws, where forces explain *why* motion changes.`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: { dest: "END", feedback: "Exploration complete! 🔥", correct: true },
        hints: [],
      },
    },
  },
};

// ─── cod-ch1-l3 · Loops & Repetition ───────────────────────────────────────

const loopsAndRepetition: ExplorationDoc = {
  version: 1,
  initState: "intro",
  states: {
    intro: {
      name: "intro",
      isCheckpoint: true,
      content: `## The painter's problem

Imagine you must teach a robot to paint 1000 fence pickets. You *could* write:

\`\`\`
paint picket 1
paint picket 2
paint picket 3
… 997 more lines …
\`\`\`

Or you could write **one loop**:

\`\`\`
for each picket in the fence:
    paint picket
\`\`\`

Loops are how programs repeat work **without repeating code**. In this exploration you'll trace loops like a computer does — the single most useful debugging skill in programming.`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: { dest: "loop-count", feedback: "Start counting. 🔥", correct: true },
        hints: [],
      },
    },
    "loop-count": {
      name: "loop-count",
      isCheckpoint: true,
      content: `## Count the repetitions

\`\`\`python
for i in range(1, 6):
    print("Picket", i)
\`\`\`

The loop starts at 1 and stops **before** 6, running for i = 1, 2, 3, 4, 5.

How many times does the body (the print line) run?`,
      interaction: {
        id: "NumericInput",
        placeholder: "number of runs",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 5 }],
            outcome: {
              dest: "while-vs-for",
              feedback:
                "**5 times** — i takes the values 1, 2, 3, 4, 5. The endpoint 6 is the *stop*, never reached. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 6 }],
            outcome: {
              dest: "loop-count",
              feedback:
                "So close! In range(1, 6) the last value is 6-1 = 5 — the end number is excluded. Count 1, 2, 3, 4, 5.",
              correct: false,
            },
            misconception: "includes the exclusive end value",
          },
        ],
        defaultOutcome: {
          dest: "loop-count",
          feedback: "List the values i takes: it starts at 1 and stops before 6.",
          correct: false,
        },
        hints: [
          { content: "range(1, 6) means “start at 1, stop before 6”." },
          { content: "Count on your fingers: 1, 2, 3, 4, 5." },
        ],
        solution: { answer: "5", explanation: "range(1, 6) yields 1, 2, 3, 4, 5 — five values." },
      },
    },
    "while-vs-for": {
      name: "while-vs-for",
      isCheckpoint: true,
      content: `## Choosing your loop

Python has two main loops:

\`\`\`python
for i in range(5):        # “do this exactly 5 times”
    print(i)

while battery > 20:       # “keep going as long as this is true”
    keep_playing()
\`\`\`

When would you choose a **while** loop?`,
      interaction: {
        id: "MultipleChoiceInput",
        choices: [
          "When you don't know in advance how many repetitions are needed",
          "When you know exactly how many times to repeat",
          "When you want the loop to run faster",
          "While loops are only for games",
        ],
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 0 }],
            outcome: {
              dest: "predict-output",
              feedback:
                "**Correct!** A while loop repeats *until its condition changes* — perfect when the number of repetitions isn't knowable ahead of time. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "while-vs-for",
              feedback:
                "When you know the count, a for loop is the cleaner tool. While loops shine when you *don't* know when to stop.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "while-vs-for",
              feedback: "Speed is identical — the difference is about *knowing when to stop*.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "while-vs-for",
              feedback: "Any program can use while loops — games, robots, web servers…",
              correct: false,
            },
          },
        ],
        defaultOutcome: {
          dest: "while-vs-for",
          feedback: "Think about what each loop needs to know *before* it starts.",
          correct: false,
        },
        hints: [{ content: "A while loop checks its condition before every single repetition." }],
        solution: {
          answer: "When you don't know in advance how many repetitions are needed",
          explanation: "while = repeat until a condition changes; for = repeat a known count.",
        },
      },
    },
    "predict-output": {
      name: "predict-output",
      content: `## Trace like a computer

\`\`\`python
count = 0
while count < 3:
    print(count)
    count = count + 1
\`\`\`

Walk through it: count starts at 0. Is 0 < 3? Yes → print 0, count becomes 1. Is 1 < 3? Yes → print 1, count becomes 2. Is 2 < 3? Yes → print 2, count becomes 3. Is 3 < 3? **No** → stop.

What is the **last number printed**?`,
      interaction: {
        id: "NumericInput",
        placeholder: "last number printed",
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "infinite-loop",
              feedback:
                "**2** — correct! The loop stops when count reaches 3, but 3 is never printed because the check happens first. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "predict-output",
              feedback:
                "Careful — when count becomes 3, the condition 3 < 3 is false, so the body never runs and 3 is never printed. Retrace the steps!",
              correct: false,
            },
            misconception: "forgets the condition is checked before the body",
          },
        ],
        defaultOutcome: {
          dest: "predict-output",
          feedback: "Simulate the loop one line at a time, tracking count on paper.",
          correct: false,
        },
        hints: [
          { content: "The condition is checked BEFORE each print." },
          { content: "When count = 3, is 3 < 3 true?" },
        ],
        solution: { answer: "2", explanation: "Prints 0, 1, 2 — then 3 < 3 fails and the loop exits." },
      },
    },
    "infinite-loop": {
      name: "infinite-loop",
      content: `## The classic bug

\`\`\`python
count = 0
while count < 3:
    print(count)
    # oops — the update line is missing!
\`\`\`

What happens when the update line (count = count + 1) is missing?`,
      interaction: {
        id: "MultipleChoiceInput",
        choices: [
          "The loop runs forever — an infinite loop",
          "The program prints nothing",
          "Python fixes it automatically",
          "The loop stops after one print",
        ],
        answerGroups: [
          {
            rules: [{ ruleType: "Equals", input: 0 }],
            outcome: {
              dest: "finish",
              feedback:
                "**Forever!** count never changes, so `count < 3` stays true eternally — the program prints 0 forever. Every while loop needs something inside it that moves the condition toward false. ✅",
              correct: true,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 1 }],
            outcome: {
              dest: "infinite-loop",
              feedback:
                "It does print — count is 0, which is less than 3. The problem is it *never stops* printing.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 2 }],
            outcome: {
              dest: "infinite-loop",
              feedback: "Python does no such thing — it faithfully runs what you wrote, forever.",
              correct: false,
            },
          },
          {
            rules: [{ ruleType: "Equals", input: 3 }],
            outcome: {
              dest: "infinite-loop",
              feedback: "Nothing stops it after one print — the condition is still true.",
              correct: false,
            },
          },
        ],
        defaultOutcome: {
          dest: "infinite-loop",
          feedback: "Look at the condition `count < 3`. Can anything inside the loop ever make it false?",
          correct: false,
        },
        hints: [{ content: "Does anything inside the loop change `count`?" }],
        solution: {
          answer: "The loop runs forever — an infinite loop",
          explanation: "Without the update, the condition never becomes false.",
        },
      },
    },
    finish: {
      name: "finish",
      isCheckpoint: true,
      content: `## Loops, mastered 🔁

You can now:

- **Count** loop repetitions (and respect the exclusive end)
- **Choose** between for (known count) and while (unknown count)
- **Trace** loops line by line like the computer does
- **Spot** the missing-update infinite loop bug

The reading lesson adds nested loops and loop-and-a-half patterns — happy hacking!`,
      interaction: {
        id: "Continue",
        answerGroups: [],
        defaultOutcome: { dest: "END", feedback: "Exploration complete! 🔥", correct: true },
        hints: [],
      },
    },
  },
};

// ─── registry ──────────────────────────────────────────────────────────────

/** lessonId → interactive exploration. */
export const seedExplorations: Record<string, ExplorationDoc> = {
  "mth-ch1-l2": rationalVsIrrational,
  "mth-ch1-l3": decimalExpansions,
  "sci-ch1-l1": describingMotion,
  "cod-ch1-l3": loopsAndRepetition,
};
