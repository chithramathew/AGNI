/**
 * AGNI — offline-first teaching & learning app.
 * Seed content: starter courses, chapters, lessons and quizzes.
 *
 * Pure, self-contained TypeScript data (no imports) consumed by the
 * seeding API route. Every lesson is real teaching content and every
 * quiz question is genuinely solvable with exactly one correct option.
 */

export interface SeedQuestion {
  id: string;
  prompt: string;
  options: string[]; // exactly 4 options
  correctIndex: number; // 0-3
  explanation: string; // why the answer is right
  marks: number; // always 3
  negativeMarks: number; // always 1
}

export interface SeedLesson {
  id: string;
  title: string;
  summary: string; // one line
  content: string; // markdown
  order: number;
}

export interface SeedQuiz {
  id: string;
  title: string;
  description: string;
  durationMin: number; // 8-15
  questions: SeedQuestion[]; // exactly 5
}

export interface SeedChapter {
  id: string;
  title: string;
  description: string;
  order: number;
  lessons: SeedLesson[]; // exactly 3
  quiz: SeedQuiz;
}

export interface SeedCourse {
  id: string;
  title: string;
  subject: string;
  gradeRange: string;
  track: string;
  description: string;
  icon: string;
  gradient: string;
  chapters: SeedChapter[]; // exactly 3
}

