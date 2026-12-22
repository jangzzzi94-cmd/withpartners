/* 보장분석표 담보 구성 (회원별) -- coverage.html 에서만 쓴다.
   회원이 "보장분석표 수정"에서 고른 담보/순서대로 (전)·(후)·종합비교·보장차이 화면과 엑셀을 만든다.
   기본 구성이면 아무것도 바꾸지 않는다(예전과 똑같이 동작). 담보 번호: 9~45 = 원래 줄, 46~ = 추가 담보,
   100000~ = 회원이 직접 만든 담보(손으로 입력). */
(function(){
"use strict";
if(typeof ROW_DEFS === "undefined" || typeof SUMMARY_GROUPS === "undefined") return;
var BASE = ROW_DEFS.map(function(d){ return d.slice(); });
var ORIG_SUM = SUMMARY_GROUPS;
var CUS_MIN = 100000;
var EXTRA = [
  [46,"암","중입자방사선","중입자만 읽습니다(양성자 제외)."],
  [47,"암","암 주요치료비"],
  [48,"암","암 수술비"],
  [49,"뇌혈관 질환","뇌혈관질환 수술비"],
  [50,"심장 질환","2대질환 주요치료비"],
  [51,"심장 질환","허혈성심장질환 수술비"],
  [52,"치매","중증 치매진단비","경증이라고 적히지 않은 치매진단비는 여기에 적습니다."],
  [53,"치매","경증 치매진단비"],
  [54,"입원비(일당)","질병 간호간병통합 일당"],
  [55,"입원비(일당)","상해 간호간병통합 일당"],
  [56,"사망","일반사망보험금","종신 상품은 질병·상해사망 중 작은 금액을 여기에 적습니다. 이 줄을 넣은 뒤에 올린 PDF부터 채워집니다."],
  [57,"배상책임","민사소송 법률비용"],
  [58,"화상/골절/깁스","치아보존치료비"],
  [59,"입원비(일당)","응급실 내원비","응급·비응급이 따로 적혀 있으면 더하지 않고 큰 금액 하나만 적습니다."]
];
var GROUP_ORDER = ["실비","암","뇌혈관 질환","심장 질환","치매","수술비","입원비(일당)","사망","후유장해","운전자","배상책임","화상/골절/깁스"];
var REG = {};
(function(){ var g = ""; BASE.forEach(function(d){ if(d[1]) g = d[1]; if(d[0] !== 45) REG[d[0]] = { l:d[2], g0:g, old:1, note:"" }; });
  EXTRA.forEach(function(e){ REG[e[0]] = { l:e[2], g0:e[1], old:0, note:e[3] || "" }; });
  if(REG[11]) REG[11].note = "통합암 진단비도 여기에 적습니다(여러 줄이어도 한 번만)."; })();
var J = function(o){ return JSON.stringify(o); };
var clone = function(o){ return o == null ? o : JSON.parse(JSON.stringify(o)); };

function defPool(){
  var m = {}; GROUP_ORDER.forEach(function(n){ m[n] = []; });
  Object.keys(REG).map(Number).sort(function(a,b){ return a-b; }).forEach(function(id){ (m[REG[id].g0] = m[REG[id].g0] || []).push(id); });
  m["사망"] = [56,32,33];
  return GROUP_ORDER.map(function(n){ return [n, m[n]]; });
}
function defaults(){
  return { v:1, pool:defPool(), cus:{}, mine:BASE.filter(function(d){ return d[0] !== 45; }).map(function(d){ return d[0]; }),
    sum:[ { name:"3대진단", items:[11,12,13,14,15,16,17,18,19,20] },
          { name:"수술비/후유장해", items:[21,22,23,24,25,26,27,34,35] },
          { name:"기타", items:[28,29,43,44,42,40,36,37,38,39] } ],
    diff:{ L:[ { name:"암", items:[11,12,13,14] }, { name:"뇌", items:[15] }, { name:"심장", items:[18,19] },
               { name:"수술", items:[21,22,23,24,25,26,27] }, { name:"후유장해", items:[34,35] } ], R:[] } };
}
// 저장돼 있던 구성을 지금 기준에 맞게 다듬는다(없어진 담보 빼기, 새로 생긴 담보 목록에 넣기 등)
function norm(c){
  var d = defaults();
  if(!c || typeof c !== "object") return d;
  var cus = {};
  if(c.cus && typeof c.cus === "object") Object.keys(c.cus).forEach(function(k){ var n = Number(k), t = String(c.cus[k] == null ? "" : c.cus[k]).trim().slice(0,30); if(n >= CUS_MIN && t) cus[n] = t; });
  var known = function(id){ return !!(REG[id] || cus[id]); };
  var seen = {}, pool = [];
  (Array.isArray(c.pool) ? c.pool : []).forEach(function(p){
    if(!Array.isArray(p)) return;
    var name = String(p[0] == null ? "" : p[0]).trim().slice(0,20) || "분류";
    var ids = (Array.isArray(p[1]) ? p[1] : []).map(Number).filter(function(id){ if(!known(id) || seen[id]) return false; seen[id] = 1; return true; });
    pool.push([name, ids]);
  });
  if(!pool.length){ pool = d.pool; pool.forEach(function(p){ p[1].forEach(function(id){ seen[id] = 1; }); }); }
  Object.keys(REG).map(Number).concat(Object.keys(cus).map(Number)).forEach(function(id){
    if(seen[id]) return;
    var gn = REG[id] ? REG[id].g0 : "직접 추가", grp = null;
    pool.forEach(function(p){ if(!grp && p[0] === gn) grp = p; });
    if(!grp){ grp = [gn, []]; pool.push(grp); }
    grp[1].push(id); seen[id] = 1;
  });
  pool = pool.filter(function(p){ return p[1].length || GROUP_ORDER.indexOf(p[0]) >= 0 || p[0] === "직접 추가"; });
  var ms = {};
  var mine = (Array.isArray(c.mine) ? c.mine : d.mine).map(Number).filter(function(id){ if(!known(id) || ms[id]) return false; ms[id] = 1; return true; });
  if(!mine.length){ mine = d.mine; ms = {}; mine.forEach(function(id){ ms[id] = 1; }); }
  var used;
  var box = function(b, max){ return { name:String((b && b.name) == null ? "" : b.name).trim().slice(0,max),
    items:((b && Array.isArray(b.items)) ? b.items : []).map(Number).filter(function(id){ if(!ms[id] || id === 9 || id === 10 || used[id]) return false; used[id] = 1; return true; }) }; };
  used = {};
  var srcSum = (Array.isArray(c.sum) && c.sum.length) ? c.sum : d.sum;
  var sum = [0,1,2].map(function(i){ return box(srcSum[i] || { name:"", items:[] }, 14); });
  used = {};
  var sd = (c.diff && typeof c.diff === "object") ? c.diff : d.diff;
  var diff = { L:(Array.isArray(sd.L) ? sd.L : []).slice(0,30).map(function(b){ return box(b, 10); }),
               R:(Array.isArray(sd.R) ? sd.R : []).slice(0,30).map(function(b){ return box(b, 10); }) };
  return { v:1, pool:pool, cus:cus, mine:mine, sum:sum, diff:diff };
}
function labelOf(c, id){ return (c.cus && c.cus[id]) || (REG[id] ? REG[id].l : ("담보 " + id)); }
function groupMap(c){ var g = {}; c.pool.forEach(function(p){ p[1].forEach(function(id){ g[id] = p[0]; }); }); return g; }
function derive(c){
  var grp = groupMap(c), defs = [], last = null, set = {};
  c.mine.forEach(function(id){ var gg = grp[id] || ""; defs.push([id, gg !== last ? gg : "", labelOf(c, id)]); last = gg; set[id] = 1; });
  defs.push(BASE[BASE.length - 1].slice());
  var d = defaults();
  return { defs:defs, grp:grp, set:set, rowsDef:J(defs) === J(BASE), sumDef:J(c.sum) === J(d.sum), diffDef:J(c.diff) === J(d.diff) };
}

var CFG = defaults(), ST = derive(CFG), UID = null;
var KEY = "wpCovLayout:v1:";

function rerender(){
  try{ if(typeof lastResult !== "undefined" && lastResult) renderPreview(lastResult); }catch(e){ console.error(e); }
  try{ buildAfterSheetSkeleton(); }catch(e){ console.error(e); }
  try{ renderMasterTable(); }catch(e){ console.error(e); }
  try{ renderSummarySheet(); renderDiffSheet(); }catch(e){ console.error(e); }
  try{ if(typeof syncStickyLeft === "function") syncStickyLeft(); }catch(e){}
}
function badge(){
  var el = document.getElementById("wlState"); if(!el) return;
  var custom = !(ST.rowsDef && ST.sumDef && ST.diffDef);
  el.textContent = custom ? ("내 구성 사용 중 · " + CFG.mine.length + "줄") : "";
}
function apply(c, force){
  CFG = c; ST = derive(c);
  var changed = J(ROW_DEFS) !== J(ST.defs);
  var sg = ST.sumDef ? ORIG_SUM : c.sum.map(function(b){ return { title:b.name, rows:b.items.slice() }; });
  if(J(SUMMARY_GROUPS) !== J(sg)) changed = true;
  ROW_DEFS = ST.defs; SUMMARY_GROUPS = sg;
  if(changed || force) rerender();
  badge();
}
async function init(){
  try{
    var s = await supabaseClient.auth.getSession();
    var uid = s && s.data && s.data.session && s.data.session.user && s.data.session.user.id;
    if(!uid) return;
    UID = uid;
    var cached = null;
    try{ cached = JSON.parse(localStorage.getItem(KEY + uid) || "null"); }catch(e){}
    if(cached) apply(norm(cached));
    var r = await supabaseClient.from("coverage_layouts").select("data").eq("user_id", uid).maybeSingle();
    if(r.error) return;
    if(r.data && r.data.data){
      var c = norm(r.data.data);
      if(J(c) !== J(CFG)) apply(c);
      try{ localStorage.setItem(KEY + uid, J(c)); }catch(e){}
    } else if(cached){
      apply(defaults());
      try{ localStorage.removeItem(KEY + uid); }catch(e){}
    }
  }catch(e){ console.error("담보 구성 불러오기 실패:", e); }
}
async function saveCfg(c){
  if(!UID) throw new Error("로그인 정보를 확인하지 못했습니다. 새로고침 후 다시 시도해주세요.");
  var r = await supabaseClient.from("coverage_layouts").upsert({ user_id:UID, data:c, updated_at:new Date().toISOString() });
  if(r.error) throw new Error(r.error.message || "저장하지 못했습니다.");
  try{ localStorage.setItem(KEY + UID, J(c)); }catch(e){}
}

window.wpLayInfo = function(row){
  var id = Number(row);
  if(!REG[id] && !CFG.cus[id]) return null;
  return { l:labelOf(CFG, id), g:ST.grp[id] || (REG[id] ? REG[id].g0 : "") };
};

/* ---------------- 금액 읽기: 추가 담보 ---------------- */
window.wpLayMatchExtra = function(lines, amounts, tags, productName){
  var has = function(id){ return !!ST.set[id]; };
  var add = function(id, a){ amounts[id] = (Number(amounts[id]) || 0) + a; };
  var d = 0, j = 0, g = 0, dental = 0, er = 0;
  (lines || []).forEach(function(line){
    var E = normalizeSpace(line.normName), D = normalizeSpace(line.rawName);
    if(!E && !D) return;
    if(/특정/.test(E) || /특정/.test(D)) return;
    var a = parseAmountToManwon(line.amount);
    if(!(a > 0)) return;
    if(D.indexOf("중입자") >= 0) add(46, a);
    if(/주요\s*치료비/.test(D)){
      if(/암/.test(D)){ if(!(/유사암/.test(D) && !/유사암\s*제외/.test(D))) add(47, a); }
      else if(/2대|뇌혈관|심장|심혈관|순환계/.test(D)) add(50, a);
    }
    if(E === "암수술" && !/로봇/.test(D)) add(48, a);
    if(E === "뇌혈관질환수술") add(49, a);
    if(E === "허혈성심장질환수술") add(51, a);
    if(E === "치매진단" || (/치매/.test(D) && /진단/.test(D))) add(/경증|경도/.test(D) ? 53 : 52, a);
    if(/간호\s*[·.ㆍ]?\s*간병\s*통합/.test(D) || /간호\s*[·.ㆍ]?\s*간병\s*통합/.test(E)){
      if(/^질병/.test(E) || (/질병/.test(D) && !/상해/.test(D))) add(54, a);
      else if(/^상해/.test(E) || /상해/.test(D)) add(55, a);
    }
    if(E === "민사소송법률비용" || /민사소송\s*법률/.test(D)) add(57, a);
    if(E === "치과치료(보존)" && /보존/.test(D)) dental = Math.max(dental, a);
    if(/응급실\s*내원/.test(D)) er = Math.max(er, a);
    var row = CLAUSE_ROW_MAP[E];
    if((row === 32 || row === 33) && !/암\s*발생|암\s*사망|3\s*대\s*질환\s*사망/.test(D)){
      if(/일반\s*사망/.test(D)) g = Math.max(g, a);
      else if(row === 32) d = Math.max(d, a);
      else j = Math.max(j, a);
    }
  });
  if(dental) amounts[58] = dental;
  if(er) amounts[59] = er;
  if(has(46)) tags.delete("중입자방사선");
  if(has(57)) tags.delete("민사소송법률비용");
  if(has(54)) tags.delete("질병간호통합서비스");
  if(has(55)) tags.delete("상해간호통합서비스");
  // 일반사망보험금 줄을 쓰는 회원만: 증권에 일반사망이라고 적혀 있으면 그 금액, 종신 상품이면 질병·상해사망 중 작은 금액
  if(has(56)){
    if(!g && /종신/.test(String(productName || "")) && d > 0 && j > 0){ g = Math.min(d, j); d -= g; j -= g; }
    if(g){
      amounts[56] = g;
      if(d) amounts[32] = d; else delete amounts[32];
      if(j) amounts[33] = j; else delete amounts[33];
    }
  }
};

/* ---------------- 화면: 보장차이(내 구성일 때) ---------------- */
window.wpLayRenderDiff = function(table, beforeTotal, afterTotal){
  if(ST.diffDef) return false;
  var num = function(n){ return n ? n.toLocaleString() : ""; };
  var h = "<thead><tr><td>구분</td><td>보장</td><td>전</td><td>후</td><td>차이</td></tr></thead><tbody>";
  var pd = afterTotal - beforeTotal;
  h += '<tr><td class="grouplabel">-</td><td class="item">보험료</td><td>' + num(beforeTotal) + "</td><td>" + num(afterTotal) + '</td><td class="' + (pd > 0 ? "diff-up" : pd < 0 ? "diff-down" : "") + '">' + num(pd) + "</td></tr>";
  CFG.diff.L.concat(CFG.diff.R).forEach(function(b){
    b.items.forEach(function(id, i){
      var bv = beforeRowSum(id), av = afterRowSum(id), dv = av - bv;
      h += '<tr><td class="grouplabel">' + (i === 0 ? esc(b.name) : "") + '</td><td class="item">' + esc(labelOf(CFG, id)) + "</td><td>" + num(bv) + "</td><td>" + num(av) + '</td><td class="' + (dv > 0 ? "diff-up" : dv < 0 ? "diff-down" : "") + '">' + num(dv) + "</td></tr>";
    });
  });
  table.innerHTML = h + "</tbody>";
  return true;
};

/* ---------------- 엑셀 ---------------- */
function IFF(k, row){ var ref = "'보장분석표(" + k + ")'!D" + row; return "IF(" + ref + '="", "", ' + ref + ")"; }
function unmergeFrom(ws, fromRow){
  ((ws.model && ws.model.merges) || []).slice().forEach(function(rg){ var m = /^[A-Z]+(\d+):/.exec(rg); if(m && Number(m[1]) >= fromRow) ws.unMergeCells(rg); });
}
function hasBorder(b){ return !!(b && (b.left || b.right || b.top || b.bottom)); }
// 보장분석표(전)/(후): 9행부터 내 구성 순서대로 줄을 다시 만든다. 돌려주는 값 = { 담보번호: 엑셀 줄 }
function rebuildRows(ws){
  var mine = CFG.mine, grp = ST.grp, N = mine.length, last = Math.max(ws.columnCount || 0, 13), r, c, k, S = {}, V = {};
  for(r = 9; r <= 46; r++){ S[r] = {}; for(c = 1; c <= last; c++) S[r][c] = clone(ws.getCell(r, c).style) || {}; }
  for(r = 9; r <= 45; r++) V[r] = { B:ws.getCell(r, 2).value, C:ws.getCell(r, 3).value, D:ws.getCell(r, 4).value };
  var f0 = ""; try{ f0 = String(ws.getCell(11, 4).formula || ""); }catch(e){}
  var em = /:([A-Z]+)\d+\)/.exec(f0), endCol = em ? em[1] : "Z";
  var hN = ws.getRow(11).height || 16.5, hT = ws.getRow(45).height || 59.25;
  var med = clone(S[9][5].border && S[9][5].border.top) || { style:"medium" };
  var thin = clone(S[12][5].border && S[12][5].border.top) || { style:"thin" };
  var firstOf = {}; BASE.forEach(function(d){ if(d[1] && d[0] !== 45) firstOf[d[1]] = d[0]; });
  unmergeFrom(ws, 9);
  var map = {}, pairs = [];
  for(k = 0; k < N; k++){
    var id = mine[k], g = grp[id];
    r = 9 + k; map[id] = r;
    var first = (k === 0 || grp[mine[k-1]] !== g), lastIn = (k === N-1 || grp[mine[k+1]] !== g);
    var src = (id >= 9 && id <= 44) ? id : 12, row = ws.getRow(r);
    row.height = hN; row.hidden = false;
    for(c = 1; c <= last; c++){
      var cell = ws.getCell(r, c), st = clone(c === 2 ? S[9][2] : S[src][c]) || {};
      if(c === 2) st.border = { top:med, bottom:med, left:(st.border && st.border.left) || med, right:(st.border && st.border.right) || med };
      else if(hasBorder(st.border)) st.border = Object.assign({}, st.border, { top:first ? med : thin, bottom:lastIn ? med : thin });
      cell.value = null; cell.style = st;
    }
    var lab = labelOf(CFG, id);
    if(id === 9 || id === 10){
      var paired = (id === 9 && mine[k+1] === 10 && grp[10] === g) || (id === 10 && k > 0 && mine[k-1] === 9 && grp[9] === g);
      if(paired){ if(id === 9){ ws.getCell(r, 3).value = V[9].C; pairs.push(r); } ws.getCell(r, 4).value = V[id].D; }
      else ws.getCell(r, 3).value = lab;
    } else {
      var tpl = (id <= 44 && REG[id] && lab === REG[id].l), c3 = ws.getCell(r, 3);
      c3.value = tpl ? V[id].C : lab;
      if(!tpl) c3.style = Object.assign({}, c3.style, { alignment:Object.assign({}, c3.style.alignment, { wrapText:false, shrinkToFit:true }) });
      ws.getCell(r, 4).value = { formula:"SUM(E" + r + ":" + endCol + r + ")", result:0 };
    }
  }
  pairs.forEach(function(pr){ ws.mergeCells(pr, 3, pr + 1, 3); });
  var a = 0;
  while(a < N){
    var b = a; while(b + 1 < N && grp[mine[b+1]] === grp[mine[a]]) b++;
    var gn = grp[mine[a]] || "", bv = gn;
    if(firstOf[gn]){ var tv = V[firstOf[gn]].B; var lines = (typeof tv === "string") ? tv.split("\n").length : 1; if(tv != null && lines <= (b - a + 1)) bv = tv; }
    if(b > a) ws.mergeCells(9 + a, 2, 9 + b, 2);
    ws.getCell(9 + a, 2).value = bv;
    a = b + 1;
  }
  var end = 9 + N, tr = ws.getRow(end);
  tr.height = hT; tr.hidden = false;
  for(c = 1; c <= last; c++){ var tc = ws.getCell(end, c); tc.value = null; tc.style = clone(S[45][c]) || {}; }
  ws.mergeCells(end, 2, end, 4);
  ws.getCell(end, 2).value = V[45].B;
  for(r = end + 1; r <= 45; r++){
    ws.getRow(r).height = undefined;
    for(c = 1; c <= last; c++){ var xc = ws.getCell(r, c); xc.value = null; xc.style = clone(S[46][c]) || {}; }
  }
  map[45] = end;
  ws.__wpRowMap = map; ws.__wpLastRow = end;
  return map;
}
// 종합비교/보장차이: 모양은 그대로 두고, 줄 위치가 바뀐 담보를 가리키는 수식만 고친다
function repoint(ws, map){
  ws.eachRow(function(row){ row.eachCell(function(cell){
    var f = null; try{ f = cell.formula; }catch(e){}
    if(!f || typeof f !== "string" || f.indexOf("보장분석표(") < 0) return;
    var miss = false;
    var nf = f.replace(/('보장분석표\((?:전|후)\)'!\$?D\$?)(\d+)/g, function(_, p, n){ n = Number(n); if(n < 9) return p + n; if(!map[n]){ miss = true; return p + n; } return p + map[n]; });
    if(miss) cell.value = null; else if(nf !== f) cell.value = { formula:nf };
  }); });
}
function sized(font, pt){ return Object.assign({}, font, { size:Math.max(7, Math.round(pt)) }); }
function regenSummary(ws, map){
  var boxes = CFG.sum, M = 1, r, c, i, S = {};
  boxes.forEach(function(b){ M = Math.max(M, b.items.length); });
  var R = Math.max(M, 10);
  for(r = 13; r <= 24; r++){ S[r] = {}; for(c = 1; c <= 15; c++) S[r][c] = clone(ws.getCell(r, c).style) || {}; }
  var h = R > 10 ? Math.max(12, 300 / R) : 30, fs = R > 10 ? 13 * h / 30 : 13;
  var med = clone(S[13][3].border && S[13][3].border.top) || { style:"medium" };
  var thin = clone(S[14][4].border && S[14][4].border.top) || { style:"thin" };
  var starts = [3, 7, 11], HIL = { 11:1, 15:1, 19:1, 40:1 }, dn = defaults().sum;
  boxes.forEach(function(b, bi){
    if(b.name === dn[bi].name) return;
    var cell = ws.getCell(9, starts[bi]), v = cell.value;
    if(v && v.richText && v.richText.length) cell.value = { richText:[{ font:v.richText[v.richText.length - 1].font, text:b.name }] };
    else cell.value = b.name;
  });
  for(i = 0; i < R; i++){
    r = 13 + i;
    var row = ws.getRow(r); row.height = h; row.hidden = false;
    [1, 2, 6, 10, 14, 15].forEach(function(cc){ var x = ws.getCell(r, cc); x.value = null; x.style = clone(S[14][cc]) || {}; });
    boxes.forEach(function(b, bi){
      var id = b.items[i], x = starts[bi], top = i === 0 ? med : thin, bot = i === R - 1 ? med : thin;
      [[S[13][7], 0], [S[13][4], 1], [S[13][5], 2]].forEach(function(t){
        var st = clone(t[0]) || {};
        st.border = Object.assign({}, st.border, { top:top, bottom:bot });
        st.font = sized(st.font, fs);
        st.alignment = Object.assign({}, st.alignment, { shrinkToFit:true, wrapText:false });
        if(t[1] === 0 && id && HIL[id] && S[13][3].fill) st.fill = clone(S[13][3].fill);
        var cell = ws.getCell(r, x + t[1]);
        cell.style = st;
        if(t[1] === 0) cell.value = id ? labelOf(CFG, id) : null;
        else cell.value = (id && map[id]) ? { formula:IFF(t[1] === 1 ? "전" : "후", map[id]) } : null;
      });
    });
  }
  var fr = 13 + R;
  ws.getRow(fr).height = 17.25; ws.getRow(fr + 1).height = 15.75;
  for(c = 1; c <= 15; c++){
    var a1 = ws.getCell(fr, c); a1.value = null; a1.style = clone(S[23][c]) || {};
    var a2 = ws.getCell(fr + 1, c); a2.value = null; a2.style = clone(S[24][c]) || {};
  }
  ws.pageSetup = ws.pageSetup || {};
  ws.pageSetup.printArea = "B2:N" + fr;
}
function regenDiff(ws, map){
  var keep = function(b){ return b.items.length > 0; };
  var L = CFG.diff.L.filter(keep), RR = CFG.diff.R.filter(keep), SP = 4, r, c, S = {};
  for(r = 6; r <= 29; r++){ S[r] = {}; for(c = 1; c <= 18; c++) S[r][c] = clone(ws.getCell(r, c).style) || {}; }
  var units = function(arr){ var u = 0; arr.forEach(function(b, i){ u += b.items.length * SP + (i ? 1 : 0); }); return u; };
  var U = Math.max(units(L), units(RR), 1), BUD = 645, u = Math.min(9.9375, BUD / U);
  if(u < 4.5) u = 4.5;
  var f = u / 9.9375;
  var med = clone(S[9][3].border && S[9][3].border.top) || { style:"medium" };
  var thin = clone(S[10][5].border && S[10][5].border.top) || { style:"thin" };
  unmergeFrom(ws, 8);
  var rem = BUD - U * u, fr = 9 + U + (rem > 1 ? 1 : 0), clearTo = Math.max(30, fr + 1);
  for(r = 9; r <= clearTo; r++){
    var row = ws.getRow(r); row.hidden = false; row.height = (r < 9 + U) ? u : (r === 9 + U && rem > 1) ? Math.min(rem, 400) : (r === fr ? 17.25 : undefined);
    for(c = 1; c <= 18; c++){
      var cell = ws.getCell(r, c); cell.value = null;
      cell.style = r > fr ? {} : (r === fr ? (clone(S[29][c]) || {}) : (clone(S[10][(c === 2 || c === 17 || c === 1 || c === 18) ? c : 7]) || {}));
    }
  }
  var side = function(arr, cols, k){
    var row0 = 9;
    arr.forEach(function(b, bi){
      if(bi) row0 += 1;
      var n = b.items.length, g1 = row0, g2 = row0 + n * SP - 1, rr, cc;
      for(rr = g1; rr <= g2; rr++) for(cc = cols.g[0]; cc <= cols.g[1]; cc++){
        var gs = clone(S[9][3]) || {};
        gs.border = { top:med, bottom:med, left:med, right:med };
        gs.font = sized(gs.font, 18 * Math.min(1, f * 1.15) * k);
        gs.alignment = Object.assign({}, gs.alignment, { wrapText:true });
        ws.getCell(rr, cc).style = gs;
      }
      ws.mergeCells(g1, cols.g[0], g2, cols.g[1]);
      ws.getCell(g1, cols.g[0]).value = b.name;
      b.items.forEach(function(id, i){
        var a = row0 + i * SP, z = a + SP - 1, top = i === 0 ? med : thin, bot = i === n - 1 ? med : thin;
        [["l", S[10][4], 18], ["b", S[10][5], 20], ["a", S[10][6], 20]].forEach(function(t){
          var cr = cols[t[0]];
          for(rr = a; rr <= z; rr++) for(cc = cr[0]; cc <= cr[1]; cc++){
            var st = clone(t[1]) || {};
            st.border = Object.assign({}, st.border, { top:top, bottom:bot });
            st.font = sized(st.font, t[2] * f * k);
            st.alignment = Object.assign({}, st.alignment, { shrinkToFit:true, wrapText:false });
            ws.getCell(rr, cc).style = st;
          }
          ws.mergeCells(a, cr[0], z, cr[1]);
        });
        ws.getCell(a, cols.l[0]).value = labelOf(CFG, id);
        ws.getCell(a, cols.b[0]).value = map[id] ? { formula:IFF("전", map[id]) } : null;
        ws.getCell(a, cols.a[0]).value = map[id] ? { formula:IFF("후", map[id]) } : null;
      });
      row0 = g2 + 1;
    });
  };
  side(L, { g:[3,3], l:[4,4], b:[5,5], a:[6,6] }, 1);
  if(RR.length){
    var K = 0.78, cols = { g:[8,8], l:[9,11], b:[12,13], a:[14,16] };
    side(RR, cols, K);
    [["g", S[6][3], "구성", 18], ["l", S[6][3], "보장", 18], ["b", S[6][5], "전", 20], ["a", S[6][6], "후", 20]].forEach(function(t){
      var cr = cols[t[0]], rr, cc;
      for(rr = 6; rr <= 7; rr++) for(cc = cr[0]; cc <= cr[1]; cc++){
        var st = clone(t[1]) || {};
        st.border = { top:med, bottom:med, left:t[0] === "g" ? med : thin, right:t[0] === "a" ? med : thin };
        st.font = sized(st.font, t[3] * K);
        st.alignment = Object.assign({}, st.alignment, { horizontal:"center", vertical:"middle" });
        ws.getCell(rr, cc).style = st;
      }
      ws.mergeCells(6, cr[0], 7, cr[1]);
      ws.getCell(6, cr[0]).value = t[2];
    });
  }
  ws.pageSetup = ws.pageSetup || {};
  ws.pageSetup.printArea = "B2:Q" + fr;
}
function hiddenSheet(wb, name){ var ws = wb.getWorksheet(name); if(!ws) ws = wb.addWorksheet(name, { state:"veryHidden" }); return ws; }
window.wpLayApplyWorkbook = function(wb){
  if(ST.rowsDef && ST.sumDef && ST.diffDef) return;
  var map = {}, r;
  for(r = 9; r <= 45; r++) map[r] = r;
  if(!ST.rowsDef){
    var wsB = wb.getWorksheet("보장분석표(전)"), wsA = wb.getWorksheet("보장분석표(후)");
    if(!wsB || !wsA) return;
    map = rebuildRows(wsB); rebuildRows(wsA);
    var cus = {}; CFG.mine.forEach(function(id){ if(CFG.cus[id]) cus[id] = CFG.cus[id]; });
    hiddenSheet(wb, "_wp_layout").getCell("A1").value = J({ v:1, map:map, cus:cus });
  }
  var wsS = wb.getWorksheet("종합 전.후 비교"), wsD = wb.getWorksheet("3-1. 보장차이");
  if(wsS){ if(!ST.sumDef) regenSummary(wsS, map); else if(!ST.rowsDef) repoint(wsS, map); }
  if(wsD){
    if(!ST.diffDef){
      regenDiff(wsD, map);
      var hs = hiddenSheet(wb, "_wp_diff"), n = 1;
      [["L", CFG.diff.L], ["R", CFG.diff.R]].forEach(function(sd){ sd[1].forEach(function(b){ b.items.forEach(function(id){
        if(!map[id]) return;
        hs.getCell(n, 1).value = sd[0]; hs.getCell(n, 2).value = b.name; hs.getCell(n, 3).value = labelOf(CFG, id);
        hs.getCell(n, 4).value = { formula:IFF("전", map[id]) }; hs.getCell(n, 5).value = { formula:IFF("후", map[id]) };
        hs.getCell(n, 6).value = id;
        n++;
      }); }); });
    } else if(!ST.rowsDef) repoint(wsD, map);
  }
};
// "이전 보장분석표 불러오기": 파일에 적어둔 줄 위치를 읽어 둔다(없으면 예전 파일 = 고정 줄)
window.wpLayReadFileMap = function(wb){
  try{
    var hs = wb.getWorksheet("_wp_layout"); if(!hs) return;
    var raw = hs.getCell("A1").value; if(raw && typeof raw === "object" && raw.richText) raw = raw.richText.map(function(x){ return x.text; }).join("");
    var j = JSON.parse(String(raw || ""));
    if(!j || !j.map) return;
    var byLabel = {}, map = {};
    Object.keys(CFG.cus).forEach(function(k){ byLabel[CFG.cus[k]] = Number(k); });
    Object.keys(j.map).forEach(function(k){
      var id = Number(k), row = Number(j.map[k]);
      if(!(row >= 9)) return;
      if(id >= CUS_MIN){ var lab = j.cus && j.cus[k]; if(!(CFG.cus[id] && CFG.cus[id] === lab)){ if(lab && byLabel[lab]) id = byLabel[lab]; else return; } }
      map[id] = row;
    });
    if(!map[45]) return;
    ["보장분석표(전)", "보장분석표(후)"].forEach(function(n){ var w = wb.getWorksheet(n); if(w) w.__wpRowMap = map; });
  }catch(e){ console.error("파일의 담보 구성 읽기 실패(기본 줄 위치로 읽음):", e); }
};

/* ---------------- 편집 창 ---------------- */
var W = null, WG = {}, etab = "rows", q = "", drag = null, built = false;
var $ = function(id){ return document.getElementById(id); };
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(ch){ return ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[ch]; }); }
var CSS = "#wlOvl{position:fixed;inset:0;z-index:100000;background:rgba(10,18,32,.55);display:grid;place-items:center;padding:16px;overscroll-behavior:contain;font-size:14px;line-height:1.5;color:#1c2b3a}#wlOvl[hidden]{display:none}"
+ "#wlOvl *{box-sizing:border-box}#wlOvl .wl-dlg{background:#f5f7fb;border-radius:14px;width:min(1180px,100%);height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}"
+ "#wlOvl .wl-h{background:#0a1a30;color:#fff;font-weight:800;padding:12px 18px;display:flex;align-items:center;flex:none}#wlOvl .wl-x0{margin-left:auto;border:0;background:none;color:#fff;font-size:22px;cursor:pointer;line-height:1;padding:0 4px}"
+ "#wlOvl .wl-t{flex:none;padding:12px 16px 0}#wlOvl .wl-b{padding:4px 16px 16px;overflow:auto;flex:1;min-height:0;overscroll-behavior:contain}"
+ "#wlOvl .wl-f{flex:none;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;background:#fff;border-top:1px solid #dfe5ec}#wlOvl .wl-f span{color:#5b6b7c;font-size:12.5px;margin-right:auto}"
+ "#wlOvl .wl-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}#wlOvl .wl-tab{border:1px solid #dfe5ec;background:#fff;border-radius:999px;padding:7px 16px;font:inherit;font-size:13px;cursor:pointer;color:#5b6b7c;font-weight:500}#wlOvl .wl-tab.on{background:#0f2545;border-color:#0f2545;color:#fff;font-weight:700}"
+ "#wlOvl .wl-btn{border:1px solid #dfe5ec;background:#fff;border-radius:8px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;color:#0f2545;white-space:nowrap;font-weight:500}#wlOvl .wl-btn.pri{background:#0f2545;border-color:#0f2545;color:#fff;font-weight:700}#wlOvl .wl-btn.sm{padding:4px 9px;font-size:12px}#wlOvl .wl-btn:disabled{opacity:.6;cursor:default}"
+ "#wlOvl input[type=text]{width:100%;padding:9px 11px;border:1px solid #dfe5ec;border-radius:8px;font:inherit;background:#fff;color:#1c2b3a}"
+ "#wlOvl .wl-card{background:#fff;border:1px solid #dfe5ec;border-radius:14px;padding:16px}#wlOvl .wl-card h3{margin:0 0 4px;font-size:15px;color:#0a1a30}#wlOvl .wl-hint{margin:0 0 12px;color:#5b6b7c;font-size:12.5px}"
+ "#wlOvl .wl-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}#wlOvl .wl-list{border:1px solid #dfe5ec;border-radius:10px;overflow:hidden;background:#fff}#wlOvl .wl-list .wl-di:first-child{border-top:0}"
+ "#wlOvl .wl-dz{min-height:40px}#wlOvl .wl-di{display:flex;align-items:center;gap:8px;padding:7px 8px;border-top:1px solid #dfe5ec;background:#fff;font-size:13px}#wlOvl .wl-di.drag{box-shadow:0 8px 22px rgba(15,37,69,.22);position:relative;z-index:5;border-radius:8px}"
+ "#wlOvl .wl-grip{display:flex;flex-direction:column;gap:3px;width:24px;padding:6px 5px;cursor:grab;touch-action:none;user-select:none;flex:none}#wlOvl .wl-grip b{display:block;height:2px;border-radius:2px;background:#5b6b7c}"
+ "#wlOvl .wl-x{border:0;background:none;color:#5b6b7c;font-size:17px;cursor:pointer;padding:0 6px;margin-left:auto;line-height:1}#wlOvl .wl-pg{font-size:12px;font-weight:800;color:#0f2545;background:#eef2f8;padding:6px 10px}"
+ "#wlOvl .wl-empty{padding:14px;text-align:center;color:#5b6b7c;font-size:12.5px}#wlOvl .wl-tag{font-size:10.5px;font-weight:700;border-radius:5px;padding:1px 6px;white-space:nowrap}#wlOvl .wl-tag.auto{background:#e8f6ee;color:#1e7e50}#wlOvl .wl-tag.man{background:#fdecea;color:#c0392b}#wlOvl .wl-tag.new{background:#e8eef8;color:#2b5190}"
+ "#wlOvl .wl-nt{display:block;font-size:11.5px;color:#5b6b7c;line-height:1.45;margin-top:1px}#wlOvl .wl-add{display:flex;gap:8px;margin-top:10px}"
+ "#wlOvl .wl-boxes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}#wlOvl .wl-box{border:1px solid #dfe5ec;border-radius:12px;background:#fff;overflow:hidden}#wlOvl .wl-box-h{display:flex;gap:6px;align-items:center;background:#eef2f8;padding:8px}#wlOvl .wl-box-h input{font-weight:700;padding:6px 8px}"
+ "#wlOvl .wl-three{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,.8fr);gap:14px}#wlOvl .wl-side-t{font-weight:800;color:#0a1a30;margin:0 0 8px;display:flex;align-items:center;gap:8px}#wlOvl .wl-side{display:flex;flex-direction:column;gap:10px;min-height:120px;border:2px dashed #dfe5ec;border-radius:12px;padding:10px}"
+ "#wlOvl .wl-tray{background:#fafbfd;border-style:dashed}#wlOvl .wl-tray .wl-di{background:transparent}#wlOvl .wl-tray .wl-x{display:none}#wlOvl .wl-msg{color:#c0392b;font-size:12.5px;margin-right:0}"
+ "html.wl-lock,html.wl-lock body{overflow:hidden!important}body.wl-sorting{user-select:none;cursor:grabbing}"
+ "@media (max-width:860px){#wlOvl .wl-cols,#wlOvl .wl-boxes,#wlOvl .wl-three{grid-template-columns:1fr}#wlOvl{padding:0}#wlOvl .wl-dlg{border-radius:0}}";
function build(){
  if(built) return; built = true;
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  var o = document.createElement("div"); o.id = "wlOvl"; o.hidden = true;
  o.innerHTML = '<div class="wl-dlg" role="dialog" aria-modal="true" aria-label="보장분석표 수정"><div class="wl-h">✏️ 보장분석표 수정<button type="button" class="wl-x0" id="wlClose" aria-label="닫기">×</button></div>'
    + '<div class="wl-t"><div class="wl-tabs" id="wlTabs"></div></div><div class="wl-b" id="wlBody"></div>'
    + '<div class="wl-f"><span>저장하면 (전)·(후)·종합비교·보장차이·엑셀이 모두 이 구성으로 바뀝니다. 표 모양(양식)은 그대로입니다.</span><b class="wl-msg" id="wlMsg"></b><button type="button" class="wl-btn" id="wlReset">기본 구성으로</button><button type="button" class="wl-btn pri" id="wlSave">저장</button></div></div>';
  document.body.appendChild(o);
  var body = $("wlBody");
  body.addEventListener("pointerdown", function(e){
    var g = e.target.closest(".wl-grip"); if(!g) return;
    var el = g.closest(".wl-di"); e.preventDefault();
    drag = { el:el, fam:FAMILY[el.closest(".wl-dz").dataset.zone], moved:false };
    try{ g.setPointerCapture(e.pointerId); }catch(err){}
    el.classList.add("drag"); document.body.classList.add("wl-sorting");
  });
  document.addEventListener("pointermove", function(e){
    if(!drag) return; e.preventDefault();
    var zone = null;
    body.querySelectorAll(".wl-dz").forEach(function(z){
      if(FAMILY[z.dataset.zone] !== drag.fam) return;
      var r = (z.closest(".wl-box") || z).getBoundingClientRect();
      if(e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4) zone = z;
    });
    if(zone){
      var bf = null, items = Array.prototype.filter.call(zone.querySelectorAll(".wl-di"), function(x){ return x !== drag.el; });
      for(var i = 0; i < items.length; i++){ var b = items[i].getBoundingClientRect(); if(e.clientY < b.top + b.height / 2){ bf = items[i]; break; } }
      if(drag.el.parentNode !== zone || bf !== drag.el.nextElementSibling){
        var em = zone.querySelector(".wl-empty"); if(em) em.remove();
        if(bf) zone.insertBefore(drag.el, bf); else zone.appendChild(drag.el);
        drag.moved = true;
      }
    }
    var sb = body.getBoundingClientRect();
    if(e.clientY < sb.top + 50) body.scrollTop -= 14; else if(e.clientY > sb.bottom - 50) body.scrollTop += 14;
  }, { passive:false });
  var endDrag = function(){
    if(!drag) return; var d = drag; drag = null;
    d.el.classList.remove("drag"); document.body.classList.remove("wl-sorting");
    if(d.moved){ var st2 = body.scrollTop; readDom(); draw(); body.scrollTop = st2; }
  };
  document.addEventListener("pointerup", endDrag); document.addEventListener("pointercancel", endDrag);
  body.addEventListener("input", function(e){
    var t = e.target;
    if(t.id === "wlQ"){ q = t.value; var p = t.selectionStart; draw(); var n = $("wlQ"); n.focus(); try{ n.setSelectionRange(p, p); }catch(err){} }
    else if(t.dataset.sumname != null) W.sum[Number(t.dataset.sumname)].name = t.value;
    else if(t.dataset.diffname){ var a = t.dataset.diffname.split(":"); W.diff[a[0]][Number(a[1])].name = t.value; }
  });
  body.addEventListener("change", function(e){
    var k = Number(e.target.dataset.pick); if(!k) return;
    if(e.target.checked) place(k); else W.mine = W.mine.filter(function(x){ return x !== k; });
    var st2 = body.scrollTop; draw(); body.scrollTop = st2;
  });
  body.addEventListener("keydown", function(e){ if(e.key === "Enter" && e.target.id === "wlCustom"){ e.preventDefault(); addCustom(); } });
  body.addEventListener("click", function(e){
    var t = e.target.closest("button"); if(!t) return;
    var st2 = body.scrollTop, a;
    if(t.id === "wlAddCustom"){ addCustom(); return; }
    if(t.dataset.delcus){ delCustom(Number(t.dataset.delcus)); }
    else if(t.dataset.rm){
      var k = Number(t.dataset.rm), not = function(x){ return x !== k; };
      if(etab === "rows") W.mine = W.mine.filter(not);
      else if(etab === "sum") W.sum.forEach(function(b){ b.items = b.items.filter(not); });
      else ["L","R"].forEach(function(s){ W.diff[s].forEach(function(b){ b.items = b.items.filter(not); }); });
    }
    else if(t.dataset.move){ a = t.dataset.move.split(":"); var mv = W.diff[a[0]].splice(Number(a[1]), 1)[0]; W.diff[a[0] === "L" ? "R" : "L"].push(mv); }
    else if(t.dataset.delgrp){ a = t.dataset.delgrp.split(":"); W.diff[a[0]].splice(Number(a[1]), 1); }
    else if(t.dataset.addgrp){ W.diff[t.dataset.addgrp].push({ name:"새 묶음", items:[] }); }
    else return;
    draw(); body.scrollTop = st2;
  });
  $("wlTabs").addEventListener("click", function(e){ var t = e.target.dataset.etab; if(!t) return; etab = t; draw(); body.scrollTop = 0; });
  $("wlClose").addEventListener("click", function(){ openEdit(false); });
  o.addEventListener("click", function(e){ if(e.target === o) openEdit(false); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && !o.hidden) openEdit(false); });
  $("wlReset").addEventListener("click", function(){ var cus = W.cus; W = norm(Object.assign(defaults(), { cus:cus })); draw(); });
  $("wlSave").addEventListener("click", async function(){
    var btn = $("wlSave"), msg = $("wlMsg");
    prune(W);
    W.diff.L = W.diff.L.filter(function(b){ return b.items.length; }); W.diff.R = W.diff.R.filter(function(b){ return b.items.length; });
    var c = norm(W);
    btn.disabled = true; btn.textContent = "저장 중..."; msg.textContent = "";
    try{ await saveCfg(c); apply(c, true); openEdit(false); }
    catch(err){ msg.textContent = "저장하지 못했습니다: " + (err && err.message ? err.message : err); }
    finally{ btn.disabled = false; btn.textContent = "저장"; }
  });
}
var FAMILY = { pool:"pool", mine:"mine", sum:"sum", sumrest:"sum", diff:"diff", diffrest:"diff" };
function prune(c){
  var ok = {}; c.mine.forEach(function(k){ ok[k] = 1; });
  var f = function(k){ return ok[k] && k !== 9 && k !== 10; };
  c.sum.forEach(function(b){ b.items = b.items.filter(f); });
  ["L","R"].forEach(function(s){ c.diff[s].forEach(function(b){ b.items = b.items.filter(f); }); });
}
// 담보를 내 구성에 넣을 때: 같은 분류 줄들 사이(목록 순서대로)에 끼워 넣는다
function place(k){
  WG = groupMap(W);
  W.mine = W.mine.filter(function(x){ return x !== k; });
  var g = WG[k], ids = [], i, before = -1, lastSame = -1;
  W.pool.forEach(function(p){ if(p[0] === g) ids = p[1]; });
  var ki = ids.indexOf(k);
  for(i = 0; i < W.mine.length; i++){ if(WG[W.mine[i]] === g){ lastSame = i; if(before < 0 && ids.indexOf(W.mine[i]) > ki) before = i; } }
  if(before >= 0) W.mine.splice(before, 0, k);
  else if(lastSame >= 0) W.mine.splice(lastSame + 1, 0, k);
  else {
    var order = W.pool.map(function(p){ return p[0]; }), gi = order.indexOf(g), pos = -1;
    for(i = 0; i < W.mine.length; i++){ if(order.indexOf(WG[W.mine[i]]) > gi){ pos = i; break; } }
    if(pos < 0) W.mine.push(k); else W.mine.splice(pos, 0, k);
  }
}
function addCustom(){
  var inp = $("wlCustom"), n = inp ? inp.value.trim().slice(0,30) : ""; if(!n) return;
  var id; do{ id = CUS_MIN + Math.floor(Math.random() * 899999999); }while(W.cus[id] || REG[id]);
  var grp = null; W.pool.forEach(function(p){ if(p[0] === "직접 추가") grp = p; });
  if(!grp){ grp = ["직접 추가", []]; W.pool.push(grp); }
  grp[1].push(id); W.cus[id] = n; W.mine.push(id);
  draw(); var b = $("wlBody"); b.scrollTop = b.scrollHeight;
}
function delCustom(id){
  var not = function(x){ return x !== id; };
  delete W.cus[id];
  W.pool.forEach(function(p){ p[1] = p[1].filter(not); });
  W.mine = W.mine.filter(not);
  W.sum.forEach(function(b){ b.items = b.items.filter(not); });
  ["L","R"].forEach(function(s){ W.diff[s].forEach(function(b){ b.items = b.items.filter(not); }); });
}
function itemHtml(k, extra){
  return '<div class="wl-di" data-k="' + k + '"><span class="wl-grip" title="끌어서 옮기기"><b></b><b></b><b></b></span><div style="min-width:0;flex:1">' + esc(labelOf(W, k)) + (extra || "") + '</div><button type="button" class="wl-x" data-rm="' + k + '" title="빼기">×</button></div>';
}
function draw(){
  prune(W); WG = groupMap(W);
  $("wlTabs").innerHTML = [["rows","① 보장분석표 담보"],["sum","② 종합 전.후 비교 구성"],["diff","③ 보장차이 구성"]].map(function(t){ return '<button type="button" class="wl-tab' + (etab === t[0] ? " on" : "") + '" data-etab="' + t[0] + '">' + t[1] + "</button>"; }).join("");
  var body = $("wlBody"), inMine = {}; W.mine.forEach(function(k){ inMine[k] = 1; });
  if(etab === "rows"){
    var qq = q.trim(), pool = "";
    W.pool.forEach(function(p){
      var rows = p[1].filter(function(k){ return !qq || labelOf(W, k).indexOf(qq) >= 0; });
      if(!rows.length && qq) return;
      pool += '<div class="wl-pg">' + esc(p[0]) + '</div><div class="wl-dz" data-zone="pool" data-g="' + esc(p[0]) + '">' + rows.map(function(k){
        var cu = k >= CUS_MIN, r = REG[k] || {};
        return '<div class="wl-di" data-k="' + k + '">' + (qq ? "" : '<span class="wl-grip" title="끌어서 다른 분류로 옮기기"><b></b><b></b><b></b></span>')
          + '<label style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer;margin:0;font-weight:400"><input type="checkbox" data-pick="' + k + '"' + (inMine[k] ? " checked" : "") + ' style="width:16px;height:16px;accent-color:#0f2545;flex:none"><span>' + esc(labelOf(W, k)) + (r.note ? '<small class="wl-nt">' + esc(r.note) + "</small>" : "") + "</span></label>"
          + (cu ? '<span class="wl-tag man">손입력</span><button type="button" class="wl-x" style="margin-left:0" data-delcus="' + k + '" title="이 담보 삭제">×</button>' : ((r.old ? "" : '<span class="wl-tag new">새로 추가</span> ') + '<span class="wl-tag auto">자동</span>')) + "</div>";
      }).join("") + "</div>";
    });
    body.innerHTML = '<div class="wl-cols"><div class="wl-card"><h3>전체 담보 목록</h3><p class="wl-hint">체크하면 내 구성에 들어갑니다. 줄 세 개(≡)를 끌면 담보를 다른 분류로 옮기거나 자리를 바꿉니다.</p>'
      + '<input type="text" id="wlQ" placeholder="담보 이름 검색" value="' + esc(qq) + '"><div class="wl-list" style="margin-top:10px">' + pool + "</div>"
      + '<div class="wl-add"><input type="text" id="wlCustom" placeholder="목록에 없는 담보 직접 추가 (금액은 손으로 입력)" maxlength="30"><button type="button" class="wl-btn" id="wlAddCustom">추가</button></div></div>'
      + '<div class="wl-card"><h3>내 보장분석표 구성 <span style="font-weight:500;color:#5b6b7c;font-size:13px">· ' + W.mine.length + '줄 + 기타</span></h3><p class="wl-hint">표에 나오는 줄 순서입니다. 줄 세 개(≡)를 끌어 순서를 바꿉니다. 같은 분류가 이어진 줄끼리 왼쪽 "구분" 칸이 묶입니다.</p>'
      + '<div class="wl-list"><div class="wl-dz" data-zone="mine">' + (W.mine.map(function(k){ return itemHtml(k, '<small class="wl-nt">' + esc(WG[k] || "") + "</small>"); }).join("") || '<div class="wl-empty">왼쪽에서 담보를 체크해 주세요.</div>') + "</div></div></div></div>";
  } else if(etab === "sum"){
    var placed = {}; W.sum.forEach(function(b){ b.items.forEach(function(k){ placed[k] = 1; }); });
    var rest = W.mine.filter(function(k){ return !placed[k] && k !== 9 && k !== 10; });
    body.innerHTML = '<p class="wl-hint" style="margin:6px 0 12px">저장되는 엑셀의 "종합 전.후 비교"와 같은 세 칸입니다. 칸 이름을 바꾸고, 담보를 끌어서 칸 사이로 옮기거나 순서를 바꿉니다. 한 칸에 10줄이 넘으면 줄 높이와 글자를 줄여 한 장에 넣습니다.</p><div class="wl-boxes">'
      + W.sum.map(function(b, i){ return '<div class="wl-box"><div class="wl-box-h"><input type="text" value="' + esc(b.name) + '" data-sumname="' + i + '" maxlength="14"><span class="wl-tag ' + (b.items.length > 10 ? "man" : "auto") + '">' + b.items.length + '줄</span></div><div class="wl-dz" data-zone="sum" data-i="' + i + '">' + b.items.map(function(k){ return itemHtml(k); }).join("") + "</div></div>"; }).join("")
      + '<div class="wl-box wl-tray"><div class="wl-box-h"><b style="padding:6px 4px;color:#5b6b7c">넣지 않은 담보</b></div><div class="wl-dz" data-zone="sumrest">' + (rest.map(function(k){ return itemHtml(k); }).join("") || '<div class="wl-empty">모두 들어가 있습니다.</div>') + "</div></div></div>";
  } else {
    var placed2 = {}; ["L","R"].forEach(function(s){ W.diff[s].forEach(function(b){ b.items.forEach(function(k){ placed2[k] = 1; }); }); });
    var rest2 = W.mine.filter(function(k){ return !placed2[k] && k !== 9 && k !== 10; });
    var side = function(s){ return W.diff[s].map(function(b, i){ return '<div class="wl-box"><div class="wl-box-h"><input type="text" value="' + esc(b.name) + '" data-diffname="' + s + ":" + i + '" maxlength="10"><button type="button" class="wl-btn sm" data-move="' + s + ":" + i + '">' + (s === "L" ? "오른쪽으로 →" : "← 왼쪽으로") + '</button><button type="button" class="wl-x" style="margin:0" data-delgrp="' + s + ":" + i + '" title="묶음 삭제">×</button></div><div class="wl-dz" data-zone="diff" data-s="' + s + '" data-i="' + i + '">' + b.items.map(function(k){ return itemHtml(k); }).join("") + "</div></div>"; }).join(""); };
    body.innerHTML = '<p class="wl-hint" style="margin:6px 0 12px">저장되는 엑셀의 "3-1. 보장차이"와 같은 구조입니다. 묶음(암, 뇌, 심장…)을 왼쪽·오른쪽 두 단에 나눠 놓을 수 있고, 담보를 끌어서 묶음 사이로 옮깁니다. 줄이 많으면 줄 높이와 글자를 줄여 한 장에 넣습니다.</p>'
      + '<div class="wl-three"><div><p class="wl-side-t">왼쪽 단 <button type="button" class="wl-btn sm" data-addgrp="L">+ 묶음 추가</button></p><div class="wl-side">' + (side("L") || '<div class="wl-empty">묶음이 없습니다.</div>') + "</div></div>"
      + '<div><p class="wl-side-t">오른쪽 단 <button type="button" class="wl-btn sm" data-addgrp="R">+ 묶음 추가</button></p><div class="wl-side">' + (side("R") || '<div class="wl-empty">비어 있습니다. 왼쪽 묶음의 "오른쪽으로 →"를 누르거나 묶음을 추가하세요.</div>') + "</div></div>"
      + '<div><p class="wl-side-t" style="color:#5b6b7c">넣지 않은 담보</p><div class="wl-box wl-tray"><div class="wl-dz" data-zone="diffrest">' + (rest2.map(function(k){ return itemHtml(k); }).join("") || '<div class="wl-empty">모두 들어가 있습니다.</div>') + "</div></div></div></div>";
  }
}
// 끌어서 옮긴 뒤 화면 순서를 다시 읽어 구성에 반영
function readDom(){
  var body = $("wlBody");
  var keys = function(z){ return Array.prototype.map.call(z.querySelectorAll(".wl-di"), function(x){ return Number(x.dataset.k); }); };
  if(etab === "rows"){
    var m = body.querySelector('[data-zone="mine"]'); if(m) W.mine = keys(m);
    if(!q.trim()){
      var old = groupMap(W);
      body.querySelectorAll('[data-zone="pool"]').forEach(function(z){ W.pool.forEach(function(p){ if(p[0] === z.dataset.g) p[1] = keys(z); }); });
      var now = groupMap(W);
      W.mine.slice().forEach(function(k){ if(old[k] !== now[k]) place(k); });
    }
  } else if(etab === "sum"){ body.querySelectorAll('[data-zone="sum"]').forEach(function(z){ W.sum[Number(z.dataset.i)].items = keys(z); }); }
  else { body.querySelectorAll('[data-zone="diff"]').forEach(function(z){ W.diff[z.dataset.s][Number(z.dataset.i)].items = keys(z); }); }
}
function openEdit(on){
  build();
  $("wlOvl").hidden = !on;
  document.documentElement.classList.toggle("wl-lock", on);
  if(on){ W = clone(CFG); etab = "rows"; q = ""; $("wlMsg").textContent = ""; draw(); $("wlBody").scrollTop = 0; }
}
var ob = document.getElementById("wlOpenBtn");
if(ob) ob.addEventListener("click", function(){ openEdit(true); });
window.wpLayOpen = openEdit;
window.__wpLay = { get cfg(){ return CFG; }, get st(){ return ST; }, apply:function(c, force){ apply(norm(c), force); }, defaults:defaults, norm:norm };
init();
})();
