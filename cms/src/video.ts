// A pasted video or post link → its player. Used by the story's Video box
// (./admin/VideoInput). The saved value has the shape the site already reads
// ({ url, oembed: { html } }, web/src/lib/api.ts), so old and new videos show alike.

export type Player = { provider: string; src: string; wide: boolean };

const plain = (host: string) => host.replace(/^(www|m|mobile)\./, '');

/** The player for a link we know, or for pasted embed code; null when we don't know the site. */
export function playerFor(pasted: string): Player | null {
  const text = pasted.trim();
  const code = /<iframe\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i.exec(text)?.[1];
  let u: URL;
  try {
    u = new URL((code ?? text).replace(/&amp;/g, '&').replace(/^\/\//, 'https://'));
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  u.protocol = 'https:';
  const host = plain(u.hostname);
  const path = u.pathname;

  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? path.slice(1) : u.searchParams.get('v') || /^\/(?:shorts|embed|live)\/([\w-]+)/.exec(path)?.[1] || '';
    if (!/^[\w-]{11}$/.test(id)) return null;
    // "Start at" links keep their place: t=95, t=1m35s.
    const t = /^(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?$/.exec(u.searchParams.get('t') || u.searchParams.get('start') || '');
    const start = t ? Number(t[1] || 0) * 3600 + Number(t[2] || 0) * 60 + Number(t[3] || 0) : 0;
    return { provider: 'YouTube', src: `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`, wide: true };
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = /(\d{6,})/.exec(path)?.[1];
    return id ? { provider: 'Vimeo', src: `https://player.vimeo.com/video/${id}`, wide: true } : null;
  }
  if (host === 'facebook.com' || host === 'fb.watch') {
    if (code) return { provider: 'Facebook', src: u.href, wide: /video/.test(path) };
    const video = host === 'fb.watch' || /\/(videos|reel|watch|share\/[vr])\b/.test(path);
    return { provider: 'Facebook', src: `https://www.facebook.com/plugins/${video ? 'video' : 'post'}.php?href=${encodeURIComponent(u.href)}&show_text=${video ? 'false' : 'true'}`, wide: video };
  }
  if (host === 'instagram.com') {
    const m = /\/(p|reel|tv)\/([\w-]+)/.exec(path);
    return m ? { provider: 'Instagram', src: `https://www.instagram.com/${m[1]}/${m[2]}/embed/`, wide: false } : null;
  }
  if (host === 'tiktok.com') {
    const id = /\/(?:video|embed\/v2)\/(\d+)/.exec(path)?.[1];
    return id ? { provider: 'TikTok', src: `https://www.tiktok.com/embed/v2/${id}`, wide: false } : null;
  }
  // Race replays and other players, pasted as embed code.
  if (code) return { provider: host, src: u.href, wide: true };
  return null;
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The site stretches players to 16:9; posts are taller and narrower. */
export const playerHtml = (p: Player) =>
  `<iframe src="${attr(p.src)}" title="${attr(p.provider)} video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"${p.wide ? '' : ' style="display:block;width:100%;max-width:500px;height:700px;aspect-ratio:auto;margin-inline:auto"'}></iframe>`;
