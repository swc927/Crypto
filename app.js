// Glowgrid Crypto by SWC
// Vanilla JS only

const defaultSymbols = ["BTCUSDT","ETHUSDT","SOLUSDT","BNBUSDT","XRPUSDT","ADAUSDT","DOGEUSDT","AVAXUSDT","TONUSDT","LTCUSDT"];
let symbols = JSON.parse(localStorage.getItem("gg_symbols") || "null") || defaultSymbols.slice(0, 8);
let priceMap = {};          // { sym: {price, open, time} }
let seriesMap = {};         // { sym: [Number,...] } rolling last 600 samples
let selected = localStorage.getItem("gg_selected") || symbols[0];
let ws = null;

const chartCanvas = document.getElementById("chartCanvas");
const chartTitle = document.getElementById("chartTitle");
const ctx = chartCanvas.getContext("2d");
const indicatorsBox = document.getElementById("indicators");

const board = document.getElementById("tickerBoard");
const newsList = document.getElementById("newsList");
const refreshNewsBtn = document.getElementById("refreshNews");

const symbolInput = document.getElementById("symbolInput");
const addSymbolBtn = document.getElementById("addSymbolBtn");

// Layout drag and drop
initDrag();

// Build initial tiles
function buildBoard(){
  board.innerHTML = "";
  symbols.forEach(sym => {
    const tile = document.createElement("div");
    tile.className = "tile";
    tile.dataset.sym = sym;
    tile.innerHTML = `
      <div class="row"><div class="sym">${sym}</div><div class="chg" id="chg_${sym}">0.00%</div></div>
      <div class="price" id="p_${sym}">0.00</div>
      <div class="row"><div class="muted" id="o_${sym}">open 0</div><div class="muted" id="t_${sym}"></div></div>
    `;
    tile.addEventListener("click", () => {
      selected = sym; localStorage.setItem("gg_selected", selected);
      chartTitle.textContent = `Chart ${selected}`;
      drawChart();
    });
    board.appendChild(tile);
  });
}

buildBoard();
chartTitle.textContent = `Chart ${selected}`;

// WebSocket connection
function wsUrlFor(symbols){
  const streams = symbols.map(s => `${s.toLowerCase()}@miniTicker`).join("/");
  return `wss://stream.binance.com:9443/stream?streams=${streams}`;
}

let retryTimer;
function connectWS(){
  clearTimeout(retryTimer);
  if(ws) try { ws.onclose = null; ws.close(); } catch {}
  ws = new WebSocket(wsUrlFor(symbols));
  ws.onopen = () => console.log("WS open");
  ws.onclose = () => { console.log("WS closed, retry soon"); retryTimer = setTimeout(connectWS, 3000); };
  ws.onerror = err => console.log("WS error", err);
  ws.onmessage = evt => {
    try{
      const msg = JSON.parse(evt.data);
      const d = msg.data; // miniTicker payload
      const sym = d.s;
      const price = parseFloat(d.c);
      const open = parseFloat(d.o);
      const time = new Date(d.E);
      priceMap[sym] = { price, open, time };
      if(!seriesMap[sym]) seriesMap[sym] = [];
      const arr = seriesMap[sym];
      arr.push(price);
      if(arr.length > 600) arr.shift();
      updateTile(sym);
      if(sym === selected) drawChart();
    }catch(e){ /* ignore parse error */ }
  };
}

// Update a single tile
function updateTile(sym){
  const info = priceMap[sym];
  if(!info) return;
  const priceEl = document.getElementById(`p_${sym}`);
  const chgEl = document.getElementById(`chg_${sym}`);
  const openEl = document.getElementById(`o_${sym}`);
  const timeEl = document.getElementById(`t_${sym}`);
  if(!priceEl) return;

  const {price, open, time} = info;
  const change = open ? ((price - open) / open) * 100 : 0;
  priceEl.textContent = formatNumber(price);
  chgEl.textContent = `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`;
  chgEl.className = "chg " + (change >= 0 ? "up" : "down");
  openEl.textContent = `open ${formatNumber(open)}`;
  timeEl.textContent = time.toLocaleTimeString();
}

// Simple number formatter
function formatNumber(n){
  if(n >= 1000) return n.toLocaleString(undefined, {maximumFractionDigits: 2});
  return n.toFixed(4);
}