export const seedCourses: SeedCourse[] = [
  // ─────────────────────────────────────────────────────────────
  // COURSE 1 — Mathematics Booster
  // ─────────────────────────────────────────────────────────────
  {
    id: "mth",
    title: "Mathematics Booster",
    subject: "Mathematics",
    gradeRange: "Class 8–10",
    track: "School",
    description:
      "Rebuild your maths foundations: number systems, algebra and geometry explained through worked examples you can follow completely offline.",
    icon: "Calculator",
    gradient: "from-amber-400 to-orange-500",
    chapters: [
      {
        id: "mth-ch1",
        title: "Number Systems",
        description:
          "Meet every number family from the counting numbers to the irrationals, and learn to predict their decimal expansions.",
        order: 1,
        lessons: [
          {
            id: "mth-ch1-l1",
            title: "The Number Family",
            summary:
              "Natural, whole, integer and rational numbers — and how the sets nest inside each other.",
            content: `Numbers are the raw material of mathematics, and they are organised into families that nest inside one another like boxes. Knowing which family a number belongs to tells you which rules you are allowed to apply to it.

## The Four Big Sets

- **Natural numbers (N):** the counting numbers — 1, 2, 3, 4, and so on.
- **Whole numbers (W):** natural numbers together with **0**.
- **Integers (Z):** whole numbers and their negatives — −3, −2, −1, 0, 1, 2, 3 …
- **Rational numbers (Q):** any number that can be written as a fraction **p/q**, where p and q are integers and **q ≠ 0**. Examples: ½, −4, 0.25, 22/7.

## How the Sets Nest

Every natural number is also whole; every whole number is also an integer; every integer is also rational. The number 5 therefore belongs to all four sets at once, while −5 is an integer and a rational number but not a whole number.

## Why the Fine Print Matters

- Division by **zero is undefined**, so q can never be 0 in a rational number.
- The rational numbers are **dense**: between any two of them there is always another one — the average of ½ and ¾ is ⅝, sitting neatly between them.`,
            order: 1,
          },
          {
            id: "mth-ch1-l2",
            title: "Rational vs Irrational Numbers",
            summary:
              "Some numbers refuse to be written as fractions — meet the irrationals like √2 and π.",
            content: `Every number on the number line is either rational or irrational — there is no third category. The test is beautifully simple: can the number be written as a fraction of two integers?

## Rational Numbers

- Form: **p/q** with p and q integers, q ≠ 0.
- The decimal expansion either **terminates** (0.25) or **repeats** in a block (0.121212…).
- Examples: 3, −½, 0.75, 22/7.

## Irrational Numbers

- **Cannot** be written as a fraction of integers.
- The decimal expansion is **non-terminating and non-repeating**.
- Famous examples: **√2 ≈ 1.4142135…**, √3, √5 and **π ≈ 3.14159…**

## The Classic Proof for √2

Assume √2 = p/q in lowest terms. Then 2q² = p², so p² is even, which forces p to be even; write p = 2k. Substituting gives q² = 2k², so q is even too — but then p and q share the factor 2, contradicting the lowest-terms assumption. Hence √2 is not rational.

## Mixing the Two

- rational + irrational = **irrational**
- a nonzero rational × an irrational = **irrational**`,
            order: 2,
          },
          {
            id: "mth-ch1-l3",
            title: "Decimal Expansions",
            summary:
              "Predict whether a fraction ends, repeats, or runs forever without a pattern.",
            content: `Divide out any fraction and a decimal expansion appears — and it always follows one of three behaviours. Learning to predict which one saves real time in exams.

## The Three Behaviours

- **Terminating:** the division simply stops. ¾ = 0.75 and ⅝ = 0.625.
- **Non-terminating repeating:** a block of digits repeats forever, like ⅓ = 0.333… or 1/7 = 0.142857142857…
- **Non-terminating non-repeating:** no block ever repeats. This is the signature of **irrational** numbers such as √2 and π.

## The Predictor Rule

Write the fraction in **lowest terms** and factor the denominator q:

- If q has **no prime factors except 2 and 5**, the decimal terminates. Example: 7/20 terminates because 20 = 2² × 5.
- If q contains **any other prime factor** (3, 7, 11 …), the decimal repeats. Example: 1/6 = 0.1666… because 6 = 2 × 3.

## Why Only 2 and 5?

Terminating decimals are built from tenths, hundredths and thousandths, and 10 = 2 × 5. A denominator made purely of 2s and 5s can always be scaled into a power of 10 — for example 8 = 2³ becomes 1000 when multiplied by 5³.`,
            order: 3,
          },
        ],
        quiz: {
          id: "mth-ch1-quiz",
          title: "Number Systems Challenge",
          description:
            "Five quick questions on number families, irrational numbers and decimal expansions.",
          durationMin: 10,
          questions: [
            {
              id: "mth-ch1-q1",
              prompt: "Which of the following numbers is irrational?",
              options: ["0.75", "22/7", "√2", "−8"],
              correctIndex: 2,
              explanation:
                "0.75 terminates and 22/7 is a ratio of two integers, so both are rational; −8 = −8/1 is also rational. √2 ≈ 1.4142135… is non-terminating and non-repeating, so it cannot be written as p/q — it is irrational.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch1-q2",
              prompt:
                "The decimal 0.333… (the 3 repeats forever) belongs to which category?",
              options: [
                "A terminating decimal",
                "An integer",
                "A non-terminating non-repeating decimal",
                "A non-terminating repeating decimal",
              ],
              correctIndex: 3,
              explanation:
                "0.333… equals ⅓, and the digit 3 repeats forever. Repeating decimals of this kind always represent rational numbers.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch1-q3",
              prompt: "Which of these statements is always true?",
              options: [
                "Every integer is a whole number",
                "Every whole number is an integer",
                "Every rational number is a whole number",
                "The number 0 is not rational",
              ],
              correctIndex: 1,
              explanation:
                "Whole numbers are 0, 1, 2, 3 …, all of which are also integers. But −3 is an integer that is not whole, ½ is rational without being whole, and 0 = 0/1 is rational.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch1-q4",
              prompt:
                "Which of these fractions, already in lowest terms, has a terminating decimal expansion?",
              options: ["5/6", "7/12", "9/8", "3/14"],
              correctIndex: 2,
              explanation:
                "A fraction terminates only when its lowest-terms denominator has no prime factors besides 2 and 5. Here 8 = 2³, so 9/8 = 1.125 terminates, while 6 = 2 × 3, 12 = 2² × 3 and 14 = 2 × 7 all repeat.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch1-q5",
              prompt: "What is the exact value of 0.999… (9 repeating forever)?",
              options: ["Slightly less than 1", "Exactly 1", "Slightly more than 1", "Undefined"],
              correctIndex: 1,
              explanation:
                "Let x = 0.999… Then 10x = 9.999…, and subtracting gives 9x = 9, so x = 1 exactly. The two decimals are simply different names for the same number.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "mth-ch2",
        title: "Algebra Basics",
        description:
          "From variables and expressions to linear equations and the polynomial identities every student needs.",
        order: 2,
        lessons: [
          {
            id: "mth-ch2-l1",
            title: "Variables & Expressions",
            summary:
              "Use letters for unknowns and learn to build, read and evaluate algebraic expressions.",
            content: `Algebra begins the moment we let a letter stand for an unknown number. This one small idea turns arithmetic into a machine that can solve whole families of problems at once.

## The Building Blocks

- A **variable** is a symbol such as x or n that can take different values.
- A **constant** is a fixed number, like 7 or −2.
- An **expression** combines variables, constants and operations: 3x + 2, 5a − b, x² + 4.

## Reading an Expression

- **Terms** are the parts separated by + or −. The expression 3x + 2 has two terms.
- A **coefficient** is the number multiplying a variable: in 3x it is 3, and in −5y it is −5.

## Like vs Unlike Terms

- **Like terms** share exactly the same variable part, so 4x and −7x combine to give −3x.
- **Unlike terms** such as 4x and 4y cannot be merged.

## Evaluating Expressions

Replace the variable with a value and compute: if x = 5, then 3x + 2 = 3 × 5 + 2 = **17**. The usual order of operations still applies — multiply before you add — so 2 + 3x means "triple x first, then add 2".`,
            order: 1,
          },
          {
            id: "mth-ch2-l2",
            title: "Linear Equations in One Variable",
            summary: "Balance both sides of the equation and you can solve for any unknown.",
            content: `A linear equation in one variable looks like ax + b = 0 with a ≠ 0, or friendlier forms such as 2x + 3 = 11. Solving it means finding every value of x that makes the statement true.

## The Golden Rule

Picture an equation as a **balance scale**: whatever you do to one side, do exactly the same to the other. You may add, subtract, multiply or divide (never by zero) without breaking the equality.

## A Worked Solve

Solve 2x + 3 = 11:

- Subtract 3 from both sides: 2x = 8
- Divide both sides by 2: **x = 4**

## Verify Every Time

Substitute back into the original: 2(4) + 3 = 11 ✓. A ten-second check catches nearly every slip.

## Translating Words into Equations

- "Five more than a number is twelve" becomes x + 5 = 12.
- "A number tripled, minus two, gives ten" becomes 3x − 2 = 10.

## Word-Problem Strategy

1. Name the unknown with a letter.
2. Translate each sentence into an equation.
3. Solve with the balance rule.
4. Check the answer against the original story — does it actually make sense?`,
            order: 2,
          },
          {
            id: "mth-ch2-l3",
            title: "Polynomials & Identities",
            summary:
              "Classify polynomials by degree and multiply them using the three famous identities.",
            content: `A polynomial is an expression in which every power of the variable is a whole number — 0, 1, 2, 3 … So 4x³ − 3x + 1 is a polynomial, while 3/x (a negative power) and √x (a half power) are not.

## Degree and Names

- The **degree** is the highest power of the variable.
- Degree 1: **linear**, like 5x + 1. Degree 2: **quadratic**, like x² − 9. Degree 3: **cubic**, like 2x³ + x.
- One term is a **monomial**, two a **binomial**, three a **trinomial**.

## Multiplying Polynomials

Multiply every term of the first bracket by every term of the second, then collect like terms:

(x + 2)(x + 3) = x² + 3x + 2x + 6 = **x² + 5x + 6**

When multiplying powers of the same letter, **add the exponents**: x² × x³ = x⁵.

## The Big Three Identities

- **(a + b)² = a² + 2ab + b²**
- **(a − b)² = a² − 2ab + b²**
- **(a + b)(a − b) = a² − b²**

Memorise these three. They turn painful expansions into one-line answers, such as 102² = (100 + 2)² = 10000 + 400 + 4 = **10404**.`,
            order: 3,
          },
        ],
        quiz: {
          id: "mth-ch2-quiz",
          title: "Algebra Checkpoint",
          description:
            "Test linear equations, simplifying expressions and polynomial identities.",
          durationMin: 10,
          questions: [
            {
              id: "mth-ch2-q1",
              prompt: "Solve for x: 2x + 3 = 11",
              options: ["x = 3", "x = 4", "x = 7", "x = 14"],
              correctIndex: 1,
              explanation:
                "Subtract 3 from both sides to get 2x = 8, then divide both sides by 2 to get x = 4. Checking: 2 × 4 + 3 = 11 ✓",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch2-q2",
              prompt: "Simplify: 4x + 5y − 2x + y",
              options: ["2x + 6y", "2x + 4y", "6x + 6y", "2x + 5y"],
              correctIndex: 0,
              explanation:
                "Combine the like x-terms (4x − 2x = 2x) and the like y-terms (5y + y = 6y). Unlike terms such as x and y cannot be merged, so the answer is 2x + 6y.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch2-q3",
              prompt: "Expand: (x + 3)(x + 2)",
              options: ["x² + 6x + 5", "x² + 5x + 5", "x² + 5x + 6", "x² + 6x + 6"],
              correctIndex: 2,
              explanation:
                "Multiply every term of the first bracket by every term of the second: x² + 2x + 3x + 6, which collects to x² + 5x + 6.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch2-q4",
              prompt: "Use a suitable identity to compute 101 × 99.",
              options: ["9899", "9999", "10001", "9990"],
              correctIndex: 1,
              explanation:
                "Rewrite the product as (100 + 1)(100 − 1) and apply the identity (a + b)(a − b) = a² − b²: 100² − 1² = 10000 − 1 = 9999.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch2-q5",
              prompt: "Which of these is NOT a polynomial?",
              options: ["4x² − 3x + 1", "x³", "2x + 1", "√x + 5"],
              correctIndex: 3,
              explanation:
                "A polynomial allows only whole-number powers of the variable. √x equals x raised to the power ½, which is fractional, so √x + 5 is not a polynomial; the other three are.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "mth-ch3",
        title: "Geometry Fundamentals",
        description:
          "Angles, parallel lines, triangle properties and the Pythagoras theorem that ties them together.",
        order: 3,
        lessons: [
          {
            id: "mth-ch3-l1",
            title: "Lines & Angles",
            summary:
              "Name every angle type, master angle pairs, and unlock parallel lines cut by a transversal.",
            content: `Geometry studies shapes built from points, lines and the angles where they meet. Before touching a single triangle, you need fluency with angles themselves.

## Types of Angles

- **Acute:** less than 90°. **Right:** exactly 90°. **Obtuse:** between 90° and 180°.
- **Straight angle:** exactly 180°. **Reflex:** more than 180° but less than 360°.

## Special Pairs

- **Complementary** angles add to 90°; **supplementary** angles add to 180°.
- A **linear pair** sits together on a straight line, so it is supplementary.
- **Vertically opposite angles**, formed where two straight lines cross, are always **equal**.

## Parallel Lines Cut by a Transversal

When a transversal crosses two parallel lines:

- **Corresponding angles** are equal — the F shape.
- **Alternate interior angles** are equal — the Z shape.
- **Co-interior** (same-side interior) angles are **supplementary**, adding to 180° — the U shape.

These three facts solve almost every parallel-lines question in exams. Mark the equal angles first, then chase the remaining angles around the diagram using the pair rules above.`,
            order: 1,
          },
          {
            id: "mth-ch3-l2",
            title: "Triangles",
            summary:
              "The 180° angle sum, triangle families, exterior angles and the congruence tests.",
            content: `A triangle is a closed figure with three sides and three angles — and its angles obey the most famous rule in school geometry.

## The Angle Sum Property

The three interior angles of **any** triangle add to exactly **180°**. If two angles measure 50° and 60°, the third must be 180° − 110° = **70°**.

## Families of Triangles

- **By sides:** scalene (all sides different), isosceles (two sides equal — and the angles opposite them are equal too), equilateral (all sides equal, every angle 60°).
- **By angles:** acute, right-angled, obtuse.

## The Exterior Angle Rule

An exterior angle equals the **sum of the two remote interior angles**. If the opposite interior angles are 40° and 65°, the exterior angle is 105°.

## Congruence Shortcuts

Two triangles are congruent — identical in shape and size — whenever you can match:

- **SSS:** three pairs of equal sides.
- **SAS:** two sides and the angle **between** them.
- **ASA:** two angles and the side between them.
- **RHS:** right angle, hypotenuse and one side.

Note that **AAA** only proves similarity of shape, not congruence, because the triangles may differ in size.`,
            order: 2,
          },
          {
            id: "mth-ch3-l3",
            title: "The Pythagoras Theorem",
            summary:
              "In every right triangle, the square on the hypotenuse equals the sum of the other two squares.",
            content: `The Pythagoras theorem links the three sides of a right-angled triangle and is among the most used results in all of mathematics.

## The Statement

In a right triangle, the side opposite the right angle is the **hypotenuse** — always the longest side. The theorem says:

**hypotenuse² = leg² + leg²**, usually written c² = a² + b².

## Worked Examples

- Legs 3 and 4: hypotenuse = √(9 + 16) = √25 = **5**.
- Hypotenuse 13, one leg 5: other leg = √(169 − 25) = √144 = **12**.

## Pythagorean Triples

Whole-number right triangles worth memorising: **3-4-5, 5-12-13, 8-15-17, 7-24-25**, plus any multiple such as 6-8-10.

## The Converse Test

If a² + b² = c² holds for the three sides, the triangle **must** contain a right angle. Testing 8, 15, 17: 64 + 225 = 289 = 17² ✓, so it is right-angled.

## Real Uses

Ladders leaning on walls, television screen diagonals, shortest-path puzzles and collision checks in video games all quietly rely on c² = a² + b².`,
            order: 3,
          },
        ],
        quiz: {
          id: "mth-ch3-quiz",
          title: "Geometry Gym",
          description: "Angles, parallel lines, triangles and the Pythagoras theorem.",
          durationMin: 12,
          questions: [
            {
              id: "mth-ch3-q1",
              prompt: "Two angles are complementary. One measures 35°. What is the other?",
              options: ["55°", "145°", "45°", "125°"],
              correctIndex: 0,
              explanation:
                "Complementary angles always add to 90°, so the missing angle is 90° − 35° = 55°.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch3-q2",
              prompt:
                "Two parallel lines are cut by a transversal. One alternate interior angle measures 65°. Its pair measures:",
              options: ["115°", "25°", "65°", "130°"],
              correctIndex: 2,
              explanation:
                "When a transversal cuts two parallel lines, alternate interior angles are equal, so the pair also measures 65°.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch3-q3",
              prompt: "Two angles of a triangle are 50° and 60°. The third angle is:",
              options: ["60°", "70°", "80°", "110°"],
              correctIndex: 1,
              explanation:
                "The angle sum property gives 180° − 50° − 60° = 70° for the third angle.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch3-q4",
              prompt: "A right triangle has legs of 6 cm and 8 cm. Its hypotenuse is:",
              options: ["9 cm", "12 cm", "14 cm", "10 cm"],
              correctIndex: 3,
              explanation:
                "By Pythagoras, c² = 6² + 8² = 36 + 64 = 100, so c = √100 = 10 cm — the 3-4-5 triple doubled.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "mth-ch3-q5",
              prompt: "Do the sides 7, 24 and 25 form a right-angled triangle?",
              options: [
                "No, because only isosceles triangles can be right-angled",
                "No, because 7² + 24² is less than 25²",
                "Yes, because 7² + 24² = 25²",
                "Yes, because the sides satisfy the triangle inequality",
              ],
              correctIndex: 2,
              explanation:
                "By the converse of Pythagoras: 7² + 24² = 49 + 576 = 625 = 25², so the triangle is right-angled with hypotenuse 25. The triangle inequality only proves a triangle exists, and right triangles need not be isosceles.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // COURSE 2 — Science Explorer
  // ─────────────────────────────────────────────────────────────
  {
    id: "sci",
    title: "Science Explorer",
    subject: "Science",
    gradeRange: "Class 8–10",
    track: "School",
    description:
      "Motion, light and life — the Class 8–10 science essentials explained with clear examples and everyday connections.",
    icon: "FlaskConical",
    gradient: "from-orange-500 to-rose-500",
    chapters: [
      {
        id: "sci-ch1",
        title: "Motion & Force",
        description:
          "Describe motion with speed, velocity and acceleration, then explain it with Newton's three laws.",
        order: 1,
        lessons: [
          {
            id: "sci-ch1-l1",
            title: "Describing Motion",
            summary: "Distance, displacement, speed, velocity and acceleration — the vocabulary of movement.",
            content: `Motion is a change of position over time. Physicists describe it with a handful of quantities that are easy to confuse, so pin down their differences early.

## Distance vs Displacement

- **Distance** is the total path length travelled — a scalar, having only magnitude.
- **Displacement** is the straight-line change from start to finish — a **vector**, with magnitude and direction. Walk 3 m east then 4 m west: the distance is 7 m, but the displacement is 1 m west.

## Speed vs Velocity

- **Speed** = distance ÷ time, measured in m/s.
- **Velocity** = displacement ÷ time, and it carries direction, like 5 m/s north.

## Acceleration

Acceleration is the **rate of change of velocity**: a = (v − u) ÷ t, measured in m/s². Braking at −5 m/s² means the velocity drops by 5 m/s every second. Since velocity includes direction, a change in direction is also an acceleration.

## Uniform Motion

An object has uniform velocity only when both speed and direction stay constant. A car circling a roundabout at a steady 30 km/h is **accelerating**, because its direction keeps changing.`,
            order: 1,
          },
          {
            id: "sci-ch1-l2",
            title: "Newton's Laws of Motion",
            summary: "Inertia, F = ma and action–reaction — three laws that explain every push and pull.",
            content: `Isaac Newton published three laws of motion in 1687, and they still explain nearly every push, pull and collision you will ever meet.

## First Law — Inertia

An object stays at rest, or keeps moving in a straight line at constant speed, **unless a net force acts on it**. This reluctance to change is **inertia**, and it grows with mass. It is why passengers lurch forward when a bus brakes suddenly — their bodies keep moving as they were.

## Second Law — F = ma

The net force on a body equals mass × acceleration: **F = ma**. One newton is the force that gives a 1 kg mass an acceleration of 1 m/s². Double the force and you double the acceleration; double the mass and you halve it.

## Third Law — Action and Reaction

For every action there is an **equal and opposite reaction** acting on the other body. A rocket pushes hot gas downward, and the gas pushes the rocket upward. The two forces are equal but act on different objects, so they never cancel each other out on a single body.

## Using Them Together

Draw a free-body diagram, add up the forces, then apply F = ma. That routine cracks almost every mechanics problem in this chapter.`,
            order: 2,
          },
          {
            id: "sci-ch1-l3",
            title: "Friction & Everyday Forces",
            summary: "Why friction helps you walk, how it wastes energy, and simple ways to control it.",
            content: `Try walking on wet ice and you will meet friction's absence first-hand. Friction is the force that opposes relative motion between two surfaces in contact — sometimes a hero, sometimes a villain.

## What Causes It

Surfaces that look smooth are, under a microscope, hills and valleys that interlock. Friction arises at these contact points and always acts **opposite** to the motion or attempted motion.

## Static vs Kinetic

- **Static friction** acts before motion starts — it is why a heavy box resists the first push.
- **Kinetic (sliding) friction** acts during motion and is usually **smaller** than the maximum static friction, which is why the box suddenly feels easier to move once it slides.

## Friction as a Hero

Walking, gripping a pen, striking a match and bicycle brakes all depend on friction. Without it, cars could neither move forward nor stop.

## Friction as a Villain

Friction inside engines and machines wastes energy as **heat** and wears out moving parts.

## Controlling It

- **Reduce** it with lubricants (oil, grease), ball bearings, polishing and streamlined shapes.
- **Increase** it with tyre treads, rough shoe soles and sand scattered on icy roads.`,
            order: 3,
          },
        ],
        quiz: {
          id: "sci-ch1-quiz",
          title: "Motion & Force Quiz",
          description: "Speed, vectors, Newton's laws and everyday forces.",
          durationMin: 10,
          questions: [
            {
              id: "sci-ch1-q1",
              prompt: "A car travels 150 km in 3 hours. Its average speed is:",
              options: ["45 km/h", "50 km/h", "55 km/h", "500 km/h"],
              correctIndex: 1,
              explanation: "Average speed = distance ÷ time = 150 km ÷ 3 h = 50 km/h.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch1-q2",
              prompt: "Which of these is a vector quantity?",
              options: ["Distance", "Speed", "Time", "Velocity"],
              correctIndex: 3,
              explanation:
                "Velocity carries both magnitude and direction (for example 5 m/s north), which makes it a vector. Distance, speed and time have only magnitude.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch1-q3",
              prompt: "A force of 10 N acts on a mass of 5 kg. The acceleration produced is:",
              options: ["50 m/s²", "0.5 m/s²", "2 m/s²", "15 m/s²"],
              correctIndex: 2,
              explanation: "From Newton's second law, a = F ÷ m = 10 N ÷ 5 kg = 2 m/s².",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch1-q4",
              prompt: "Passengers lurch forward when a bus brakes suddenly because of:",
              options: [
                "Newton's first law — inertia",
                "Newton's second law — F = ma",
                "Newton's third law — action and reaction",
                "Friction between the tyres and the road",
              ],
              correctIndex: 0,
              explanation:
                "By the first law, the passengers' bodies keep moving at the bus's earlier speed until a force acts on them — that is inertia. The seat or seat belt then provides the backward force.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch1-q5",
              prompt: "A rocket accelerates upward because:",
              options: [
                "Hot gas inside pushes it up directly",
                "The gas it expels downward exerts an equal upward reaction force on it",
                "There is no gravity in space",
                "Air below the rocket pushes it upward",
              ],
              correctIndex: 1,
              explanation:
                "By Newton's third law, the rocket pushes exhaust gases downward and the gases push the rocket upward with an equal, opposite force. It is this reaction that lifts the rocket.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "sci-ch2",
        title: "Light & Optics",
        description:
          "How light reflects, bends, and finally lands on the retina of your own eye.",
        order: 2,
        lessons: [
          {
            id: "sci-ch2-l1",
            title: "Reflection of Light",
            summary: "The two laws of reflection and what a plane mirror does to your image.",
            content: `We see objects because light bounces off them and travels to our eyes. When light strikes a surface and springs back, we call it reflection.

## The Two Laws of Reflection

1. The **incident ray**, the **reflected ray** and the **normal** (the perpendicular drawn at the point of incidence) all lie in one plane.
2. The **angle of incidence equals the angle of reflection**: ∠i = ∠r, both measured from the normal.

These laws hold for every surface, smooth or rough.

## Regular vs Diffuse Reflection

- A **smooth** surface — a mirror or still water — reflects parallel rays back as parallel rays. This regular reflection is what forms images.
- A **rough** surface — paper or a wall — scatters rays in many directions. This diffuse reflection is why you can read a page from any angle, but it forms no image.

## The Plane Mirror Image

The image formed by a plane mirror is **virtual** (it appears behind the mirror and cannot be caught on a screen), **erect**, the **same size** as the object, and **laterally inverted** — left and right are swapped, which is why mirror writing looks reversed.`,
            order: 1,
          },
          {
            id: "sci-ch2-l2",
            title: "Refraction of Light",
            summary: "Light bends when it changes speed between media — the reason pencils look broken.",
            content: `Push a shopping trolley from asphalt onto grass at an angle and it swerves, because one wheel slows before the other. Light does something similar whenever it crosses from one transparent medium into another — the bending is called **refraction**.

## Why Light Bends

Light travels at different speeds in different media: fastest in vacuum, slower in water, slower still in glass. It bends **only when it crosses a boundary obliquely**; along the normal it passes straight through unchanged.

## The Rules

- Moving from a **faster** medium (air) to a **slower** one (glass), the ray bends **towards the normal**.
- Moving from a slower to a faster medium, it bends **away from the normal**.
- The **refractive index** of a medium measures how much it slows light: water ≈ 1.33, glass ≈ 1.5.

## Everyday Consequences

- A pencil dipped in water looks **broken at the surface**.
- A swimming pool looks **shallower** than it really is.
- **Dispersion:** a prism splits white light into a spectrum, because each colour slows and bends by a different amount — violet bends most, red least.`,
            order: 2,
          },
          {
            id: "sci-ch2-l3",
            title: "The Human Eye",
            summary: "Journey through cornea, iris, lens and retina — and how spectacles fix vision.",
            content: `The eye is a living optical instrument: it focuses light from the outside world onto a screen of light-sensitive cells, then wires the picture to the brain.

## The Path of Light Through the Eye

- **Cornea** — the transparent front window; it does most of the focusing.
- **Pupil** — the small opening that light passes through.
- **Iris** — the coloured ring of muscle that widens or narrows the pupil to **control how much light enters**, exactly like a camera aperture.
- **Eye lens** — a flexible lens that fine-tunes the focus by becoming thicker or thinner; this adjustment is called **accommodation**.
- **Retina** — the screen at the back, packed with rods for dim light and cones for colour. The image here is **real, inverted and smaller** than the object; the brain flips it upright.

## Two Common Defects

- **Myopia (short-sightedness):** the image forms in front of the retina, so distant objects look blurred. Corrected with a **concave lens**.
- **Hypermetropia (long-sightedness):** the image falls behind the retina, so near objects blur. Corrected with a **convex lens**.`,
            order: 3,
          },
        ],
        quiz: {
          id: "sci-ch2-quiz",
          title: "Light & Optics Quiz",
          description: "Reflection, refraction and the human eye.",
          durationMin: 10,
          questions: [
            {
              id: "sci-ch2-q1",
              prompt:
                "A ray hits a plane mirror with an angle of incidence of 40°. The angle of reflection is:",
              options: ["50°", "40°", "20°", "80°"],
              correctIndex: 1,
              explanation:
                "By the second law of reflection, the angle of reflection always equals the angle of incidence, so it is 40°.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch2-q2",
              prompt: "The image formed by a plane mirror is:",
              options: [
                "Real and inverted",
                "Formed in front of the mirror",
                "Virtual, erect and laterally inverted",
                "Larger than the object",
              ],
              correctIndex: 2,
              explanation:
                "A plane mirror forms a virtual image behind the mirror — erect, the same size as the object, and laterally inverted (left and right swapped).",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch2-q3",
              prompt: "A pencil partly dipped in water looks bent because:",
              options: [
                "Light from the submerged part refracts when it leaves the water",
                "Water dissolves part of the pencil",
                "The pencil absorbs water and swells",
                "The mirror reflects the pencil",
              ],
              correctIndex: 0,
              explanation:
                "Light from the underwater part speeds up and bends as it leaves the water, so the submerged part appears shifted. The pencil itself is unchanged; only the light's path bends.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch2-q4",
              prompt: "Which part of the eye controls the amount of light entering it?",
              options: ["Retina", "Cornea", "Lens", "Iris"],
              correctIndex: 3,
              explanation:
                "The iris is the coloured muscular diaphragm that adjusts the pupil's width, controlling how much light enters the eye.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch2-q5",
              prompt: "Myopia (short-sightedness) is corrected using:",
              options: ["A convex lens", "A concave lens", "A plane mirror", "A prism"],
              correctIndex: 1,
              explanation:
                "In myopia the image forms in front of the retina, so a diverging concave lens is used to push the focus back onto the retina.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "sci-ch3",
        title: "Life Processes",
        description:
          "The chemistry that keeps you alive: nutrition, respiration and photosynthesis in green plants.",
        order: 3,
        lessons: [
          {
            id: "sci-ch3-l1",
            title: "Nutrition",
            summary:
              "How living things obtain and process food, from photosynthesis to your small intestine.",
            content: `Every living thing needs raw materials and energy to build, repair and run itself. Nutrition is the whole business of taking in food and putting it to work.

## Two Broad Modes

- **Autotrophic** organisms make their own food. Green plants use sunlight, carbon dioxide and water to build glucose — that is photosynthesis.
- **Heterotrophic** organisms eat ready-made food: animals, fungi and most bacteria. The useful sub-labels are herbivore, carnivore and omnivore, plus **saprophytes** (fungi feeding on dead matter) and **parasites** (organisms living off a host, like a tapeworm).

## Nutrition in a Single Cell

An **Amoeba** engulfs a food particle using finger-like extensions called **pseudopodia**, then digests it inside a **food vacuole** — a one-cell stomach.

## The Human Digestive Path

Food travels **mouth → oesophagus → stomach → small intestine → large intestine**:

- Saliva begins starch digestion; stomach juices attack proteins.
- The **small intestine** is the main site of digestion and absorption — its villi create a huge surface area for food to pass into the blood.
- The **large intestine** absorbs remaining water; what is left leaves as faeces.`,
            order: 1,
          },
          {
            id: "sci-ch3-l2",
            title: "Respiration",
            summary: "How cells unlock the energy in glucose — with and without oxygen.",
            content: `Respiration is the process by which cells release the energy stored in food. It happens in every cell of every living thing — it is the reason you eat and breathe.

## The Word Equation

**Glucose + Oxygen → Carbon dioxide + Water + Energy**

This **aerobic** (oxygen-using) breakdown releases the most energy, and the cell immediately stores it as **ATP**, its energy currency.

## Anaerobic Respiration

When oxygen cannot be supplied fast enough, cells break glucose down incompletely:

- In **human muscles** during a sprint: glucose → **lactic acid** + a little energy. The accumulating lactic acid causes the burning ache and cramp; heavy breathing afterwards helps clear it.
- In **yeast**: glucose → ethanol + carbon dioxide + a little energy. This is **fermentation** — the biology behind rising bread and brewing.

## Comparing the Two

Aerobic respiration releases **far more energy per glucose molecule** than anaerobic, but anaerobic works when oxygen simply cannot arrive quickly enough.

## Breathing Is Not Respiration

**Breathing** is the physical act of moving air in and out of the lungs; **respiration** is the chemical reaction inside every cell.`,
            order: 2,
          },
          {
            id: "sci-ch3-l3",
            title: "Photosynthesis",
            summary:
              "The equation, the ingredients and the leaf's green factories that feed nearly all life on Earth.",
            content: `Photosynthesis is how green plants convert light energy into chemical energy stored in glucose. Run the equation backwards and you have respiration — between them, the two processes power nearly the entire living world.

## The Balanced Equation

**6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂**, in the presence of sunlight and chlorophyll.

Read it aloud: six molecules of carbon dioxide plus six molecules of water build one molecule of glucose and release six molecules of oxygen.

## The Ingredients

- **Carbon dioxide** enters through tiny pores called **stomata** on the underside of leaves.
- **Water** rises from the roots through the xylem tissue.
- **Sunlight** is captured by **chlorophyll**, the green pigment packed inside **chloroplasts** — the true food factories of the leaf.

## What Limits It

Photosynthesis runs fastest when **light intensity, carbon dioxide concentration and temperature** all sit in the right range. Too little light or CO₂, or extremes of temperature, slow it down or stop it.

## Why It Matters

Plants make the food that feeds every food chain, and the **oxygen they release** is the supply that nearly all living things breathe.`,
            order: 3,
          },
        ],
        quiz: {
          id: "sci-ch3-quiz",
          title: "Life Processes Quiz",
          description: "Nutrition, respiration and photosynthesis.",
          durationMin: 10,
          questions: [
            {
              id: "sci-ch3-q1",
              prompt: "In aerobic respiration, glucose combines with oxygen to produce:",
              options: [
                "Carbon dioxide, water and energy",
                "Lactic acid and energy",
                "Glucose and oxygen",
                "Alcohol only",
              ],
              correctIndex: 0,
              explanation:
                "Aerobic respiration is glucose + oxygen → carbon dioxide + water + energy, releasing the most energy per glucose molecule.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch3-q2",
              prompt: "The immediate cause of muscle cramps after a fast sprint is:",
              options: [
                "Excess oxygen in the muscles",
                "Lactic acid build-up from anaerobic respiration",
                "Too much glucose in the muscles",
                "Chlorophyll accumulating in muscles",
              ],
              correctIndex: 1,
              explanation:
                "During intense running, muscles short of oxygen switch to anaerobic respiration, producing lactic acid. Its accumulation causes the burning ache and cramps.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch3-q3",
              prompt: "Which gas enters a leaf through the stomata for photosynthesis?",
              options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"],
              correctIndex: 2,
              explanation:
                "Carbon dioxide enters through the stomata — the tiny pores on the underside of leaves — as a raw material for photosynthesis.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch3-q4",
              prompt: "The pigment that absorbs light energy in plants is:",
              options: ["Haemoglobin", "Chlorophyll", "Melanin", "Keratin"],
              correctIndex: 1,
              explanation:
                "Chlorophyll, the green pigment packed inside chloroplasts, absorbs sunlight and powers the conversion of CO₂ and water into glucose.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "sci-ch3-q5",
              prompt:
                "In the balanced equation of photosynthesis, 6CO₂ + 6H₂O yield one glucose molecule plus how many molecules of oxygen?",
              options: ["3", "12", "1", "6"],
              correctIndex: 3,
              explanation:
                "The balanced equation is 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂, so six molecules of oxygen are released for every glucose molecule made.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // COURSE 3 — Code Campus
  // ─────────────────────────────────────────────────────────────
  {
    id: "cod",
    title: "Code Campus",
    subject: "Coding",
    gradeRange: "Class 6–10",
    track: "Coding",
    description:
      "Learn to build for the web from zero: programming thinking, HTML pages and JavaScript logic.",
    icon: "Code2",
    gradient: "from-rose-500 to-red-500",
    chapters: [
      {
        id: "cod-ch1",
        title: "Intro to Programming",
        description:
          "Think like a computer: precise instructions, the right order, and loops that repeat work for you.",
        order: 1,
        lessons: [
          {
            id: "cod-ch1-l1",
            title: "What Is a Program?",
            summary: "A program is a precise list of instructions a computer follows exactly.",
            content: `A computer is an obedient but literal-minded assistant: it does exactly what you tell it, not what you meant. A **program** is the list of instructions you give it, written in a language it understands.

## Instructions Must Be Precise

Telling a friend "draw a cat" works fine. Telling a computer "draw a cat" fails, because it needs concrete steps: draw a circle here, add two triangles on top, draw whiskers of this length. Computers follow instructions **exactly, and in order**.

## Programs Are Everywhere

- Games, chat apps and browsers are programs.
- Washing machines, traffic lights and lifts run programs on tiny chips.
- Every program follows the same pattern: **take input → process it → produce output**.

## Algorithms and Bugs

- An **algorithm** is a step-by-step plan for solving a problem — the recipe before the cooking.
- A **bug** is an error in a program, and **debugging** is finding and fixing it. Professional programmers spend most of their time debugging, not writing new code.

## What You Actually Need

Logic, patience and a habit of testing small pieces often — not genius-level mathematics.`,
            order: 1,
          },
          {
            id: "cod-ch1-l2",
            title: "Sequences Matter",
            summary: "Computers run instructions top to bottom — changing the order changes the result.",
            content: `The simplest program is a **sequence**: instructions executed one after another, top to bottom, exactly like a recipe. Every powerful program is built from this humble idea, so it pays to respect it.

## Order Changes Everything

Consider drawing a smiley face:

1. Draw a circle for the face.
2. Draw two eyes.
3. Draw a smile.

Swap steps 1 and 2 and the eyes get painted over — you end up with a blank circle. Same instructions, different order, completely different result.

## Everyday Sequences

- Making tea: boil water → add tea leaves → pour → add sugar. The wrong order ruins the cup.
- Logging in: enter password → verify it → open the account.
- A story is a sequence too; events out of order stop making sense.

## Writing Good Sequences

- Break the task into **small, single-purpose steps**.
- Do prerequisites first — steps that depend on others must come after them.
- **Trace** the sequence by hand, acting as the computer, to catch mistakes before running.

Sequence is the first of programming's three building blocks: **sequence, selection and repetition**.`,
            order: 2,
          },
          {
            id: "cod-ch1-l3",
            title: "Loops & Repetition",
            summary: "Loops let you repeat instructions without repeating yourself.",
            content: `Imagine writing "draw one petal" a hundred times to build a flower. Programmers refuse to repeat themselves — they use **loops** to make the computer repeat instructions instead.

## Why Loops?

- **Effort:** one line replaces a hundred copies of the same step.
- **Flexibility:** change 100 petals to 200 by editing a single number.
- **Safety:** fewer duplicated lines means fewer places for bugs to hide.

## The Two Classic Loops

- A **for loop** is count-controlled — it runs when you **know exactly how many times** to repeat: "for each of the 5 students, take attendance."
- A **while loop** is condition-controlled — it runs **as long as a condition stays true**: "keep stirring while the tea is too hot."

## Anatomy of a Loop

Every loop has three parts: an **initialisation** (set a counter), a **condition** (keep going while it is true) and an **update** (change the counter each pass). Forget the update in a while loop and you create an **infinite loop** — a program that never stops.

## Spotting Loop Opportunities

Ask yourself: could these steps be described as "do X, N times"? If yes, a loop belongs there.`,
            order: 3,
          },
        ],
        quiz: {
          id: "cod-ch1-quiz",
          title: "Programming Basics Quiz",
          description: "Programs, sequences, algorithms and loops.",
          durationMin: 8,
          questions: [
            {
              id: "cod-ch1-q1",
              prompt: "What is a bug?",
              options: [
                "A hardware failure",
                "An error in a program",
                "A computer virus",
                "A slow internet connection",
              ],
              correctIndex: 1,
              explanation:
                "A bug is an error in a program's code that makes it behave incorrectly; finding and fixing bugs is called debugging.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch1-q2",
              prompt: "A task must run exactly 12 times. Which construct fits best?",
              options: [
                "A while loop",
                "An if statement",
                "A for loop",
                "Twelve separate programs",
              ],
              correctIndex: 2,
              explanation:
                "A count-controlled for loop is designed for cases where the number of repetitions is known in advance, such as exactly 12 times.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch1-q3",
              prompt:
                "How many times does this loop print \"Hi\"? for (let i = 0; i < 3; i++) { print(\"Hi\") }",
              options: ["3", "2", "4", "0"],
              correctIndex: 0,
              explanation:
                "The loop runs for i = 0, 1 and 2 — three passes in total — so \"Hi\" prints three times before the condition i < 3 fails.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch1-q4",
              prompt: "An algorithm is best described as:",
              options: [
                "A step-by-step plan for solving a problem",
                "A programming language",
                "A type of computer",
                "An error message",
              ],
              correctIndex: 0,
              explanation:
                "An algorithm is a precise, step-by-step plan for solving a problem; a program is an algorithm written in a programming language.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch1-q5",
              prompt:
                "What is the likely mistake in: while (count < 5) { print(count) } ?",
              options: [
                "The print statement is wrong",
                "count is never updated, so the loop never ends",
                "while loops cannot print",
                "5 is an invalid number",
              ],
              correctIndex: 1,
              explanation:
                "Since count is never changed inside the loop, the condition count < 5 stays true forever, creating an infinite loop. Adding count = count + 1 inside the loop fixes it.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "cod-ch2",
        title: "Web Basics",
        description:
          "Build your first web page with HTML: the skeleton every site on the internet is made of.",
        order: 2,
        lessons: [
          {
            id: "cod-ch2-l1",
            title: "HTML Structure",
            summary: "Every web page shares one skeleton: doctype, html, head and body.",
            content: `Every web page you have ever visited is built on HTML. **HTML (HyperText Markup Language)** is not a programming language — it is a **markup language** that describes structure: this is a heading, this is a paragraph, this is an image.

## The Skeleton of Every Page

    <!DOCTYPE html>
    <html>
      <head>...</head>
      <body>...</body>
    </html>

- The **\`<!DOCTYPE html>\`** line tells the browser this is modern HTML.
- The **\`<html>\`** element wraps the entire page.
- The **\`<head>\`** element holds invisible settings: the page title, character set, links to styles.
- The **\`<body>\`** element holds everything the visitor actually sees and clicks.

## Head vs Body

Deciding what goes where is the first big skill: the page's name and settings belong in the head; headings, paragraphs, buttons and images belong in the body.

## How the Browser Works

It reads your file top to bottom and builds a tree of elements called the **DOM**, then paints it on screen. One missing closing tag can silently scramble the layout, so nest your elements carefully.`,
            order: 1,
          },
          {
            id: "cod-ch2-l2",
            title: "Tags, Elements & Attributes",
            summary: "Angle brackets, closing tags and the attributes that configure elements.",
            content: `HTML is written in **tags**, and tags usually travel in pairs. Master their grammar and you can read the source of any web page.

## Tag Syntax

- An **opening tag** looks like \`<p>\`; its **closing tag** repeats the name with a slash: \`</p>\`.
- Together with the content between them they form an **element**: \`<p>Hello!</p>\`.
- A few elements have no content and no closing tag — **void elements** such as \`<br>\` (line break) and \`<img>\` (image).

## Common Elements

- **Headings:** \`<h1>\` down to \`<h6>\`, largest to smallest.
- **Paragraphs:** \`<p>\`. **Lists:** \`<ul>\` wrapping \`<li>\` items.
- **Links:** \`<a>\`. **Images:** \`<img>\`. **Emphasis:** \`<strong>\` and \`<em>\`.

## Attributes

Attributes configure an element and live inside the opening tag as name="value" pairs:

- \`<a href="https://example.com">Visit</a>\` — **href** sets the link destination.
- \`<img src="cat.png" alt="A sleeping cat">\` — **src** names the image file, **alt** gives its text description.

Attributes never appear in the closing tag, and their values should sit in quotes.`,
            order: 2,
          },
          {
            id: "cod-ch2-l3",
            title: "Building Your First Page",
            summary: "Combine headings, paragraphs, lists and links into a real web page.",
            content: `Time to assemble everything into a genuine page. The goal: a simple "My Hobbies" page you could open in any browser.

## The Recipe

1. Open a plain text editor and save a new file as **index.html**.
2. Lay the skeleton: the DOCTYPE line, then \`<html>\` containing \`<head>\` and \`<body>\`.
3. Fill the body from top to bottom.

## A Filled-In Body

    <h1>My Hobbies</h1>
    <p>Three things I love doing after school.</p>
    <ul>
      <li>Playing cricket</li>
      <li>Reading comics</li>
      <li>Coding small games</li>
    </ul>
    <a href="about.html">More about me</a>

## How the Browser Reads It

The browser parses top to bottom, builds the **DOM** tree and paints it. A missing closing \`</ul>\` rarely crashes the page — the browser quietly guesses your intent — but guessing often means a mangled layout.

## Next Steps

Save the file and double-click it. Change the heading, add a paragraph, refresh. Fast, small iterations are exactly how real web developers work.`,
            order: 3,
          },
        ],
        quiz: {
          id: "cod-ch2-quiz",
          title: "Web Basics Quiz",
          description: "HTML structure, tags, attributes and your first page.",
          durationMin: 8,
          questions: [
            {
              id: "cod-ch2-q1",
              prompt: "What does HTML stand for?",
              options: [
                "HyperText Markup Language",
                "High Transfer Machine Language",
                "HyperTool Multi Language",
                "Home Text Making Language",
              ],
              correctIndex: 0,
              explanation:
                "HTML stands for HyperText Markup Language — it marks up the structure of content for the web.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch2-q2",
              prompt: "Which element contains the content visitors see on screen?",
              options: ["<head>", "<title>", "<body>", "<html>"],
              correctIndex: 2,
              explanation:
                "The body element holds everything visible on the page; the head holds settings such as the title, and html wraps both.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch2-q3",
              prompt: "Which tag creates the largest heading?",
              options: ["<h6>", "<head>", "<h3>", "<h1>"],
              correctIndex: 3,
              explanation:
                "Headings run from h1 (largest and most important) down to h6 (smallest).",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch2-q4",
              prompt: "In the link <a href=\"page.html\">Next</a>, what is href?",
              options: [
                "The visible text of the link",
                "An attribute that sets the link destination",
                "A closing tag",
                "The page title",
              ],
              correctIndex: 1,
              explanation:
                "href is an attribute — a name=\"value\" pair inside the opening tag — and it specifies where the link leads.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch2-q5",
              prompt: "Which of these is a void element (no closing tag)?",
              options: ["<p>", "<img>", "<a>", "<ul>"],
              correctIndex: 1,
              explanation:
                "img is a void element: it has no content between an opening and closing tag, so no closing tag is written for it.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "cod-ch3",
        title: "JavaScript Logic",
        description:
          "Give your pages a brain: variables, decisions and reusable functions.",
        order: 3,
        lessons: [
          {
            id: "cod-ch3-l1",
            title: "Variables & Data Types",
            summary: "Store values in variables and know the three types you will use daily.",
            content: `HTML builds the room; JavaScript switches on the lights. The first tool JavaScript hands you is the **variable** — a labelled box that stores a value your program can remember, inspect and change.

## Declaring Variables

- \`let score = 0;\` creates a variable you may reassign later.
- \`const name = "Asha";\` creates one whose value must not change — a constant.
- Naming rules: no spaces, cannot start with a digit, and **camelCase** is the convention — think \`highScore\`.

## The Everyday Types

- **string:** text in quotes — \`"hello"\`, \`"Asha"\`.
- **number:** integers and decimals alike — 7, 3.5, −2.
- **boolean:** exactly \`true\` or \`false\` — the type every decision runs on.

## Assigning and Updating

The equals sign means "store the right-hand side into the left-hand side":

    let lives = 3;
    lives = lives - 1;   // now 2

The old value is read, the arithmetic happens, and the result replaces it. This one pattern powers every scoreboard ever coded.

## Check a Type

Ask \`typeof score\` and JavaScript answers with the type's name, such as \`"number"\`.`,
            order: 1,
          },
          {
            id: "cod-ch3-l2",
            title: "Conditionals",
            summary: "Teach your program to choose with if, else and comparison operators.",
            content: `Programs become genuinely useful the moment they make decisions. A **conditional** runs one block of code when a condition is true and a different block when it is false.

## The if / else Shape

    if (score > 50) {
      result = "Pass";
    } else {
      result = "Try again";
    }

The condition inside the parentheses always boils down to a **boolean** — true or false — and only one of the two blocks ever runs.

## Comparison Operators

- **>** and **<** compare; **>=** and **<=** include equality.
- **===** checks equal value *and* equal type; **!==** checks "not equal".
- Prefer **===** over **==**, which silently converts types and causes subtle bugs.

## Chaining with else if

    if (marks >= 90) { grade = "A"; }
    else if (marks >= 75) { grade = "B"; }
    else { grade = "C"; }

The checks run **top to bottom** and stop at the first true one — order matters.

## Combining Conditions

Use **&&** (both sides must be true) and **||** (at least one true): \`if (age >= 13 && hasTicket)\`.`,
            order: 2,
          },
          {
            id: "cod-ch3-l3",
            title: "Functions",
            summary: "Package steps into named, reusable blocks that take inputs and return outputs.",
            content: `A **function** is a named block of code you define once and run — **call** — as many times as you like. Functions are how programs stay organised instead of becoming one endless scroll.

## Defining and Calling

    function greet() {
      console.log("Hello!");
    }
    greet();   // runs the block

Defining a function does nothing by itself; nothing happens until the call.

## Parameters and Arguments

**Parameters** are placeholders in the definition; **arguments** are the real values passed in:

    function double(n) {   // n is the parameter
      return n * 2;
    }
    double(4);             // 4 is the argument

Each call gets its own value of n, so \`double(4)\` evaluates to 8 and \`double(50)\` to 100.

## return

**return** hands a value back to whoever called the function **and stops the function immediately** — code after a return line never runs.

## Why Functions

- **Reuse:** write once, call everywhere.
- **Self-explanation:** a function named \`calculateTotal\` documents itself.
- **Testing:** small functions can be tested and debugged alone.`,
            order: 3,
          },
        ],
        quiz: {
          id: "cod-ch3-quiz",
          title: "JavaScript Logic Quiz",
          description: "Variables, conditionals and functions.",
          durationMin: 10,
          questions: [
            {
              id: "cod-ch3-q1",
              prompt: "After running: let x = 5; x = x + 2; — what is the value of x?",
              options: ["5", "7", "2", "10"],
              correctIndex: 1,
              explanation:
                "x starts at 5; the statement reads the old value, adds 2, and stores 7 back into x.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch3-q2",
              prompt: "Which data type holds only the values true and false?",
              options: ["string", "number", "boolean", "variable"],
              correctIndex: 2,
              explanation:
                "The boolean type has exactly two values, true and false, and every condition evaluates to it.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch3-q3",
              prompt: "What happens with: if (score > 50) … when score is exactly 50?",
              options: [
                "Runs the else block, because 50 > 50 is false",
                "Runs the if block, because 50 is included",
                "Crashes the program",
                "Runs both blocks",
              ],
              correctIndex: 0,
              explanation:
                "The strict greater-than operator excludes equality, so 50 > 50 is false and the else branch runs. Writing >= would include 50 in the if branch.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch3-q4",
              prompt: "What does the return statement do in a function?",
              options: [
                "Prints text on the screen",
                "Hands a value back to the caller and stops the function",
                "Restarts the function from the top",
                "Declares a new variable",
              ],
              correctIndex: 1,
              explanation:
                "return sends a value back to the code that called the function and ends the function immediately — lines after it never execute.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "cod-ch3-q5",
              prompt:
                "Given: function double(n) { return n * 2; } — what does double(4) evaluate to?",
              options: ["4", "6", "16", "8"],
              correctIndex: 3,
              explanation:
                "The argument 4 is copied into the parameter n, and the function returns n × 2 = 4 × 2 = 8.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // COURSE 4 — JEE Foundation
  // ─────────────────────────────────────────────────────────────
  {
    id: "jee",
    title: "JEE Foundation",
    subject: "Aptitude",
    gradeRange: "Class 9–10",
    track: "JEE Foundation",
    description:
      "Competitive-exam foundations built early: quantitative aptitude, logical reasoning and data interpretation.",
    icon: "Brain",
    gradient: "from-amber-500 to-red-500",
    chapters: [
      {
        id: "jee-ch1",
        title: "Quantitative Aptitude",
        description:
          "The arithmetic core of every competitive exam: percentages, ratios and speed–time–distance.",
        order: 1,
        lessons: [
          {
            id: "jee-ch1-l1",
            title: "Percentages",
            summary: "Per cent means per hundred — and fraction shortcuts make it fast.",
            content: `**Per cent** literally means "per hundred", so 25% is just another name for the fraction 25/100 = ¼. Competitive exams reward students who convert percentages into fractions instantly.

## Fraction–Percentage Allies

Memorise these pairs: ½ = 50%, ⅓ ≈ 33.3%, ¼ = 25%, ⅕ = 20%, ⅛ = 12.5%, 1/12 ≈ 8.3%.

## Percentage of a Quantity

30% of 250 = (30/100) × 250 = **75**. As a fraction it is 3/10 of 250 — same answer, far less writing.

## Increase and Decrease

- Increase by r%: multiply by (1 + r/100). An ₹800 shirt marked up 25% costs 800 × 1.25 = **₹1000**.
- Decrease by r%: multiply by (1 − r/100). A 20% discount on ₹800 gives 800 × 0.8 = **₹640**.

## Successive Changes

Apply changes one after another by multiplying:

₹1000 raised 10% then cut 10% becomes 1000 × 1.10 × 0.90 = **₹990**. Equal up-and-down percentages never cancel to zero; they leave a loss of (r/10)² % — here exactly 1%.

## Exam Habit

Convert every percentage to a fraction before computing. Aptitude papers choose numbers that cancel beautifully.`,
            order: 1,
          },
          {
            id: "jee-ch1-l2",
            title: "Ratio & Proportion",
            summary:
              "Compare quantities by parts, divide amounts fairly, and solve proportions by cross-multiplying.",
            content: `A **ratio** compares two quantities of the same kind using division, written a : b. A class with 14 girls and 10 boys has a girls-to-boys ratio of 14 : 10 = **7 : 5** after dividing both terms by 2.

## The Rules

- Ratios carry **no units** — both quantities are measured in the same unit, which cancels.
- Multiplying or dividing both terms by the same number leaves the ratio unchanged: 7 : 5 = 21 : 15.
- Order matters: girls : boys = 7 : 5 means boys : girls = 5 : 7.

## Dividing an Amount in a Ratio

Split ₹1200 between A and B in the ratio 2 : 3:

- Total parts = 2 + 3 = **5**, so one part = 1200 ÷ 5 = **240**.
- A receives 2 × 240 = **₹480** and B receives 3 × 240 = **₹720**. Check: 480 + 720 = 1200 ✓

## Proportion

Four quantities are **in proportion** when a : b = c : d. Cross-multiply to solve: ad = bc. So x : 4 = 6 : 8 gives 8x = 24, hence x = **3**.

## Where It Shows Up

Map scales, recipe scaling, profit sharing between partners and mixture problems — all ratio work in disguise.`,
            order: 2,
          },
          {
            id: "jee-ch1-l3",
            title: "Speed, Time & Distance",
            summary: "One triangle of formulas — plus the 5/18 trick for unit conversion.",
            content: `Every speed–time–distance question is one formula in different costumes: **Distance = Speed × Time**. Rearranged, Speed = Distance ÷ Time and Time = Distance ÷ Speed.

## Units First

- With speed in km/h and time in hours, distance lands in **kilometres**.
- To convert km/h into m/s, **multiply by 5/18**: 72 km/h = 72 × 5/18 = **20 m/s**.
- To go back from m/s to km/h, multiply by 18/5.

## A Worked Problem

A train covers 180 km in 3 hours. Speed = 180 ÷ 3 = **60 km/h**, which is 60 × 5/18 ≈ **16.7 m/s**.

## Average Speed

Average speed = **total distance ÷ total time** — never the simple average of the speeds. Suppose a car covers 60 km at 60 km/h (1 hour) and the next 60 km at 20 km/h (3 hours): 120 km in 4 hours gives **30 km/h**, though the naive average of the two speeds is 40.

## Equal-Distance Shortcut

For a journey split into two equal halves at speeds a and b, average speed = **2ab/(a + b)**. Halves at 40 and 60 km/h average 2 × 40 × 60 ÷ 100 = **48 km/h**.`,
            order: 3,
          },
        ],
        quiz: {
          id: "jee-ch1-quiz",
          title: "Quantitative Aptitude Drill",
          description: "Percentages, ratios and speed–time–distance under exam pressure.",
          durationMin: 12,
          questions: [
            {
              id: "jee-ch1-q1",
              prompt: "A shirt priced ₹400 is sold at a 25% discount. The selling price is:",
              options: ["₹375", "₹320", "₹300", "₹350"],
              correctIndex: 2,
              explanation:
                "A 25% discount leaves 75% of the price: 400 × 75/100 = ₹300 (equivalently, 25% of 400 = ₹100 off).",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch1-q2",
              prompt: "Two numbers are in the ratio 3 : 4 and their sum is 210. The smaller number is:",
              options: ["90", "120", "105", "84"],
              correctIndex: 0,
              explanation:
                "There are 3 + 4 = 7 parts in total, so each part is 210 ÷ 7 = 30. The smaller number is 3 × 30 = 90.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch1-q3",
              prompt: "A train travels 180 km in 3 hours. Its speed in m/s is approximately:",
              options: ["60", "3.6", "16.7", "54"],
              correctIndex: 2,
              explanation:
                "Speed = 180 ÷ 3 = 60 km/h. Converting units: 60 × 5/18 = 300/18 ≈ 16.7 m/s.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch1-q4",
              prompt: "A number is increased by 10% and then decreased by 10%. The net change is:",
              options: ["0%", "−1%", "+1%", "−2%"],
              correctIndex: 1,
              explanation:
                "Multiply the change factors: 1.10 × 0.90 = 0.99, which is 1% below the original. Equal up-and-down percentages always leave a small net loss.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch1-q5",
              prompt:
                "A car covers the first half of a journey at 40 km/h and the second half at 60 km/h. Its average speed is:",
              options: ["50 km/h", "45 km/h", "52 km/h", "48 km/h"],
              correctIndex: 3,
              explanation:
                "For two equal distances at speeds a and b, the average speed is the harmonic mean 2ab/(a + b) = 2 × 40 × 60 ÷ 100 = 48 km/h, not the arithmetic mean 50.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "jee-ch2",
        title: "Logical Reasoning",
        description:
          "Patterns, secret codes and family trees — the reasoning muscle every exam tests.",
        order: 2,
        lessons: [
          {
            id: "jee-ch2-l1",
            title: "Number Series",
            summary: "Find the pattern behind a sequence: differences, ratios, squares and mixed rules.",
            content: `A number series hides a rule, and your job is to expose it. Most exam series follow one of a handful of patterns, so solving becomes pattern-matching once you know the families.

## First Move: Differences

Subtract consecutive terms and study the results:

- 3, 7, 11, 15, … → differences are all 4 → keep **adding 4** (an arithmetic series).
- 2, 6, 12, 20, 30, … → differences 4, 6, 8, 10, growing by 2 → next difference 12 → next term **42**.
- If the differences of the differences are constant, a **square** (n²) is involved.

## Ratios

When terms grow fast, divide instead: 3, 6, 12, 24, … doubles each step, so the next term is **48** (a geometric series).

## Classic Hidden Rules

- **Squares:** 1, 4, 9, 16, 25, …
- **Cubes:** 1, 8, 27, 64, …
- **Alternating series:** two rules interleaved — inspect odd and even positions separately, as in 2, 10, 4, 20, 6, 30, …
- **Primes:** 2, 3, 5, 7, 11, 13, …

## Strategy Checklist

1. Compute differences, then differences of differences.
2. Test ratios.
3. Compare against squares, cubes and primes.
4. Split odd and even positions.`,
            order: 1,
          },
          {
            id: "jee-ch2-l2",
            title: "Coding–Decoding",
            summary: "Crack letter-shift codes by numbering the alphabet and tracking the shift.",
            content: `Coding–decoding questions scramble words by a secret rule and hand you one worked example. Decode the example, apply the same rule to the target word, done.

## Letter Positions

Number the alphabet: A = 1, B = 2, … Z = 26. Also learn the **reverse** mapping, Z = 1, Y = 2, … A = 26, for reversed codes.

## The Shift Code

If **CAT → DBU**, each letter moved forward by one position: C→D, A→B, T→U. So **DOG → EPH**. Shifts can be +2, −3, or wrap around the alphabet, where Z + 1 = A.

## Reverse Coding

If **TREE → EERT**, the rule is "write the letters backwards". Rules are often combined: reverse the word, then shift each letter.

## Number Coding

Each letter becomes its position: **CAB → 3-1-2**. Words can also be coded by totals: with A = 1, the word CAB totals 3 + 1 + 2 = **6**.

## Substitution Coding

Whole words swap meanings: given "sky is called water", every appearance of **sky** must be read as water.

## Strategy

Write the example with letter positions, compute each shift, and verify the rule on one full letter before applying it to the answer word.`,
            order: 2,
          },
          {
            id: "jee-ch2-l3",
            title: "Blood Relations",
            summary: "Draw the family tree, place yourself at the centre, and decode pointing puzzles.",
            content: `Blood-relation puzzles read like tongue twisters, but they collapse the moment you stop juggling sentences in your head and start **drawing a family tree**.

## The Toolbox

- Mark **males as squares** and **females as circles** (or + and −).
- A horizontal line joins a **married couple**; children hang below their parents.
- Place **yourself** at the bottom: every "my" in the question is measured from you.

## Decode Sentence by Sentence

"My grandfather's only son" = my **father** — a grandfather's only son must be the parent who is his son. But "my father's only daughter" could be myself or my sister; note the ambiguity exams love.

## A Worked Puzzle

*Pointing to a photograph, Ram says: "She is the daughter of my grandfather's only son."*

- Ram's grandfather's only son = Ram's **father**.
- The daughter of Ram's father = Ram's **sister**.

## Watch Out For

- "Only son" and "only daughter" lock relationships tightly.
- Never assume gender from a name — Kim and Alex help no one.
- Learn the vocabulary: maternal uncle, paternal aunt, niece, nephew, sister-in-law.`,
            order: 3,
          },
        ],
        quiz: {
          id: "jee-ch2-quiz",
          title: "Logical Reasoning Sprint",
          description: "Series, codes and family trees — spot the rule fast.",
          durationMin: 12,
          questions: [
            {
              id: "jee-ch2-q1",
              prompt: "Find the next term: 2, 6, 12, 20, 30, ?",
              options: ["40", "42", "44", "36"],
              correctIndex: 1,
              explanation:
                "The differences are 4, 6, 8, 10 and grow by 2, so the next difference is 12, giving 30 + 12 = 42. The hidden rule is n(n + 1): 1×2, 2×3, 3×4, 4×5, 5×6, 6×7 = 42.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch2-q2",
              prompt: "If CAT is coded as DBU, then DOG is coded as:",
              options: ["EPH", "EPG", "DPH", "FQI"],
              correctIndex: 0,
              explanation:
                "The example shifts every letter forward by one position (C→D, A→B, T→U). Applying the same +1 shift to DOG gives E, P, H — EPH.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch2-q3",
              prompt: "Find the next term: 1, 4, 9, 16, ?",
              options: ["20", "24", "25", "36"],
              correctIndex: 2,
              explanation:
                "The terms are the perfect squares 1², 2², 3², 4², so the next term is 5² = 25.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch2-q4",
              prompt:
                "Pointing to a photograph, Ram says, \"She is the daughter of my grandfather's only son.\" How is the girl related to Ram?",
              options: ["His sister", "His cousin", "His aunt", "His mother"],
              correctIndex: 0,
              explanation:
                "Ram's grandfather's only son must be Ram's father, and the daughter of Ram's father is Ram's sister.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch2-q5",
              prompt: "If A = 1, B = 2, C = 3 …, then the sum of the letters in the word CAB is:",
              options: ["8", "5", "7", "6"],
              correctIndex: 3,
              explanation: "With A = 1, B = 2 and C = 3, the letters of CAB total 3 + 1 + 2 = 6.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
      {
        id: "jee-ch3",
        title: "Data Interpretation",
        description:
          "Turn bars, pies and averages into answers — the skill of reading numbers fast.",
        order: 3,
        lessons: [
          {
            id: "jee-ch3-l1",
            title: "Bar Graphs",
            summary: "Read scales, compare bars and pull exact values from bar charts.",
            content: `A **bar graph** turns a table into a picture: each bar's **height** (or length) is proportional to the value it represents. Exams test whether you can read one quickly and accurately.

## Reading a Bar Graph

1. Read the **title** — what is being compared?
2. Check the **axes**: categories on one axis, values on the other.
3. Find the **scale**: does one grid square stand for 10 units? 100? Misreading the scale is the number-one error.
4. Measure each bar against it.

## Sample Data

Books sold at a stall — Mon 20, Tue 35, Wed 25, Thu 40, Fri 30:

- **Maximum:** Thursday (40). **Minimum:** Monday (20).
- Total = 20 + 35 + 25 + 40 + 30 = **150**.
- Days above 25: Tuesday, Thursday, Friday → **3 days**.

## Comparison Skills

- Differences: Thursday − Monday = 40 − 20 = **20**.
- Share: Tuesday's 35 out of 150 = 35/150 × 100 ≈ **23.3%**.
- A **double bar graph** compares two series side by side — keep a finger on which colour is which.

## Sanity Check

Add the bars roughly in your head first; if the precise total disagrees wildly, you misread the scale.`,
            order: 1,
          },
          {
            id: "jee-ch3-l2",
            title: "Pie Charts",
            summary: "A circle of 360° where every slice is a percentage of the whole.",
            content: `A **pie chart** shows how a total splits into parts. The whole circle measures **360°**, so each slice's angle is simply its share of 360°.

## The Master Formula

**Central angle = (part ÷ whole) × 360°**

If 25% of students prefer cricket, that slice measures 25% × 360° = **90°**. A slice of 108° represents 108/360 = **30%** of the data.

## Conversions You Must Own

- Fraction to degrees: one-fifth of the total → 360 ÷ 5 = **72°**.
- Degrees to fraction: 45° → 45/360 = **⅛**.
- Percentage to degrees: multiply by 3.6, since 360° ÷ 100 = 3.6.
- Slice value: (angle ÷ 360) × total. A 90° slice of 720 students = ¼ × 720 = **180 students**.

## Exam Moves

- A pie labelled in **percentages** must total 100%.
- A pie labelled in **degrees** must total 360°.
- The overall total usually hides in a caption line — grab it before answering.

## Watch Out

Never compare angles across two pies with different totals: 90° of 100 items is smaller than 45° of 400 items.`,
            order: 2,
          },
          {
            id: "jee-ch3-l3",
            title: "Averages",
            summary: "The mean as a fair share, plus weighted averages and missing-value tricks.",
            content: `The **average**, or arithmetic mean, is the fair share each value would receive if the total were shared equally:

**Average = Sum of observations ÷ Number of observations**

## Quick Examples

- The average of 4, 8, 10 and 14 is (4 + 8 + 10 + 14) ÷ 4 = 36 ÷ 4 = **9**.
- If the mean of five numbers is 12, their **sum must be 5 × 12 = 60**.

## The Missing-Value Trick

Four of five numbers are 10, 10, 12 and 14, and the mean is 12. Required total = 5 × 12 = **60**; the known four add to 46; the missing number is 60 − 46 = **14**. Always convert a mean into a total before anything else.

## Weighted Averages

When groups differ in size, weight each mean by its count. If 30 boys average 60 marks and 20 girls average 70, the class average = (30 × 60 + 20 × 70) ÷ 50 = 3200 ÷ 50 = **64**.

## Two Quick Relatives

- **Median:** the middle value once the data is arranged in order.
- **Mode:** the most frequent value.

One extreme value drags the mean but barely moves the median — the reason income reports prefer the median.`,
            order: 3,
          },
        ],
        quiz: {
          id: "jee-ch3-quiz",
          title: "Data Interpretation Test",
          description: "Read bars, pies and averages like an exam topper.",
          durationMin: 12,
          questions: [
            {
              id: "jee-ch3-q1",
              prompt:
                "In a pie chart, a category occupying 25% of the data has a central angle of:",
              options: ["25°", "45°", "90°", "180°"],
              correctIndex: 2,
              explanation:
                "The central angle = (25 ÷ 100) × 360° = 90°. Equivalently, 90° is one quarter of the full circle.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch3-q2",
              prompt: "The average of 4, 8, 10 and 14 is:",
              options: ["9", "8", "10", "36"],
              correctIndex: 0,
              explanation: "The sum is 4 + 8 + 10 + 14 = 36, and 36 ÷ 4 = 9.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch3-q3",
              prompt:
                "A stall sold books from Monday to Friday: 20, 35, 25, 40, 30. On how many days were more than 25 books sold?",
              options: ["2", "3", "4", "5"],
              correctIndex: 1,
              explanation:
                "Only Tuesday (35), Thursday (40) and Friday (30) exceed 25, so 3 days qualify — Wednesday's 25 does not count.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch3-q4",
              prompt:
                "The mean of five numbers is 12. Four of them are 10, 10, 12 and 14. The fifth number is:",
              options: ["12", "16", "14", "10"],
              correctIndex: 2,
              explanation:
                "The five numbers must total 5 × 12 = 60. The known four sum to 46, so the fifth is 60 − 46 = 14.",
              marks: 3,
              negativeMarks: 1,
            },
            {
              id: "jee-ch3-q5",
              prompt:
                "In a pie chart of 720 students, the sector for a sport measures 90°. How many students chose that sport?",
              options: ["90", "180", "200", "240"],
              correctIndex: 1,
              explanation:
                "A 90° sector is 90/360 = ¼ of the circle, and ¼ of 720 students is 180.",
              marks: 3,
              negativeMarks: 1,
            },
          ],
        },
      },
    ],
  },
];
