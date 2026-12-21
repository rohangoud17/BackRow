import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { Icon, Link, Pill, Tag, ThemeToggle } from "../components/ui";
import type { IconName } from "../theme/icons";
import "../styles/about.css";

/*
 * The page to send to someone who has never seen Backrow. Static: it talks to
 * no backend. Every claim here is one the project can back up (load test,
 * latency measurements, license); add nothing it can't.
 */

const EMAIL = "rveerank@gmu.edu";
const GITHUB = "https://github.com/rohangoud17/BackRow";
const PILOT_MAILTO = `mailto:${EMAIL}?subject=${encodeURIComponent("Backrow pilot")}`;

const TITLE = "About Backrow: live Q&A and polls for lectures";
const DESCRIPTION =
  "Live Q&A and polls for lectures, plus an AI assistant that answers only from your course materials, with citations.";

const STEPS = [
  { title: "Open a session", text: "The presenter starts a session and gets a room code." },
  { title: "Students join", text: "From any device, with the room code. No account needed." },
  { title: "Everything updates live", text: "Questions, votes and answers update on every screen." },
];

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "chat",
    title: "Anonymous Q&A with upvoting",
    text: "Quieter students can ask without their name attached. Upvotes bring what matters most to the class to the top.",
  },
  {
    icon: "poll",
    title: "Live polls",
    text: "Results move on every screen as votes come in.",
  },
  {
    icon: "sparkle",
    title: "Course assistant",
    text: "Answers come only from the materials the professor uploads, with citations to the source. It is not general internet AI.",
  },
  {
    icon: "question",
    title: "Confusion insights",
    text: "Shows the professor what the class is most confused about.",
  },
];

const STATS = [
  { value: "~35 ms", label: "Real-time delivery" },
  { value: "200/200", label: "Votes counted with 200 simultaneous students in a load test" },
  { value: "~2.5 s", label: "For a cited answer from the course assistant" },
];

