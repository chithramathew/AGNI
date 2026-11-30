"use client";

import * as React from "react";
import {
  ExternalLink,
  BookOpen,
  GraduationCap,
  School,
  Globe,
  Scale,
  Sparkles,
  Lightbulb,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAgniStore } from "@/lib/store";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Licence =
  | "CC BY"
  | "CC BY-SA"
  | "CC BY-NC"
  | "CC BY-NC-SA"
  | "NCERT terms"
  | "Platform terms"
  | "Varies";

interface Resource {
  name: string;
  url: string;
  desc: string;
  licence: Licence;
  note?: string;
}

interface Group {
  id: string;
  title: string;
  icon: React.ReactNode;
  blurb: string;
  resources: Resource[];
}

const GROUPS: Group[] = [
  {
    id: "india",
    title: "Standard 1–12 (India)",
    icon: <School className="h-5 w-5" />,
    blurb: "Indian national & state curriculum sources. Link or read — don't bundle.",
    resources: [
      {
        name: "NCERT ePathshala",
        url: "https://epathshala.nic.in/",
        desc: "Digital textbooks, audio-visual and supplementary resources, elementary to senior secondary, multilingual.",
        licence: "NCERT terms",
        note: "Download & share 'as is' non-commercially with attribution. Link or read — don't rewrite or bundle in AGNI.",
      },
      {
        name: "DIKSHA",
        url: "https://diksha.gov.in/",
        desc: "National platform with videos, worksheets and textbooks for K-12 aligned to the national curriculum.",
        licence: "Platform terms",
        note: "Check terms before taking content out of the app.",
      },
      {
        name: "NROER",
        url: "https://nroer.gov.in/",
        desc: "National Repository of Open Educational Resources — the most openly licensed Indian source.",
        licence: "CC BY-SA",
        note: "CC BY-SA 3.0 — the most reusable Indian source. Confirm the site is live before relying on it.",
      },
      {
        name: "NIOS",
        url: "https://www.nios.ac.in/",
        desc: "National Institute of Open Schooling materials.",
        licence: "Platform terms",
        note: "Verify licence per resource.",
      },
      {
        name: "Kerala Samagra",
        url: "https://samagra.kite.kerala.gov.in/",
        desc: "Kerala-syllabus textbooks and videos.",
        licence: "Platform terms",
        note: "State SCERT portal — verify terms.",
      },
    ],
  },
  {
    id: "global",
    title: "Global school (K-12)",
    icon: <Globe className="h-5 w-5" />,
    blurb: "Well-known free sources for school-level science, maths and simulations.",
    resources: [
      {
        name: "Khan Academy",
        url: "https://www.khanacademy.org/",
        desc: "Videos and exercises for maths, science and more, K-12.",
        licence: "CC BY-NC-SA",
        note: "CC BY-NC-SA 3.0 US — non-commercial, share-alike. Link or read; don't bundle.",
      },
      {
        name: "CK-12",
        url: "https://www.ck12.org/",
        desc: "Free flexbooks and interactives for science and maths.",
        licence: "CC BY-NC",
        note: "Verify licence per text.",
      },
      {
        name: "PhET Interactive Simulations",
        url: "https://phet.colorado.edu/",
        desc: "Interactive math and science simulations.",
        licence: "CC BY",
        note: "One of the most reusable — verify per resource.",
      },
      {
        name: "Wikibooks",
        url: "https://en.wikibooks.org/",
        desc: "Open-content textbooks, community-written.",
        licence: "CC BY-SA",
      },
      {
        name: "Wikiversity",
        url: "https://en.wikiversity.org/",
        desc: "Open learning community and resources.",
        licence: "CC BY-SA",
      },
      {
        name: "OER Commons",
        url: "https://oercommons.org/",
        desc: "Searchable library of open educational resources, K-12 to higher ed.",
        licence: "Varies",
        note: "Varies by resource — check each item.",
      },
      {
        name: "Open Textbook Library",
        url: "https://open.umn.edu/opentextbooks",
        desc: "Free, peer-reviewed open textbooks.",
        licence: "Varies",
        note: "Varies by book — check each title.",
      },
    ],
  },
  {
    id: "college",
    title: "College & university",
    icon: <GraduationCap className="h-5 w-5" />,
    blurb: "Free peer-reviewed textbooks, full courses and lecture materials.",
    resources: [
      {
        name: "OpenStax",
        url: "https://openstax.org/",
        desc: "Free, peer-reviewed textbooks for common college courses.",
        licence: "CC BY-NC-SA",
        note: "Check each book's page — older texts were CC BY.",
      },
      {
        name: "MIT OpenCourseWare",
        url: "https://ocw.mit.edu/",
        desc: "Nearly all MIT on-campus course content: lecture notes, exams, videos.",
        licence: "Varies",
        note: "Creative Commons; licence varies by course.",
      },
      {
        name: "LibreTexts",
        url: "https://libretexts.org/",
        desc: "Open textbooks across disciplines.",
        licence: "Varies",
        note: "Various CC licences — check each text.",
      },
      {
        name: "Saylor Academy",
        url: "https://learn.saylor.org/",
        desc: "Free open textbooks and courses.",
        licence: "CC BY-NC",
      },
      {
        name: "OpenLearn (Open University)",
        url: "https://www.open.edu/openlearn/",
        desc: "Free short courses from The Open University.",
        licence: "CC BY-NC-SA",
      },
    ],
  },
  {
    id: "india-uni",
    title: "Indian university",
    icon: <BookOpen className="h-5 w-5" />,
    blurb: "National portals for higher education in India.",
    resources: [
      {
        name: "SWAYAM",
        url: "https://swayam.gov.in/",
        desc: "Indigenous MOOCs platform — courses from India's top educators.",
        licence: "Platform terms",
      },
      {
        name: "NPTEL",
        url: "https://nptel.ac.in/",
        desc: "Engineering, science & humanities video courses from IITs/IISc.",
        licence: "Varies",
        note: "Many videos CC-licensed, others not — verify per video.",
      },
      {
        name: "e-PG Pathshala",
        url: "https://epgp.inflibnet.ac.in/",
        desc: "Postgraduate e-content across subjects.",
        licence: "Platform terms",
      },
      {
        name: "NDLI",
        url: "https://ndl.iitkgp.ac.in/",
        desc: "National Digital Library of India — curated educational content.",
        licence: "Varies",
      },
    ],
  },
];

