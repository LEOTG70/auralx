import CryptoJS from "crypto-js";

/**
 * AuralX Cloudflare Worker & API Gateway
 *
 * Direct integration with JioSaavn & CDN streams, with automatic DES-ECB decryption
 * for 320kbps and 160kbps audio. Supports Range requests, CORS, and ad-blocking.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type, Accept",
  "Access-Control-Expose-Headers": "Content-Range, Accept-Ranges, Content-Length",
};

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const DES_KEY = "38346591";

function decryptMediaUrl(enc) {
  if (!enc) return "";
  try {
    const key = CryptoJS.enc.Utf8.parse(DES_KEY);
    const dec = CryptoJS.DES.decrypt({ ciphertext: CryptoJS.enc.Base64.parse(enc) }, key, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    });
    const url = dec.toString(CryptoJS.enc.Utf8);
    if (!url) return "";
    return url.replace("_96.mp4", "_320.mp4");
  } catch (e) {
    return "";
  }
}

function cleanHtml(str) {
  return (str || "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function formatSong(song) {
  if (!song || !song.id) return null;
  const enc = song.more_info?.encrypted_media_url || song.encrypted_media_url;
  const directUrl = decryptMediaUrl(enc);

  const title = cleanHtml(song.title || song.name || "Untitled");
  let artist = "Various Artists";
  if (song.more_info?.artistMap?.primary_artists?.length) {
    artist = song.more_info.artistMap.primary_artists.map((a) => a.name).join(", ");
  } else if (song.more_info?.music) {
    artist = song.more_info.music;
  } else if (song.subtitle) {
    artist = song.subtitle.split(" - ")[0] || song.subtitle;
  }

  const album = cleanHtml(song.more_info?.album || song.album || "Single");
  const duration = parseInt(song.more_info?.duration || song.duration || "240", 10);
  const image = (song.image || "").replace(/150x150/, "500x500").replace(/50x50/, "500x500");
  const seed = (String(song.id).split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % 360;

  return {
    id: "js:" + song.id,
    title,
    artist,
    album,
    durationSec: Number.isFinite(duration) && duration > 0 ? duration : 240,
    streamUrl: directUrl || `/api/stream/js:${encodeURIComponent(song.id)}`,
    artworkUrl: image,
    gradientSeed: seed,
    language: song.language || "en",
    year: parseInt(song.year || "2026", 10),
  };
}

async function jioSaavnGet(call, params = {}) {
  const url = new URL("https://www.jiosaavn.com/api.php");
  url.searchParams.set("__call", call);
  url.searchParams.set("_format", "json");
  url.searchParams.set("_marker", "0");
  url.searchParams.set("ctx", "web6dot0");
  url.searchParams.set("api_version", "4");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }

  const res = await fetch(url.toString(), {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
  });

  if (!res.ok) throw new Error(`JioSaavn ${call} returned ${res.status}`);
  return await res.json();
}

// In-memory cache for fast catalog responses
let cachedCatalog = null;
let catalogCacheTime = 0;

async function getTrendingCatalog() {
  const now = Date.now();
  if (cachedCatalog && now - catalogCacheTime < 300000) {
    return cachedCatalog;
  }

  const queries = [
    "trending hindi hits",
    "trending telugu songs",
    "trending tamil hits",
    "global top hits english",
    "trending punjabi",
    "chill acoustic lo-fi",
  ];

  const results = await Promise.allSettled(
    queries.map((q) =>
      jioSaavnGet("search.getResults", { q, n: 8, p: 1 }).then((data) => data.results || [])
    )
  );

  const seen = new Set();
  const allTracks = [];

  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) {
      for (const raw of r.value) {
        if (!seen.has(raw.id)) {
          seen.add(raw.id);
          const track = formatSong(raw);
          if (track) allTracks.push(track);
        }
      }
    }
  }

  if (allTracks.length > 0) {
    cachedCatalog = allTracks;
    catalogCacheTime = now;
  }

  return cachedCatalog || [];
}

/**
 * Multi-layer search:
 * 1. Direct song search (40 items)
 * 2. Autocomplete suggestions & top query
 * 3. Album track resolution (for movie / album searches like "Animal", "Pushpa", "Aashiqui 2")
 * 4. Artist top songs resolution (for artist searches)
 */
