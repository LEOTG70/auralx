"use client";

import clsx from "clsx";
import { HomeIcon, SearchIcon, LibraryIcon, RadioIcon, UsersIcon } from "./icons";
import { useView } from "@/lib/viewStore";

export function MobileNav() {
  const view = useView(s => s.view);
  const navigate = useView(s => s.navigate);

  const items = [
    { id: "home" as const, label: "Home", Icon: HomeIcon },
    { id: "search" as const, label: "Search", Icon: SearchIcon },
    { id: "radio" as const, label: "Radio", Icon: RadioIcon },
    { id: "library" as const, label: "Library", Icon: LibraryIcon },
    { id: "jam" as const, label: "Jam", Icon: UsersIcon },
  ];

  return (
    <nav className="fixed bottom-20 left-0 right-0 z-30 flex items-stretch justify-around border-t border-white/10 bg-[#15151b]/95 px-2 py-1 backdrop-blur md:hidden">
      {items.map(({ id, label, Icon }) => {
        const active = view.name === id;
        return (
          <button
            key={id}
            onClick={() => navigate({ name: id } as any)}
            className={clsx(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]",
              active ? "text-[#fa2d48]" : "text-white/60",
            )}
          >
            <Icon size={20} filled={active} />
            <span className="font-medium">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
