"use client";

import clsx from "clsx";
import { HomeIcon, SearchIcon, LibraryIcon, RadioIcon, UsersIcon, HeartIcon, ClockIcon, ShieldIcon } from "./icons";
import { useView } from "@/lib/viewStore";
import { useCatalog } from "@/lib/hooks";

export function Sidebar() {
  const view = useView(s => s.view);
  const navigate = useView(s => s.navigate);
  const { playlists } = useCatalog();

  const NavItem = ({ v, label, Icon, filled }: { v: any; label: string; Icon: any; filled?: boolean }) => {
    const active = view.name === v.name && (!v.id || (view as any).id === v.id);
    return (
      <button
        onClick={() => navigate(v)}
        className={clsx(
          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] transition-colors",
          active ? "bg-white/10 text-white font-medium" : "text-white/70 hover:bg-white/5 hover:text-white",
        )}
      >
        <Icon size={18} filled={active && filled} />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <aside className="hidden w-60 shrink-0 flex-col gap-4 border-r border-white/5 bg-[#15151b] px-4 py-5 md:flex">
      <div className="mb-2 flex items-center gap-2 px-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#fa2d48] to-[#ff6a00]">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" fill="currentColor" />
            <circle cx="18" cy="16" r="3" fill="currentColor" />
          </svg>
        </div>
        <div className="text-lg font-semibold tracking-tight text-white">AuralX</div>
      </div>

      <nav className="flex flex-col gap-0.5">
        <NavItem v={{ name: "home" }} label="Home" Icon={HomeIcon} filled />
        <NavItem v={{ name: "search" }} label="Search" Icon={SearchIcon} />
        <NavItem v={{ name: "library" }} label="Library" Icon={LibraryIcon} filled />
        <NavItem v={{ name: "radio" }} label="Radio" Icon={RadioIcon} filled />
        <NavItem v={{ name: "jam" }} label="Jam" Icon={UsersIcon} />
      </nav>

      <div className="mt-2">
        <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-white/40">
          Library
        </div>
        <nav className="flex flex-col gap-0.5">
          <NavItem v={{ name: "liked" }} label="Liked Songs" Icon={HeartIcon} filled />
          <button
            onClick={() => navigate({ name: "playlist", id: "recent" })}
            className={clsx(
              "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] text-white/70 transition-colors hover:bg-white/5 hover:text-white",
              view.name === "playlist" && (view as any).id === "recent" && "bg-white/10 text-white",
            )}
          >
            <ClockIcon size={18} />
            <span>Recently Played</span>
          </button>
        </nav>
      </div>

      <div className="mt-2 flex-1 overflow-y-auto">
        <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-white/40">
          Playlists
        </div>
        <nav className="flex flex-col gap-0.5">
          {(playlists ?? []).map(pl => (
            <button
              key={pl.id}
              onClick={() => navigate({ name: "playlist", id: pl.id })}
              className={clsx(
                "flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-[14px] transition-colors",
                view.name === "playlist" && (view as any).id === pl.id
                  ? "bg-white/10 text-white"
                  : "text-white/60 hover:bg-white/5 hover:text-white",
              )}
            >
              <span className="truncate">{pl.title}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="mt-auto border-t border-white/5 pt-4">
        <div className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-white/60">
          <ShieldIcon size={16} className="text-[#30d158]" />
          <div className="flex-1">
            <div className="font-medium text-white">Ad Blocker Active</div>
            <div>Ads stripped by the Cloudflare Worker.</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