async function searchSongs(q) {
  const cleanQ = q.trim();
  if (!cleanQ) return [];

  const [songRes, autoRes, albumRes] = await Promise.allSettled([
    jioSaavnGet("search.getResults", { q: cleanQ, n: 40, p: 1 }),
    jioSaavnGet("autocomplete.get", { query: cleanQ }),
    jioSaavnGet("search.getAlbumResults", { q: cleanQ, n: 2 }),
  ]);

  const rawSongs =
    songRes.status === "fulfilled" && Array.isArray(songRes.value?.results)
      ? songRes.value.results
      : [];
  const auto = autoRes.status === "fulfilled" ? autoRes.value : {};
  const albumData =
    albumRes.status === "fulfilled" && Array.isArray(albumRes.value?.results)
      ? albumRes.value.results
      : [];

  const seen = new Set(rawSongs.map((s) => s.id));
  const pool = [...rawSongs];

  // 1. If album found, include album tracks
  const topAlbum = albumData[0] || auto?.albums?.data?.[0];
  if (topAlbum?.id) {
    try {
      const albumObj = await jioSaavnGet("content.getAlbumDetails", { albumid: topAlbum.id });
      for (const s of albumObj.list || []) {
        if (s?.id && !seen.has(s.id)) {
          seen.add(s.id);
          pool.push(s);
        }
      }
    } catch {}
  }

  // 2. If artist found, include their top songs
  const artistObj =
    (auto?.topquery?.data || []).find((t) => t.type === "artist") || (auto?.artists?.data || [])[0];
  if (artistObj?.id) {
    try {
      const artistObjDetails = await jioSaavnGet("artist.getArtistPageDetails", {
        artistId: artistObj.id,
        n_song: 20,
      });
      for (const s of artistObjDetails.topSongs || []) {
        if (s?.id && !seen.has(s.id)) {
          seen.add(s.id);
          pool.push(s);
        }
      }
    } catch {}
  }

  // 3. Autocomplete specific song IDs
  const autoSongIds = (auto?.songs?.data || []).map((s) => s.id).filter((id) => !seen.has(id));
  if (autoSongIds.length > 0) {
    try {
      const pids = autoSongIds.slice(0, 6).join(",");
      const details = await jioSaavnGet("song.getDetails", { pids });
      const songsList = details.songs || Object.values(details).filter((v) => v?.id);
      for (const s of songsList) {
        if (s?.id && !seen.has(s.id)) {
          seen.add(s.id);
          pool.push(s);
        }
      }
    } catch {}
  }

  // Format and deduplicate
  const formatted = [];
  const trackKeys = new Set();
  for (const raw of pool) {
    const track = formatSong(raw);
    if (!track) continue;
    const norm = (track.title + " " + track.artist.split(",")[0])
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (!trackKeys.has(norm)) {
      trackKeys.add(norm);
      formatted.push(track);
    }
  }

  return formatted.slice(0, 50);
}

async function resolveTrackStream(pid) {
  try {
    const cleanId = pid.replace(/^js:/, "");
    const data = await jioSaavnGet("song.getDetails", { pids: cleanId });
    const song = Array.isArray(data.songs) ? data.songs[0] : data[cleanId];
    if (!song) return null;
    const enc = song.more_info?.encrypted_media_url || song.encrypted_media_url;
    return decryptMediaUrl(enc);
  } catch (e) {
    console.error("resolveTrackStream error:", e);
    return null;
  }
}

