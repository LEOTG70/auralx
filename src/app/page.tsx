"use client";

import { Sidebar } from "@/components/Sidebar";
import { MiniPlayer } from "@/components/MiniPlayer";
import { FullPlayer } from "@/components/FullPlayer";
import { AudioController } from "@/components/AudioController";
import { InstallBanner } from "@/components/InstallBanner";
import { MobileNav } from "@/components/MobileNav";
import { HomeView } from "@/components/views/HomeView";
import { SearchView } from "@/components/views/SearchView";
import { LibraryView } from "@/components/views/LibraryView";
import { RadioView } from "@/components/views/RadioView";
import { JamView } from "@/components/views/JamView";
import { AlbumView } from "@/components/views/AlbumView";
import { PlaylistView } from "@/components/views/PlaylistView";
import { ArtistView } from "@/components/views/ArtistView";
import { LikedView } from "@/components/views/LikedView";
import { useView } from "@/lib/viewStore";
import { RegisterSW } from "@/components/RegisterSW";
import { usePlayer } from "@/lib/playerStore";

function CurrentView() {
  const view = useView(s => s.view);
  switch (view.name) {
    case "home": return <HomeView />;
    case "search": return <SearchView />;
    case "library": return <LibraryView />;
    case "radio": return <RadioView />;
    case "jam": return <JamView initialCode={view.roomCode} />;
    case "album": return <AlbumView id={view.id} />;
    case "playlist": return <PlaylistView id={view.id} />;
    case "artist": return <ArtistView id={view.id} />;
    case "liked": return <LikedView />;
    default: return <HomeView />;
  }
}

export default function HomePage() {
  // When app loads and there's a persisted queue with a current index, don't auto-play (user's choice).
  // Make sure hydration completes.
  const hasHydrated = usePlayer(s => s.hasHydrated);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0f0f14] text-white">
      <RegisterSW />
      <AudioController />

      <InstallBanner />

      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            <div className="min-h-full">
              <CurrentView />
            </div>
          </div>
        </main>
      </div>

      <MobileNav />

      <div className="relative z-40">
        <MiniPlayer />
      </div>

      <FullPlayer />
    </div>
  );
}
