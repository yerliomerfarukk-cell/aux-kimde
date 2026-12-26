// Aux kimde? için ses tanıma. Cloudflare Workers AI (ücretsiz plan yeter), "AI" adlı bağlantı ister.
// Aynı kayıt iki kez sorulur, ilk gelen cevap kullanılır: servis bazen saniyelerce sırada bekletiyor.
const SITE = 'https://yerliomerfarukk-cell.github.io';
const HINT = 'Şarkı isteği: sanatçı ve şarkı adı. Tarkan Kuzu Kuzu, Duman Senden Daha Güzel, Sezen Aksu Gülümse, Mabel Matiz, maNga, The Weeknd Blinding Lights.';
// Art arda söylenen şarkıları ayırır: [duyulan parçalar] -> ["Sanatçı Şarkı", ...]
const MODELS = ['@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/openai/gpt-oss-120b'];   // ilki yanıt vermezse sıradaki
const SPLIT = `Bir müzik uygulamasında kullanıcı mikrofona art arda şarkı isteği söyledi. Sana ses tanımanın yazdığı metin veriliyor. " / " işareti kullanıcının kısa bir an sustuğu yeri gösterir, ama susmalar her zaman şarkı sınırı değildir: bazen sanatçı ile şarkı arasında da susulur, bazen iki şarkı hiç susmadan söylenir. Noktalama da güvenilir değildir. Görev: metindeki şarkı isteklerini söylendikleri sırayla ayır. Her biri "Sanatçı Şarkı adı" biçiminde olsun; yalnızca biri söylendiyse yalnızca onu yaz. Kurallar: Söylenmeyen şarkı ya da sanatçı ekleme. Sanatçı ile şarkısını ayırma, iki farklı şarkıyı birleştirme. Bir sanatçının adı tek başına kaldıysa ve hemen ardından onun şarkısı geliyorsa ikisini birleştir (grup adları birkaç kelime olabilir: Mor ve Ötesi, Yüzyüzeyken Konuşuruz). Yabancı adlar okunduğu gibi yazılmış olabilir, tanıyorsan doğrusunu yaz: "vikınd blayding layts" -> "The Weeknd Blinding Lights". Diğer yazım hatalarını yalnızca hangi şarkı olduğundan eminsen düzelt, emin değilsen duyulanı aynen bırak. "ekle", "çal", "sonra", "bir de", "ondan sonra", "şunu da" gibi sözleri at. Şarkı isteği olmayan konuşmaları at. Yalnızca JSON yaz: {"songs":["..."]} Örnek: "Tarkan Kuzu Kuzu Duman / Senden Daha Güzel bir de Sezen Aksu / Gülümse / abi arkanda adam var" -> {"songs":["Tarkan Kuzu Kuzu","Duman Senden Daha Güzel","Sezen Aksu Gülümse"]}`;
async function split(req, env) {
  const text = (await req.text()).slice(0, 3000); if (!text.trim()) return reply({ songs: [] }); let err;
  for (const model of MODELS) try {
    const r = await Promise.race([
      env.AI.run(model, model.includes('gpt-oss') ? { instructions: SPLIT, input: text, reasoning: { effort: 'low' } } : { messages: [{ role: 'system', content: SPLIT }, { role: 'user', content: text }], max_tokens: 1200, temperature: 0 }),
      new Promise((_, no) => setTimeout(() => no(new Error('geç kaldı')), 8000))]);
    let out = r.response ?? r.choices?.[0]?.message?.content ?? r.output_text ?? (r.output || []).flatMap(o => o.content || []).map(c => c.text || '').join(' '); if (typeof out !== 'string') out = JSON.stringify(out);
    const a = out.lastIndexOf('{"songs"') >= 0 ? out.lastIndexOf('{"songs"') : out.lastIndexOf('{'), j = JSON.parse(out.slice(a, out.lastIndexOf('}') + 1)); if (!Array.isArray(j.songs)) throw new Error('liste yok');
    return reply({ songs: j.songs.map(x => String(x).slice(0, 120).trim()).filter(Boolean).slice(0, 40) });
  } catch (e) { err = e; }
  throw err;
}
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': SITE, vary: 'origin' } });

export default {
  async fetch(req, env) {
    if (req.headers.get('origin') !== SITE) return reply({ error: 'Bu adres yalnızca Aux kimde? sitesi içindir.' }, 403);
    if (req.method !== 'POST') return reply({ ok: 1 });
    const url = new URL(req.url); if (url.searchParams.has('ayir')) try { return await split(req, env); } catch (e) { return reply({ error: 'Ayırma hata verdi.', detail: String(e && e.message || e).slice(0, 200) }, 502); }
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