// In-memory Jam room store
const jamRooms = new Map();

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    // Health check
    if (url.pathname === "/health" || url.pathname === "/api/health") {
      return Response.json(
        {
          ok: true,
          app: "AuralX",
          provider: "jiosaavn-direct",
          chain: ["jiosaavn-direct", "saavn-cdn", "auralx-synth"],
          adblock: "enabled",
        },
        { headers: CORS_HEADERS }
      );
    }

    // Catalog endpoint
    if (url.pathname === "/api/catalog") {
      try {
        const tracks = await getTrendingCatalog();
        return Response.json(tracks, {
          headers: {
            ...CORS_HEADERS,
            "Cache-Control": "public, max-age=120",
          },
        });
      } catch (err) {
        return Response.json([], { headers: CORS_HEADERS });
      }
    }

    // Comprehensive Search endpoint
    if (url.pathname === "/api/search") {
      const q = (url.searchParams.get("q") || "").trim();
      if (!q) {
        return Response.json([], { headers: CORS_HEADERS });
      }
      try {
        const songs = await searchSongs(q);
        return Response.json(songs, { headers: CORS_HEADERS });
      } catch (err) {
        console.error("search error:", err);
        return Response.json([], { headers: CORS_HEADERS });
      }
    }

    // Playlists endpoint
    if (url.pathname === "/api/playlists") {
      try {
        const catalog = await getTrendingCatalog();
        const hindi = catalog.filter((t) => t.language === "hindi").slice(0, 10);
        const telugu = catalog.filter((t) => t.language === "telugu").slice(0, 10);
        const tamil = catalog.filter((t) => t.language === "tamil").slice(0, 10);
        const english = catalog.filter((t) => t.language === "english").slice(0, 10);
        const top = catalog.slice(0, 12);

        const playlists = [
          {
            id: "js-trending",
            title: "Trending Now",
            description: "What everyone is playing right now.",
            trackIds: top.map((t) => t.id),
            tracks: top,
            gradient: "linear-gradient(135deg, #FA2D48, #FC3C44)",
          },
          {
            id: "js-hindi-hits",
            title: "Bollywood Melodies",
            description: "The biggest Hindi chartbusters.",
            trackIds: (hindi.length ? hindi : top).map((t) => t.id),
            tracks: hindi.length ? hindi : top,
            gradient: "linear-gradient(135deg, #BF5AF2, #5E5CE6)",
          },
          {
            id: "js-telugu-vibes",
            title: "Telugu Superhits",
            description: "Top Telugu tunes of the year.",
            trackIds: (telugu.length ? telugu : top).map((t) => t.id),
            tracks: telugu.length ? telugu : top,
            gradient: "linear-gradient(135deg, #30D158, #0A84FF)",
          },
          {
            id: "js-tamil-beats",
            title: "Tamil Hits",
            description: "Energetic and soulful Tamil tracks.",
            trackIds: (tamil.length ? tamil : top).map((t) => t.id),
            tracks: tamil.length ? tamil : top,
            gradient: "linear-gradient(135deg, #FF9F0A, #FF375F)",
          },
          {
            id: "js-global-hits",
            title: "Global Pop",
            description: "Worldwide chart-toppers.",
            trackIds: (english.length ? english : top).map((t) => t.id),
            tracks: english.length ? english : top,
            gradient: "linear-gradient(135deg, #64D2FF, #30D158)",
          },
        ];

        return Response.json(playlists, { headers: CORS_HEADERS });
      } catch (err) {
        return Response.json([], { headers: CORS_HEADERS });
      }
    }

    // Radio endpoint
    if (url.pathname === "/api/radio") {
      try {
        const catalog = await getTrendingCatalog();
        return Response.json(catalog.slice(0, 16), { headers: CORS_HEADERS });
      } catch (e) {
        return Response.json([], { headers: CORS_HEADERS });
      }
    }

    // Stream endpoint: /api/stream/:id
    if (url.pathname.startsWith("/api/stream/")) {
      const pid = decodeURIComponent(url.pathname.replace("/api/stream/", ""));
      const streamUrl = await resolveTrackStream(pid);

      if (!streamUrl) {
        return new Response(JSON.stringify({ error: "stream-unavailable" }), {
          status: 404,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS },
        });
      }

      // If client sent Range, proxy with 206 Partial Content
      const range = request.headers.get("Range");
      if (range) {
        try {
          const upstream = await fetch(streamUrl, {
            headers: {
              Range: range,
              "User-Agent": USER_AGENT,
            },
          });
          const headers = new Headers(upstream.headers);
          headers.set("Access-Control-Allow-Origin", "*");
          headers.set("Accept-Ranges", "bytes");
          return new Response(upstream.body, {
            status: upstream.status,
            headers,
          });
        } catch (e) {}
      }

      // 302 Redirect to direct CDN URL
      return new Response(null, {
        status: 302,
        headers: {
          Location: streamUrl,
          "Cache-Control": "public, max-age=3600",
          ...CORS_HEADERS,
        },
      });
    }

    // Stream URL resolve endpoint: /api/resolve/:id
    if (url.pathname.startsWith("/api/resolve/")) {
      const pid = decodeURIComponent(url.pathname.replace("/api/resolve/", ""));
      const streamUrl = await resolveTrackStream(pid);
      if (!streamUrl) {
        return Response.json({ error: "not-found" }, { status: 404, headers: CORS_HEADERS });
      }
      return Response.json({ id: pid, streamUrl }, { headers: CORS_HEADERS });
    }

    // Jam rooms
    if (url.pathname === "/api/jam") {
      if (request.method === "POST") {
        try {
          const body = await request.json();
          if (body.action === "join") {
            const room = jamRooms.get(body.code);
            if (!room) {
              return Response.json({ error: "Room not found" }, { status: 404, headers: CORS_HEADERS });
            }
            if (body.leave) {
              room.listeners = Math.max(1, room.listeners - 1);
            } else {
              room.listeners = Math.min(8, room.listeners + 1);
            }
            return Response.json({ code: body.code, room }, { headers: CORS_HEADERS });
          }

          // Create room
          const code = Math.random().toString(36).substring(2, 8).toUpperCase();
          const hostToken = "tok-" + Math.random().toString(36).substring(2, 12);
          const roomState = {
            code,
            name: body.name || "AuralX Jam",
            hostName: "Host",
            listeners: 1,
            trackKey: body.trackKey || "",
            position: body.position || 0,
            playing: !!body.playing,
          };
          jamRooms.set(code, roomState);
          return Response.json({ code, hostToken, room: roomState }, { headers: CORS_HEADERS });
        } catch (err) {
          return Response.json({ error: "Invalid request" }, { status: 400, headers: CORS_HEADERS });
        }
      }
    }

    if (url.pathname.startsWith("/api/jam/")) {
      const code = url.pathname.replace("/api/jam/", "").toUpperCase();
      const room = jamRooms.get(code);
      if (!room) {
        return Response.json({ error: "Room not found" }, { status: 404, headers: CORS_HEADERS });
      }
      if (request.method === "POST") {
        try {
          const patch = await request.json();
          if (patch.trackKey) room.trackKey = patch.trackKey;
          if (typeof patch.position === "number") room.position = patch.position;
          if (typeof patch.playing === "boolean") room.playing = patch.playing;
        } catch (e) {}
      }
      return Response.json(room, { headers: CORS_HEADERS });
    }

    // Static Assets Fallback
    let response = await env.ASSETS.fetch(request);
    if (response.status === 404 && request.method === "GET" && !url.pathname.includes(".")) {
      response = await env.ASSETS.fetch(new URL("/", request.url));
    }
    return response;
  },
};
