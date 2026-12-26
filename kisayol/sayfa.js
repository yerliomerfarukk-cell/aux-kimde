if (!globalThis.auxKisayol) {
  globalThis.auxKisayol = true;
  const tell = m => window.postMessage(m, location.origin);
  const info = () => chrome.runtime.sendMessage({ iste: 'bilgi' }).then(tuslar => tell({ aux: 'hazir', tuslar })).catch(() => {});
  chrome.runtime.onMessage.addListener(m => { if (['sarki', 'sonraki', 'onceki', 'durdur'].includes(m.k)) tell({ aux: m.k }); });
  window.addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.auxIste === 'bilgi') info();
    if (e.data?.auxIste === 'ayar') chrome.runtime.sendMessage({ iste: 'ayar' }).catch(() => {});
  });
  info();
}