export function About() {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);
  useDocumentMeta(TITLE, DESCRIPTION);

  return (
    <div className="about" ref={root}>
      <header className="about-head">
        <Link to="/" className="wordmark about-home" aria-label="Backrow home">
          Backrow
        </Link>
        <div className="about-actions">
          <ThemeToggle />
          <Link to="/present" className="btn btn-outline btn-caps about-present">
            I'm presenting
          </Link>
        </div>
      </header>

      <main>
        <section className="about-hero about-wrap" aria-labelledby="about-title">
          <div className="about-hero-copy">
            <p className="about-eyebrow">
              <span className="dot about-live" aria-hidden="true" />
              Live classroom engagement
            </p>
            <h1 id="about-title" className="about-title">
              Every question in your lecture, answered.
            </h1>
            <p className="about-lede">{DESCRIPTION}</p>
            <div className="about-ctas">
              <Link to="/" className="btn btn-primary btn-caps about-cta">
                Join a session
                <Icon name="arrowRight" size={18} strokeWidth={2.4} />
              </Link>
              <a href={PILOT_MAILTO} className="btn btn-outline btn-caps about-cta">
                Pilot it in your course
              </a>
            </div>
          </div>
          <QaMock />
        </section>

        <section className="about-section" aria-labelledby="how-title">
          <div className="about-wrap">
            <SectionHead id="how-title" kicker="How it works" title="Three steps, no setup for students." />
            <ol className="about-steps">
              {STEPS.map((s, i) => (
                <li key={s.title} className="about-step reveal">
                  <span className="about-step-n" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="about-h3">{s.title}</h3>
                  <p className="about-text">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="about-section" aria-labelledby="features-title">
          <div className="about-wrap">
            <SectionHead id="features-title" kicker="Features" title="What students and professors get." />
            <ul className="about-features">
              {FEATURES.map((f) => (
                <li key={f.title} className="card about-feature reveal">
                  <span className="about-feature-icon" aria-hidden="true">
                    <Icon name={f.icon} size={20} />
                  </span>
                  <h3 className="about-h3">{f.title}</h3>
                  <p className="about-text">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="about-section" aria-labelledby="stats-title">
          <div className="about-wrap">
            <SectionHead id="stats-title" kicker="Performance" title="Built to hold up." />
            <dl className="about-stats">
              {STATS.map((s) => (
                <div key={s.value} className="about-stat reveal">
                  <dt className="about-stat-label">{s.label}</dt>
                  <dd className="about-stat-value">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="about-section" aria-labelledby="trust-title">
          <div className="about-wrap">
            <SectionHead id="trust-title" kicker="Trust" title="Free, open and private by default." />
            <ul className="about-trust">
              <li className="about-trust-item reveal">
                <Icon name="check" size={18} strokeWidth={2.4} className="about-check" />
                <p className="about-text">
                  Free and open source under the Apache-2.0 license.{" "}
                  <a className="about-link" href={GITHUB}>
                    Read the code on GitHub
                  </a>
                  .
                </p>
              </li>
              <li className="about-trust-item reveal">
                <Icon name="check" size={18} strokeWidth={2.4} className="about-check" />
                <p className="about-text">Students join with an anonymous room code. There are no student accounts.</p>
              </li>
              <li className="about-trust-item reveal">
                <Icon name="check" size={18} strokeWidth={2.4} className="about-check" />
                <p className="about-text">The text of student questions isn't written to logs.</p>
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="about-foot">
        <div className="about-wrap about-foot-inner">
          <p className="about-brand">
            <Icon name="logo" size={20} strokeWidth={2.4} />
            <span className="wordmark about-foot-mark">Backrow</span>
          </p>
          <p className="about-text">Built by Rohan Veeranki, a CS student at George Mason University.</p>
          <ul className="about-foot-links">
            <li>
              <a className="about-link" href={`mailto:${EMAIL}`}>
                {EMAIL}
              </a>
            </li>
            <li>
              <a className="about-link" href={GITHUB}>
                GitHub
              </a>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}

function SectionHead({ id, kicker, title }: { id: string; kicker: string; title: string }) {
  return (
    <div className="about-section-head">
      <p className="about-kicker">{kicker}</p>
      <h2 id={id} className="about-h2">
        {title}
      </h2>
    </div>
  );
}

/**
 * A CSS mock of the audience question list, drawn with the app's own tokens.
 * TODO: swap for real product screenshots (audience phone view and presenter
 * console) once there are ones fit to publish. Give them explicit width and
 * height so they don't shift the layout, and keep them small (WebP, under
 * ~150 KB each).
 */
function QaMock() {
  return (
    <figure
      className="about-mock"
      role="img"
      aria-label="Example of the student view: questions ranked by upvotes, the top one marked answered in class, and a course assistant answer citing the lecture slides."
    >
      <div className="about-mock-head" aria-hidden="true">
        <div>
          <span className="about-mock-kicker">Live session</span>
          <span className="about-mock-code">K7MXQP</span>
        </div>
        <Pill tone="live">Live</Pill>
      </div>
      <ol className="about-mock-list" aria-hidden="true">
        <MockQuestion votes={24} text="Why does the loop invariant still hold after the swap?">
          <Tag tone="green">Answered in class</Tag>
        </MockQuestion>
        <MockQuestion votes={17} text="Is the midterm cumulative?" />
        <MockQuestion votes={9} text="Can you go over slide 14 again?">
          <Tag tone="accent" caps>
            New
          </Tag>
        </MockQuestion>
      </ol>
      <div className="about-mock-answer" aria-hidden="true">
        <span className="about-mock-answer-head">
          <Icon name="sparkle" size={14} />
          Course assistant
        </span>
        <p>The invariant holds because every element left of i is already sorted.</p>
        <span className="about-mock-cite">
          <Icon name="file" size={12} />
          Lecture 6 slides, p. 12
        </span>
      </div>
    </figure>
  );
}

function MockQuestion({ votes, text, children }: { votes: number; text: string; children?: React.ReactNode }) {
  return (
    <li className="about-mock-q">
      <span className="about-mock-vote">
        <Icon name="up" size={14} strokeWidth={2.4} />
        {votes}
      </span>
      <span className="about-mock-q-body">
        <span className="about-mock-q-text">{text}</span>
        {children && <span className="about-mock-q-meta">{children}</span>}
      </span>
    </li>
  );
}

/**
 * Sets the tab title and meta description while the page is shown, and puts
 * the previous ones back on leaving. The Open Graph tags that link previews
 * read are static, in index.html: crawlers don't run the app's script.
 */
function useDocumentMeta(title: string, description: string): void {
  useEffect(() => {
    const meta = document.querySelector('meta[name="description"]');
    const prevTitle = document.title;
    const prevDescription = meta?.getAttribute("content");
    document.title = title;
    meta?.setAttribute("content", description);
    return () => {
      document.title = prevTitle;
      if (meta && prevDescription != null) meta.setAttribute("content", prevDescription);
    };
  }, [title, description]);
}

/**
 * Fades `.reveal` elements in as they scroll into view. The hidden starting
 * state only applies once this has run (the `js-reveal` class) and only when
 * the user hasn't asked for reduced motion (about.css), so without script,
 * IntersectionObserver or motion, everything is simply visible. It changes
 * opacity and transform only, so nothing shifts the layout.
 */
function useReveal(root: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const items = Array.from(el.querySelectorAll(".reveal"));
    const show = (item: Element) => {
      item.classList.add("is-in");
      io.unobserve(item);
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        for (const e of entries) if (e.isIntersecting) show(e.target);
        // A jump (End key, a fast fling) can carry items past the viewport
        // between two samples: show anything already above it too.
        for (const item of items) if (item.getBoundingClientRect().bottom < 0) show(item);
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    items.forEach((item) => io.observe(item));
    el.classList.add("js-reveal");
    return () => {
      io.disconnect();
      el.classList.remove("js-reveal");
    };
  }, [root]);
}