const LICENCE_TONE: Record<Licence, string> = {
  "CC BY": "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
  "CC BY-SA": "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
  "CC BY-NC": "border-amber-500/40 text-amber-600 dark:text-amber-400",
  "CC BY-NC-SA": "border-amber-500/40 text-amber-600 dark:text-amber-400",
  "NCERT terms": "border-amber-500/40 text-amber-600 dark:text-amber-400",
  "Platform terms": "border-orange-500/40 text-orange-600 dark:text-orange-400",
  Varies: "border-muted-foreground/40 text-muted-foreground",
};

export function ResourcesView() {
  const setSection = useAgniStore((s) => s.setSection);
  const [query, setQuery] = React.useState("");

  const filtered = GROUPS.map((g) => ({
    ...g,
    resources: g.resources.filter(
      (r) =>
        r.name.toLowerCase().includes(query.toLowerCase()) ||
        r.desc.toLowerCase().includes(query.toLowerCase())
    ),
  })).filter((g) => g.resources.length > 0);

  return (
    <div className="space-y-6">
      {/* hero / guidance */}
      <Card className="overflow-hidden border-border/60">
        <div className="agni-glow relative">
          <CardContent className="relative p-6">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold">Free, openly-licensed learning sources</h2>
                <p className="text-sm text-muted-foreground">
                  AGNI links to these sources — it does <strong>not</strong> copy or bundle their
                  content. Each card shows the licence so you know what you can do with the material.
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Guidance
                    icon={<Scale className="h-4 w-4" />}
                    title="Link or fetch"
                    body="Show NCERT, Khan Academy & OpenStax from their own sites, or let the learner upload material."
                  />
                  <Guidance
                    icon={<Sparkles className="h-4 w-4" />}
                    title="Safest to embed"
                    body="Only CC BY and CC BY-SA sources (e.g. NROER if live). NC licences block commercial use."
                  />
                  <Guidance
                    icon={<Lightbulb className="h-4 w-4" />}
                    title="AI writes your own"
                    body="Use books as syllabus guides; have AGNI's hybrid model generate original practice questions."
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </div>
      </Card>

      {/* search */}
      <div className="flex items-center gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sources…"
          className="max-w-sm"
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSection("quiz");
            toast.info("Quiz Arena", {
              description: "Generate original AI practice questions from any topic.",
            });
          }}
        >
          <Sparkles className="mr-1.5 h-4 w-4 text-primary" /> Generate practice
        </Button>
      </div>

      {/* groups */}
      <div className="space-y-6">
        {filtered.map((g) => (
          <section key={g.id}>
            <div className="mb-3 flex items-center gap-2">
              <span className="text-primary">{g.icon}</span>
              <h3 className="text-base font-semibold">{g.title}</h3>
              <Badge variant="secondary" className="text-[10px]">
                {g.resources.length}
              </Badge>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">{g.blurb}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.resources.map((r) => (
                <a
                  key={r.name}
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex flex-col rounded-lg border border-border/60 bg-card/40 p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold">{r.name}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="mt-1 flex-1 text-xs text-muted-foreground">{r.desc}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn("text-[10px]", LICENCE_TONE[r.licence])}
                    >
                      {r.licence}
                    </Badge>
                  </div>
                  {r.note && (
                    <p className="mt-2 rounded bg-muted/40 p-2 text-[11px] leading-relaxed text-muted-foreground">
                      {r.note}
                    </p>
                  )}
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* footer note */}
      <Card>
        <CardContent className="p-4">
          <p className="text-xs text-muted-foreground">
            <strong className="text-foreground">Licence note:</strong> AGNI is an open-source
            (Apache-2.0) learning app. It does not redistribute third-party educational content.
            Always verify a source&apos;s current licence on its own page before reuse.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Guidance({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/40 p-3">
      <div className="mb-1 flex items-center gap-1.5 text-primary">
        {icon}
        <span className="text-xs font-semibold">{title}</span>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