// Minimal line chart with SMA and EMA overlays
function drawChart(){
  const data = seriesMap[selected] || [];
  ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
  // background glow grid
  const gw = chartCanvas.width, gh = chartCanvas.height;
  ctx.globalAlpha = 0.15;
  for(let x=0; x<gw; x+=60){ ctx.fillStyle = "#7c3aed"; ctx.fillRect(x,0,1,gh); }
  for(let y=0; y<gh; y+=60){ ctx.fillStyle = "#00d4ff"; ctx.fillRect(0,y,gw,1); }
  ctx.globalAlpha = 1.0;

  if(data.length < 2) return;

  const padding = { l: 50, r: 12, t: 12, b: 28 };
  const min = Math.min(...data);
  const max = Math.max(...data);
  const xs = (i) => padding.l + (i/(data.length-1)) * (gw - padding.l - padding.r);
  const ys = (v) => padding.t + (1 - (v - min)/(max - min || 1)) * (gh - padding.t - padding.b);

  // price line
  ctx.beginPath();
  ctx.lineWidth = 2;
  for(let i=0;i<data.length;i++){
    const x = xs(i), y = ys(data[i]);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.strokeStyle = "rgba(0,212,255,0.9)";
  ctx.shadowColor = "rgba(0,212,255,0.6)";
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // SMA 20
  const sma20 = SMA(data, 20);
  ctx.beginPath();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(124,58,237,0.9)";
  for(let i=0;i<sma20.length;i++){
    if(!sma20[i]) continue;
    const x = xs(i), y = ys(sma20[i]);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.stroke();

  // EMA 12
  const ema12 = EMA(data, 12);
  ctx.beginPath();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(0,255,163,0.9)";
  for(let i=0;i<ema12.length;i++){
    if(!ema12[i]) continue;
    const x = xs(i), y = ys(ema12[i]);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.stroke();

  // axes
  ctx.fillStyle = "#a9b1c6";
  ctx.font = "12px Outfit";
  ctx.fillText(max.toFixed(4), 6, padding.t + 12);
  ctx.fillText(min.toFixed(4), 6, gh - padding.b);
  ctx.fillText(selected, padding.l, gh - 6);

  // RSI 14 readout
  const rsi = RSI(data, 14);
  const lastRSI = rsi[rsi.length-1] || 50;
  const lastPrice = data[data.length-1];
  const lastChg = priceMap[selected] ? ((priceMap[selected].price - priceMap[selected].open) / priceMap[selected].open) * 100 : 0;
  indicatorsBox.innerHTML = `
    <div>SMA20: <b>${sma20[sma20.length-1] ? sma20[sma20.length-1].toFixed(4) : "..."}</b>
     EMA12: <b>${ema12[ema12.length-1] ? ema12[ema12.length-1].toFixed(4) : "..."}</b>
     RSI14: <b>${lastRSI.toFixed(1)}</b>
     Last: <b>${lastPrice ? formatNumber(lastPrice) : "..."}</b>
     Day: <b class="${lastChg>=0?"up":"down"}">${lastChg>=0?"+":""}${isFinite(lastChg)?lastChg.toFixed(2):"0.00"}%</b></div>`;
}

// Indicators
function SMA(arr, period){
  const res = new Array(arr.length).fill(null);
  let sum = 0;
  for(let i=0;i<arr.length;i++){
    sum += arr[i];
    if(i >= period) sum -= arr[i-period];
    if(i >= period-1) res[i] = sum / period;
  }
  return res;
}
function EMA(arr, period){
  const res = new Array(arr.length).fill(null);
  const k = 2/(period+1);
  for(let i=0;i<arr.length;i++){
    if(i===0) res[i] = arr[i];
    else if(i < period) res[i] = res[i-1] + k*(arr[i] - res[i-1]);
    else res[i] = res[i-1] + k*(arr[i] - res[i-1]);
  }
  return res;
}
function RSI(arr, period){
  const res = new Array(arr.length).fill(null);
  let gains = 0, losses = 0;
  for(let i=1; i<arr.length; i++){
    const chg = arr[i] - arr[i-1];
    const gain = Math.max(chg, 0);
    const loss = Math.max(-chg, 0);
    if(i <= period){
      gains += gain; losses += loss;
      if(i === period){
        const rs = (gains/period) / ((losses/period) || 1e-9);
        res[i] = 100 - 100/(1+rs);
      }
    }else{
      const prev = res[i-1];
      const avgGain = ((res._avgGain || gains/period) * (period-1) + gain) / period;
      const avgLoss = ((res._avgLoss || losses/period) * (period-1) + loss) / period;
      res._avgGain = avgGain; res._avgLoss = avgLoss;
      const rs = avgLoss === 0 ? 100 : avgGain / (avgLoss || 1e-9);
      res[i] = 100 - 100/(1+rs);
    }
  }
  return res;
}

// Add symbol
addSymbolBtn.addEventListener("click", () => {
  let sym = (symbolInput.value || "").toUpperCase().trim();
  if(!/^[A-Z]{3,15}$/.test(sym)) { alert("Enter symbol like BTCUSDT"); return; }
  if(symbols.includes(sym)) { alert("Already on board"); return; }
  if(symbols.length >= 12){ alert("Limit reached. Remove one before adding."); return; }
  symbols.push(sym);
  localStorage.setItem("gg_symbols", JSON.stringify(symbols));
  buildBoard();
  connectWS();
  symbolInput.value = "";
});

// News fetch using AllOrigins CORS bridge
const RSS_SOURCES = [
  "https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml",
  "https://cointelegraph.com/rss",
  "https://cryptoslate.com/feed/",
  "https://cryptonews.com/news/feed/"
];

async function fetchNews(){
  newsList.innerHTML = "<li class='news-item'>Loading news...</li>";
  const articles = [];
  for(const src of RSS_SOURCES){
    try{
      const url = "https://api.allorigins.win/raw?url=" + encodeURIComponent(src);
      const txt = await fetch(url, { cache: "no-cache" }).then(r => r.text());
      const xml = new window.DOMParser().parseFromString(txt, "text/xml");
      const items = Array.from(xml.querySelectorAll("item"));
      for(const it of items.slice(0, 15)){
        const title = it.querySelector("title")?.textContent?.trim();
        const link = it.querySelector("link")?.textContent?.trim();
        const pub = it.querySelector("pubDate")?.textContent || "";
        if(title && link){
          articles.push({ title, link: stripTracking(link), src: hostnameOf(link), time: new Date(pub) });
        }
      }
    }catch(e){
      console.warn("News source failed", src, e);
    }
  }
  // sort by time desc
  articles.sort((a,b) => (b.time || 0) - (a.time || 0));
  renderNews(articles.slice(0, 40));
}

function stripTracking(urlStr){
  try{
    const u = new URL(urlStr);
    const bad = new Set(["utm_source","utm_medium","utm_campaign","utm_content","utm_term","ref","fbclid","gclid","mc_cid","mc_eid","icid","ocid","cmpid","s_cid","rb_clickid"]);
    for(const k of Array.from(u.searchParams.keys())){
      if(bad.has(k) || k.toLowerCase().startsWith("utm_")) u.searchParams.delete(k);
    }
    return u.origin + u.pathname + (u.search ? u.search : "") + u.hash;
  }catch{ return urlStr; }
}
function hostnameOf(link){ try{ return new URL(link).hostname.replace("www.",""); }catch{ return "source"; } }

function renderNews(list){
  if(!list.length){ newsList.innerHTML = "<li class='news-item'>No news yet</li>"; return; }
  newsList.innerHTML = "";
  for(const a of list){
    const li = document.createElement("li");
    li.className = "news-item";
    li.innerHTML = `<a href="${a.link}" target="_blank" rel="noopener">${a.title}</a><span class="src">${a.src}</span>`;
    newsList.appendChild(li);
  }
}

refreshNewsBtn.addEventListener("click", fetchNews);

// Persist cards order
function initDrag(){
  const grid = document.getElementById("grid");
  let dragEl = null;
  grid.addEventListener("dragstart", e => {
    const card = e.target.closest(".card[draggable='true']");
    if(!card) return;
    dragEl = card;
    card.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
  });
  grid.addEventListener("dragend", e => {
    if(dragEl){ dragEl.classList.remove("dragging"); dragEl = null; saveOrder(); }
  });
  grid.addEventListener("dragover", e => {
    e.preventDefault();
    const card = e.target.closest(".card");
    if(!card || card === dragEl) return;
    card.classList.add("drop-target");
    const cards = Array.from(grid.children);
    const dragIndex = cards.indexOf(dragEl);
    const overIndex = cards.indexOf(card);
    if(dragIndex < overIndex) grid.insertBefore(card, dragEl);
    else grid.insertBefore(dragEl, card);
  });
  grid.addEventListener("dragleave", e => {
    const card = e.target.closest(".card");
    if(card) card.classList.remove("drop-target");
  });
  const order = JSON.parse(localStorage.getItem("gg_order") || "null");
  if(order){
    const modules = Array.from(grid.children);
    const map = Object.fromEntries(modules.map(m => [m.dataset.module, m]));
    order.forEach(key => { if(map[key]) grid.appendChild(map[key]); });
  }
  function saveOrder(){
    const order = Array.from(grid.children).map(c => c.dataset.module);
    localStorage.setItem("gg_order", JSON.stringify(order));
  }
}

// Convert USD to SGD for display if needed
let usdToSgd = 1.0;
async function loadFx(){
  try{
    // ExchangeRate API open access updates once per day, no key required
    const resp = await fetch("https://open.er-api.com/v6/latest/USD");
    const json = await resp.json();
    usdToSgd = json?.rates?.SGD || 1.0;
  }catch(e){ console.warn("FX failed", e); }
}
loadFx();

// Start everything
connectWS();
fetchNews();
setInterval(fetchNews, 15 * 60 * 1000);

// Expose a tiny API on window for quick testing
window.gg = {
  symbols, seriesMap, priceMap,
  setSelected: s => { selected = s; localStorage.setItem("gg_selected", s); drawChart(); },
  add: s => { symbolInput.value = s; addSymbolBtn.click(); },
  usdToSgd: () => usdToSgd
};
