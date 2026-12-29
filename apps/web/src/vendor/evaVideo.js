// Kopya: eva/agent-eva-worker web/modules/video/index.js (977951d). Burada degistirme, kaynagi guncelle.
// video — one floating window and one small player surface for YouTube (nocookie iframe) and <video>.
// Drag the ⠿ handle anywhere, tap it for the tools: ⤢ bigger, ⧉ picture-in-picture where the player has it, ✕ close.
// Every player has the same surface (play, pause, seek, setRate), so a page drives it without knowing which kind it is.
// Classic script (no module): the chat page loads it before its own classic script. Exposes globalThis.EvaVideo.
(() => {
  // Every visible fixed text in one place; a host page replaces them (Object.assign(EvaVideo.STRINGS, {...})).
  const STRINGS = { pip: "Küçük pencere", next: "Sonraki video", size: "Büyüt / küçült", close: "Videoyu kapat", move: "Videoyu taşı" };
  const YT_ORIGIN = "https://www.youtube-nocookie.com";
  const YT_ID = /^[A-Za-z0-9_-]{11}$/;
  const CSS = `
  .vdock { position: fixed; right: 12px; bottom: calc(150px + env(safe-area-inset-bottom, 0px)); z-index: 20; width: min(380px, 60vw);
    border-radius: 12px; box-shadow: 0 6px 24px rgb(0 0 0 / .3); touch-action: none; }
  .vdock.big { width: min(900px, calc(100vw - 24px)); }
  .vdock button.grip { position: absolute; left: 50%; top: -18px; transform: translateX(-50%); min-height: 28px; min-width: 56px;
    border-radius: 999px; background: var(--media-bar, #1d2433); font-size: 16px; line-height: 1; cursor: grab; }
  .vdock > div { display: none; gap: 6px; align-items: center; color: #fff; font-size: 14px; padding: 6px;
    background: var(--media-bar, #1d2433); border-radius: 12px 12px 0 0; }
  .vdock.tools > div { display: flex; }
  .vdock span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .vdock button { min-width: 40px; min-height: 40px; border: 0; border-radius: 10px; background: #ffffff22; color: #fff; font-size: 18px; }
  .vdock iframe, .vdock video { display: block; width: 100%; border: 0; border-radius: 10px; background: #000; }
  .vdock iframe { aspect-ratio: 16 / 9; }`;

  // Embed address without cookies; null for anything that is not an 11-char video id (nothing else reaches the URL).
  function embedUrl(id, params = {}) {
    if (!YT_ID.test(String(id ?? ""))) return null;
    const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
    return `${YT_ORIGIN}/embed/${id}${q ? `?${q}` : ""}`;
  }

  function youtubeFrame(id, title, params) {
    const src = embedUrl(id, params);
    return src && Object.assign(document.createElement("iframe"), { src, title,
      allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true,
      referrerPolicy: "strict-origin-when-cross-origin" }); // the player refuses to play without a referrer
  }

  // { state, time } from a YouTube player message (either may be undefined), null for anything else.
  function readMessage(data) {
    let m;
    try { m = JSON.parse(data); } catch { return null; }
    if (!m || typeof m !== "object") return null;
    const info = m.info && typeof m.info === "object" ? m.info : {};
    return { state: typeof info.playerState === "number" ? info.playerState : undefined,
      time: typeof info.currentTime === "number" ? info.currentTime : undefined };
  }

  // YouTube IFrame API over postMessage. onReady once the player talks (or after readyAfterMs from each load: it may
  // never answer); commands sent before that are lost, so a seek reloads the frame at that second instead.
  function youtubePlayer(iframe, { onReady, onState, onTime, readyAfterMs = 2500 } = {}) {
    const send = (func, args = []) => iframe.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
    let ready = false, state = -1;
    const markReady = () => { if (!ready) { ready = true; onReady?.(); } };
    const listen = (e) => {
      if (e.origin !== YT_ORIGIN || e.source !== iframe.contentWindow) return;
      const m = readMessage(e.data);
      if (!m) return;
      markReady();
      if (m.state !== undefined && m.state !== state) { state = m.state; onState?.(state); }
      if (m.time !== undefined) onTime?.(m.time);
    };
    addEventListener("message", listen);
    let timer = null;
    iframe.addEventListener("load", () => {
      iframe.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: "video" }), "*"); // state updates
      clearTimeout(timer);
      timer = setTimeout(markReady, readyAfterMs);
    });
    return { el: iframe, send, play: () => send("playVideo"), pause: () => send("pauseVideo"),
      seek(sec) {
        if (ready) return send("seekTo", [sec, true]);
        const u = new URL(iframe.src);
        u.searchParams.set("start", String(Math.floor(sec)));
        iframe.src = u.toString();
      },
      setRate: (r) => send("setPlaybackRate", [r]), pip: null,
      get ready() { return ready; }, get state() { return state; },
      dispose() { removeEventListener("message", listen); clearTimeout(timer); } };
  }

  function html5Player(video) {
    return { el: video, play: () => video.play(), pause: () => video.pause(),
      seek: (sec) => { video.currentTime = sec; }, setRate: (r) => { video.playbackRate = r; },
      pip: document.pictureInPictureEnabled ? () => video.requestPictureInPicture() : null, dispose() {} };
  }

  const button = (text, label, onclick) => Object.assign(document.createElement("button"), { type: "button", textContent: text, ariaLabel: label, onclick });

  function makeDock(dock, { onClose } = {}) {
    if (!document.getElementById("mediaDockCss")) {
      // prepended: each page's own .vdock rules come later and win (position, size)
      document.head.prepend(Object.assign(document.createElement("style"), { id: "mediaDockCss", textContent: CSS }));
    }
    dock.classList.add("vdock");
    let player = null;
    const close = () => { player?.pause(); dock.hidden = true; dock.classList.remove("tools"); onClose?.(); };
    dock.addEventListener("pointerdown", (e) => {
      const g = e.target.closest(".grip");
      if (!g) return;
      g.setPointerCapture(e.pointerId); // keep the drag when the finger passes over the video
      const r = dock.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      let moved = false;
      const move = (ev) => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        const left = Math.min(Math.max(0, r.left + dx), innerWidth - r.width), top = Math.min(Math.max(0, r.top + dy), innerHeight - r.height);
        Object.assign(dock.style, { left: `${left}px`, top: `${top}px`, right: "auto", bottom: "auto" });
      };
      const up = () => { g.removeEventListener("pointermove", move); if (!moved) dock.classList.toggle("tools"); };
      g.addEventListener("pointermove", move);
      g.addEventListener("pointerup", up, { once: true });
    });
    return {
      // Moves the player's element into the dock (an existing <video> keeps its id and listeners); onNext adds ⏭.
      mount(p, caption, { onNext } = {}) {
        player = p;
        const cap = document.createElement("span"); cap.textContent = caption;
        const bar = document.createElement("div");
        bar.append(cap);
        if (p.pip) bar.append(button("⧉", STRINGS.pip, p.pip));
        if (onNext) bar.append(button("⏭", STRINGS.next, onNext));
        bar.append(button("⤢", STRINGS.size, () => dock.classList.toggle("big")), button("✕", STRINGS.close, close));
        dock.replaceChildren(button("⠿", STRINGS.move, null), bar, p.el);
        dock.firstChild.className = "grip";
        dock.hidden = false;
      },
      close,
      get player() { return player; },
    };
  }

  globalThis.EvaVideo = { STRINGS, YT_ORIGIN, embedUrl, youtubeFrame, readMessage, youtubePlayer, html5Player, makeDock };
})();
