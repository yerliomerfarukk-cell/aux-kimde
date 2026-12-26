// Aux kimde? için ses tanıma. Cloudflare Workers AI (ücretsiz plan yeter), "AI" adlı bağlantı ister.
const SITE = 'https://yerliomerfarukk-cell.github.io';
const HINT = {
  tr: 'Şarkı isteği: sanatçı ve şarkı adı. Tarkan Kuzu Kuzu, Duman Senden Daha Güzel, Sezen Aksu Gülümse, Mabel Matiz, maNga, Murat Boz, Hadise, The Weeknd Blinding Lights, hemen çal, sonraki şarkı.',
  en: 'Song request: artist and song title. The Weeknd Blinding Lights, Queen, Dua Lipa, next song, play now.'
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': SITE, vary: 'origin' } });

export default {
  async fetch(req, env) {
    if (req.headers.get('origin') !== SITE) return reply({ error: 'Bu adres yalnızca Aux kimde? sitesi içindir.' }, 403);
    if (req.method !== 'POST') return reply({ error: 'POST bekleniyor.' }, 405);
    const audio = new Uint8Array(await req.arrayBuffer());
    if (audio.length < 1000 || audio.length > 500000) return reply({ error: 'Kayıt boyutu uygun değil.' }, 413);
    const lang = new URL(req.url).searchParams.get('lang') === 'en' ? 'en' : 'tr';
    let bin = ''; for (let i = 0; i < audio.length; i += 8192) bin += String.fromCharCode(...audio.subarray(i, i + 8192));
    try {
      const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: btoa(bin), language: lang, task: 'transcribe', initial_prompt: HINT[lang], condition_on_previous_text: false, vad_filter: true });
      return reply({ text: (r.text || '').trim() });
    } catch (e) {
      const m = String(e && e.message || e); return reply({ error: 'Ses tanıma hata verdi.', detail: m.slice(0, 200) }, /neuron|limit|429|quota/i.test(m) ? 429 : 502);
    }
  }
};
