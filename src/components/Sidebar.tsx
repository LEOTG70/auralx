"use client";

import {
  Download,
  Heart,
  Home,
  ListMusic,
  Radio,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Logo, Wordmark } from "@/components/ui";
import { LANGUAGES, type EdgeStatus } from "@/lib/types";

export type SectionId =
  | "home"
  | "top"
  | "recent"
  | "liked"
  | "languages"
  | "features"
  | "install"
  | "issues";

const NAV: { id: SectionId; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "top", label: "Top songs", icon: Sparkles },
  { id: "recent", label: "Recently played", icon: ListMusic },
  { id: "liked", label: "Liked Songs", icon: Heart },
];

const SECONDARY: { id: SectionId; label: string; icon: typeof Home }[] = [
  { id: "features", label: "What you get", icon: Radio },
  { id: "install", label: "Install AuralX", icon: Download },
  { id: "issues", label: "Known issues", icon: TriangleAlert },
];

export default function Sidebar({
  active,
  onNavigate,
  onSearch,
  languages,
  onToggleLanguage,
  onOpenQueue,
  queueCount,
  installed,
  edge,
  source,
}: {
  active: SectionId;
  onNavigate: (id: SectionId) => void;
  onSearch: () => void;
  languages: string[];
  onToggleLanguage: (code: string) => void;
  onOpenQueue: () => void;
  queueCount: number;
  installed: boolean;
  edge: EdgeStatus | null;
  source: "worker" | "local";
}) {
  return (
    <nav className="flex h-full w-full flex-col gap-6 overflow-y-auto px-4 pb-6 pt-5">
      <div className="flex items-center gap-2.5 px-2">
        <Logo size={30} />
        <div>
          <Wordmark />
          <p className="label text-[8px] leading-none">auralx · v1.4.0</p>
        </div>
      </div>

      <button
        onClick={onSearch}
        className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13px] text-muted transition-colors hover:border-mint/40 hover:text-text"
      >
        <Search size={15} />
        Search every upload
        <span className="ml-auto rounded-md border border-line px-1.5 py-0.5 font-display text-[10px]">/</span>
      </button>

      <ul className="space-y-0.5">
        {NAV.map((item) => (
          <li key={item.id}>
            <SideLink item={item} active={active === item.id} onClick={() => onNavigate(item.id)} />
          </li>
        ))}
        <li>
          <button
            onClick={onOpenQueue}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-semibold text-muted transition-colors hover:bg-raised hover:text-text"
          >
            <ListMusic size={17} />
            Up next
            <span className="num ml-auto text-[11px] text-muted">{queueCount}</span>
          </button>
        </li>
      </ul>

      <div>
        <p className="label px-3 pb-2 text-[9px]">Get the app</p>
        <ul className="space-y-0.5">
          {SECONDARY.map((item) => (
            <li key={item.id}>
              <SideLink item={item} active={active === item.id} onClick={() => onNavigate(item.id)} />
            </li>
          ))}
        </ul>
      </div>

      <div id="languages" className="rounded-2xl border border-line bg-panel/70 p-3.5">
        <p className="label text-[9px]">Your languages</p>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
          Pick once. The feed stays in them — search still reaches everything.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {LANGUAGES.map((lang) => {
            const on = languages.includes(lang.code);
            return (
              <button
                key={lang.code}
                onClick={() => onToggleLanguage(lang.code)}
                aria-pressed={on}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  on
                    ? "border-mint/60 bg-mint/15 text-mint"
                    : "border-line text-muted hover:border-muted hover:text-text"
                }`}
              >
                {lang.native}
              </button>
            );
          })}
        </div>
      </div>

      {/* the backing Cloudflare Worker, reported live */}
      <div className="rounded-2xl border border-line bg-panel/70 p-3.5">
        <div className="flex items-center gap-2">
          <Shield size={13} className={edge?.adblock === "enabled" ? "text-mint" : "text-amber"} />
          <p className="label text-[9px]">muzii edge</p>
          <span
            className={`ml-auto rounded-full px-2 py-0.5 font-display text-[8px] uppercase tracking-[0.16em] ${
              edge?.ok ? "bg-mint/15 text-mint" : "bg-amber/15 text-amber"
            }`}
          >
            {edge?.ok ? "online" : "degraded"}
          </span>
        </div>
        <dl className="mt-3 space-y-1.5 text-[10.5px]">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">ad blocker</dt>
            <dd className="num text-text">{edge?.adblock ?? "unknown"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">provider</dt>
            <dd className="num text-text">{edge?.provider ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">fallback chain</dt>
            <dd className="num truncate text-text">{edge?.chain?.join(" › ") ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">catalogue</dt>
            <dd className="num text-text">{source === "worker" ? "live" : "offline cache"}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-auto space-y-2 px-1">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-panel/60 px-3 py-2.5">
          <Smartphone size={15} className={installed ? "text-mint" : "text-muted"} />
          <div className="leading-tight">
            <p className="text-[11px] font-bold">
              {installed ? "Installed on this device" : "Not installed yet"}
            </p>
            <p className="text-[10px] text-muted">
              {installed ? "Full screen · offline ready" : "Banner at the top · 10 seconds"}
            </p>
          </div>
        </div>
        <p className="px-2 text-[10px] leading-relaxed text-muted/70">
          Edge: Cloudflare Worker · likes and dislikes stay on this device.
        </p>
      </div>
    </nav>
  );
}

function SideLink({
  item,
  active,
  onClick,
}: {
  item: { id: string; label: string; icon: typeof Home };
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-semibold transition-colors ${
        active ? "bg-raised text-text" : "text-muted hover:bg-raised/70 hover:text-text"
      }`}
    >
      <Icon size={17} className={active ? "text-mint" : ""} />
      {item.label}
    </button>
  );
}
