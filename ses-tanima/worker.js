// Aux kimde? için ses tanıma. Cloudflare Workers AI (ücretsiz plan yeter), "AI" adlı bağlantı ister.
// Aynı kayıt iki kez sorulur, ilk gelen cevap kullanılır: servis bazen saniyelerce sırada bekletiyor.
const SITE = 'https://yerliomerfarukk-cell.github.io';
const HINT = 'Şarkı isteği: sanatçı ve şarkı adı. Tarkan Kuzu Kuzu, Duman Senden Daha Güzel, Sezen Aksu Gülümse, Mabel Matiz, maNga, The Weeknd Blinding Lights.';
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': SITE, vary: 'origin' } });

export default {
  async fetch(req, env) {
    if (req.headers.get('origin') !== SITE) return reply({ error: 'Bu adres yalnızca Aux kimde? sitesi içindir.' }, 403);
    if (req.method !== 'POST') return reply({ ok: 1 });
    const a = new Uint8Array(await req.arrayBuffer());
    if (a.length < 1000 || a.length > 500000) return reply({ error: 'Kayıt boyutu uygun değil.' }, 413);
    const language = new URL(req.url).searchParams.get('lang') === 'en' ? 'en' : 'tr';
    let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192));
    const audio = btoa(s); let done = false;
    const ask = async wait => {
      if (wait) await new Promise(r => setTimeout(r, wait)); if (done) throw new Error('gerek kalmadı');
      const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio, language, initial_prompt: HINT, condition_on_previous_text: false, vad_filter: true }); return r.text || '';
    };
    try { const text = await Promise.any([ask(0), ask(0), ask(1500)]); done = true; return reply({ text: text.trim() }); }
    catch (e) { const m = (e.errors || [e]).map(x => String(x && x.message || x)).join(' '); return reply({ error: 'Ses tanıma hata verdi.', detail: m.slice(0, 200) }, /neuron|limit|429|quota/i.test(m) ? 429 : 502); }
  }
};
