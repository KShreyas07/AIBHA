import { Link } from "react-router-dom";
import Logo from "../components/Logo";
import { BarChart3, Compass, FlaskConical, Gauge, Lightbulb, MessageCircle, Target, TrendingUp, Wallet } from "lucide-react";

const FEATURES = [
  { icon: Gauge, title: "Business Health Score", desc: "A 0-100 score across growth, profit, cash, inventory, debt and customers, validated against real outcomes." },
  { icon: Lightbulb, title: "AI Action Planner", desc: "Recommendations ranked by estimated yearly impact, with confidence and effort for each." },
  { icon: Wallet, title: "Cash Runway Warning", desc: "How many months your cash lasts at the current burn rate, with an alert before it gets tight." },
  { icon: TrendingUp, title: "Forecasting", desc: "6 and 12-month projections for revenue, profit, expenses and cash, from the best model for your data." },
  { icon: FlaskConical, title: "Digital Twin", desc: "Try a price rise, a cost cut or new funding and see what it does to your score before you commit." },
  { icon: Target, title: "Goal Tracking", desc: "Set a target and see whether you're on track to hit it by your deadline." },
  { icon: Compass, title: "AI Briefing", desc: "Four specialist agents review cash, risk, growth and goals, then sum it up in one briefing." },
  { icon: MessageCircle, title: "AI CFO", desc: "Ask about your numbers in plain English; it remembers the conversation." },
  { icon: BarChart3, title: "Industry Benchmarking", desc: "See how your margins and ratios compare with your industry's averages." },
];

// Icon tiles cycle through soft tints, as in the TrafficTrace tools grid.
const TINTS = [
  "bg-brand-50 text-brand-600", "bg-orange-50 text-orange-600", "bg-emerald-50 text-emerald-600",
  "bg-violet-50 text-violet-600", "bg-rose-50 text-rose-600", "bg-sky-50 text-sky-600",
];

const STATS = [
  { value: "12", label: "financial ratios engineered automatically from your uploads" },
  { value: "0–100", label: "weighted Business Health Score, validated against real outcomes" },
  { value: "6 & 12mo", label: "AI-selected revenue, profit, expense & cash flow forecasts" },
];

// An example exchange with the AI CFO, floating beside the headline.
const CHAT = [
  { from: "you", text: "How healthy is my business?", pos: "left-0 top-4", delay: "0s" },
  { from: "ai", text: "Health score 82 — Healthy. Margins are up 4% this quarter.", pos: "right-0 top-24", delay: "1.2s" },
  { from: "you", text: "How long will my cash last?", pos: "left-6 top-[13.5rem]", delay: "0.6s" },
  { from: "ai", text: "About 11 months at your current burn rate.", pos: "right-4 top-[18.5rem]", delay: "1.8s" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-surface-100 text-ink-900">
      <div className="hero-bg overflow-hidden pb-24">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-6">
          <div className="flex items-center gap-2">
            <Link to="/" aria-label="BizPulse home" className="mr-2"><Logo className="text-white" /></Link>
            <nav className="hidden items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1 backdrop-blur sm:flex">
              <a href="#features" className="rounded-lg px-3 py-1 text-sm text-white/80 transition hover:bg-white/10 hover:text-white">Features</a>
              <a href="#numbers" className="rounded-lg px-3 py-1 text-sm text-white/80 transition hover:bg-white/10 hover:text-white">Why BizPulse</a>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-medium text-white/80 hover:text-white">Login</Link>
            <Link to="/register" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-medium text-white transition hover:border-white hover:bg-white/10">
              Get started <span aria-hidden="true">→</span>
            </Link>
          </div>
        </header>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-12 md:pt-20 lg:grid-cols-2">
          <div className="animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/70">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> AI-powered health checks for small businesses
            </p>
            <h1 className="font-display text-5xl font-bold leading-[1.05] text-white md:text-6xl">
              Know your business's health
              <span className="block bg-gradient-to-r from-brand-400 to-sky-300 bg-clip-text text-transparent">before it's a problem.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/60">
              Upload your financials, and let machine learning and AI predict performance, score your business health,
              detect risks, and recommend what to do next.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary px-6 py-3 text-base">
                Start free analysis <span aria-hidden="true">→</span>
              </Link>
              <Link to="/login" className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-6 py-3 text-base font-medium text-white backdrop-blur transition hover:bg-white/10">
                I have an account
              </Link>
            </div>
          </div>

          <div className="relative mx-auto hidden h-96 w-full max-w-md lg:block" aria-hidden="true">
            <div className="absolute inset-x-10 inset-y-6 rounded-full bg-brand-500/30 blur-3xl" />
            {CHAT.map((m) => (
              <div
                key={m.text}
                className={`animate-float absolute max-w-[17rem] rounded-2xl px-4 py-3 text-sm font-medium shadow-2xl ${m.pos} ${
                  m.from === "ai" ? "rounded-br-md bg-brand-500 text-white shadow-brand-500/30" : "rounded-bl-md bg-white text-ink-900 shadow-black/30"
                }`}
                style={{ animationDelay: m.delay }}
              >
                {m.from === "ai" && <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-white/70">AI CFO</span>}
                {m.text}
              </div>
            ))}
          </div>
        </section>

        <section id="numbers" className="mx-auto mt-20 max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-4 rounded-3xl border border-white/10 bg-night-900/70 p-6 backdrop-blur sm:grid-cols-3 md:p-8">
            {STATS.map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="font-display text-4xl font-bold text-white">{s.value}</p>
                <p className="mt-2 text-sm text-white/55">{s.label}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section id="features" className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-display text-3xl font-bold text-ink-900 md:text-4xl">Everything your numbers can tell you</h2>
        <p className="mt-2 max-w-2xl text-ink-500">Nine tools that turn monthly statements into decisions.</p>
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="card transition-transform duration-300 hover:-translate-y-1">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${TINTS[i % TINTS.length]}`}>
                <f.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display font-bold text-ink-900">{f.title}</h3>
              <p className="mt-1 text-sm text-ink-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="hero-bg flex flex-col items-start justify-between gap-6 rounded-3xl px-8 py-12 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">See your health score in minutes.</h2>
            <p className="mt-2 text-white/60">Upload a CSV, Excel or PDF statement — no accounting expertise needed.</p>
          </div>
          <Link to="/register" className="btn-primary px-6 py-3 text-base">
            Get started free <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
