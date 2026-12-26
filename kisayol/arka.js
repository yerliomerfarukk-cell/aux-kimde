const SITE = 'https://yerliomerfarukk-cell.github.io/aux-kimde/*';
// Tuşa basıldı: odadaki sekmeye haber ver
chrome.commands.onCommand.addListener(async k => {
  const all = await chrome.tabs.query({ url: SITE }), inRoom = all.filter(t => t.url.includes('#'));
  const t = (inRoom.length ? inRoom : all).sort((a, b) => (b.audible - a.audible) || ((b.lastAccessed || 0) - (a.lastAccessed || 0)))[0];
  if (t) chrome.tabs.sendMessage(t.id, { k }).catch(() => {});
});
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (m.iste === 'ayar') chrome.tabs.create({ url: /OPR\//.test(navigator.userAgent) ? 'opera://settings/keyboardShortcuts' : 'chrome://extensions/shortcuts' });
  if (m.iste === 'bilgi') { chrome.commands.getAll().then(l => reply(l.map(x => ({ ad: x.name, tus: x.shortcut })))); return true; }
});
// Kurulduğunda açık olan sekmeler yenilenmeden çalışsın
chrome.runtime.onInstalled.addListener(async () => {
  for (const t of await chrome.tabs.query({ url: SITE })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['sayfa.js'] }).catch(() => {});
});
