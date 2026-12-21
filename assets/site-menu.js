/* With Partner 왼쪽 메뉴 (모든 로그인 페이지 공통)
   - supabase-client.js 가 이 파일을 불러온다. 각 페이지 HTML은 고칠 필요가 없다.
   - 분류(업무/기능 …)와 순서는 관리자 페이지 > "메뉴 분류 관리"에서 정하고 site_settings 테이블(key='menu')에 저장된다.
   - 새 기능 페이지를 만들면 아래 WP_MENU_ITEMS 에 한 줄만 추가하면 된다(분류에 안 넣은 항목은 "기타"로 나온다).
   - 넓은 표를 쓰는 페이지(보장분석표, 보장 한눈에 보기)는 화면을 좁히지 않도록 ☰ 버튼으로 여는 방식이다. */
(function(){
  if(window.__wpMenuLoaded) return; window.__wpMenuLoaded = true;

  var ITEMS = {
    history:         { label: "병력정리",        icon: "📋", href: "history.html",         desc: "기본진료정보와 세부진료정보를 업로드해 자동으로 병력을 정리하고 고지사항 텍스트를 생성합니다." },
    coverage:        { label: "보장분석표",      icon: "📊", href: "coverage.html",        desc: "가입된 보장 내역을 업로드해 보장분석표(전)/(후)를 자동으로 만듭니다." },
    family_coverage: { label: "가족보장분석",    icon: "👨‍👩‍👧‍👦", href: "family-coverage.html", desc: "가족 구성원별 보장분석표를 모아 하나의 통합 리포트로 비교합니다." },
    coverage_view:   { label: "보장 한눈에 보기", icon: "🔎", href: "coverage-view.html",   desc: "보장분석 PDF를 올리면 보장현황·가입현황·진단을 한눈에 보는 화면으로 정리해 줍니다." },
    confirm:         { label: "3종확인서",       icon: "✅", href: "confirm-helper.html",  desc: "청약 문자를 붙여넣으면 확인서에 넣을 항목을 뽑아 바로 복사할 수 있습니다." },
    charge:          { label: "포인트 충전",     icon: "💳", href: "charge.html",          desc: "포인트를 충전합니다." }
  };
  var DEFAULT = { groups: [
    { id: "work",  name: "업무", items: ["history", "coverage", "family_coverage", "coverage_view"] },
    { id: "tools", name: "기능", items: ["confirm", "charge"] }
  ] };
  var CACHE_KEY = "wp_menu_cfg_v1";

  // 저장된 설정을 화면에 쓸 수 있게 정리: 없는 항목은 빼고, 어느 분류에도 없는 항목은 "기타"로 모은다
  function normalize(cfg){
    var seen = {}, groups = [];
    ((cfg && Array.isArray(cfg.groups)) ? cfg.groups : DEFAULT.groups).forEach(function(g, i){
      if(!g) return;
      var items = (Array.isArray(g.items) ? g.items : []).filter(function(k){ if(!ITEMS[k] || seen[k]) return false; seen[k] = 1; return true; });
      groups.push({ id: String(g.id || ("g" + i)), name: String(g.name || "분류").slice(0, 20), items: items });
    });
    var rest = Object.keys(ITEMS).filter(function(k){ return !seen[k]; });
    if(rest.length) groups.push({ id: "_etc", name: "기타", items: rest });
    return { groups: groups };
  }
  function cached(){ try{ return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); }catch(e){ return null; } }
  async function fetchCfg(){
    try{
      var r = await supabaseClient.from("site_settings").select("value").eq("key", "menu").maybeSingle();
      if(!r.error && r.data && r.data.value){ try{ localStorage.setItem(CACHE_KEY, JSON.stringify(r.data.value)); }catch(e){} return normalize(r.data.value); }
      if(!r.error && !r.data){ try{ localStorage.removeItem(CACHE_KEY); }catch(e){} return normalize(null); }
    }catch(e){}
    return normalize(cached());
  }
  window.WP_MENU_ITEMS = ITEMS;
  window.wpMenuNormalize = normalize;
  window.wpMenuCached = function(){ return normalize(cached()); };
  window.wpMenuFetch = fetchCfg;
  window.wpMenuSave = async function(cfg){
    var value = { groups: normalize(cfg).groups.filter(function(g){ return g.id !== "_etc" || g.items.length; }) };
    var r = await supabaseClient.from("site_settings").upsert({ key: "menu", value: value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if(r.error) throw r.error;
    try{ localStorage.setItem(CACHE_KEY, JSON.stringify(value)); }catch(e){}
    paint(normalize(value));
    return value;
  };

  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var NO_MENU = ["index.html", "login.html", "signup.html", "reset-password.html", "update-password.html", "terms.html", "refund-policy.html", "charge-success.html", "charge-fail.html"];
  if(NO_MENU.indexOf(page) >= 0) return;
  if(page === "coverage-view.html" && /[?&]s=/.test(location.search)) return;   // 고객용 링크 화면에는 메뉴를 넣지 않는다
  var DRAWER_ONLY = ["coverage.html", "coverage-view.html"].indexOf(page) >= 0;

  var CSS = '' +
    '.wp-sb{position:fixed;left:0;top:0;bottom:0;width:256px;z-index:60;background:#fff;border-right:1px solid #dfe5ec;display:flex;flex-direction:column;padding:18px 14px 12px;overflow-y:auto;font-family:-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Segoe UI",sans-serif;font-size:14px;line-height:1.4;color:#44546a;box-sizing:border-box;transition:transform .22s ease;}' +
    '.wp-sb *{box-sizing:border-box;}' +
    '.wp-sb a{text-decoration:none;color:inherit;}' +
    '.wp-sb-head{display:flex;align-items:center;justify-content:space-between;padding:2px 8px 14px;}' +
    '.wp-sb-brand{font-weight:800;font-size:18px;letter-spacing:-.02em;color:#0a1a30!important;}' +
    '.wp-sb-brand span{color:#2b5190;}' +
    '.wp-sb-fold{border:0;background:none;color:#9aa6b4;font-size:16px;cursor:pointer;padding:4px 6px;border-radius:6px;line-height:1;}' +
    '.wp-sb-fold:hover{background:#eef2f8;color:#0f2545;}' +
    '.wp-sb-it{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;margin:1px 0;transition:background-color .15s,color .15s,transform .15s;}' +
    '.wp-sb-it i{font-style:normal;width:20px;text-align:center;flex:none;}' +
    '.wp-sb-it:hover{background:#f3f6fa;color:#0f2545;}' +
    '.wp-sb-it:active{transform:scale(.97);}' +
    '.wp-sb-it.on,.wp-sb-it.on:hover{background:#0f2545;color:#fff;font-weight:700;box-shadow:0 6px 14px rgba(15,37,69,.22);}' +
    '.wp-sb-grp{display:flex;align-items:center;justify-content:space-between;width:100%;border:0;background:none;font:inherit;font-size:12.5px;font-weight:700;color:#0f2545;padding:16px 12px 6px;cursor:pointer;text-align:left;}' +
    '.wp-sb-grp b{font-weight:500;color:#9aa6b4;transition:transform .15s;}' +
    '.wp-sb-grp.shut b{transform:rotate(-90deg);}' +
    '.wp-sb-grp.shut + .wp-sb-list{display:none;}' +
    '.wp-sb-foot{margin-top:auto;border-top:1px solid #dfe5ec;padding-top:8px;}' +
    '.wp-sb-foot .wp-sb-it{padding:8px 12px;font-size:13.5px;}' +
    '.wp-sb-pts{font-size:12.5px;color:#5b6b7c;padding:6px 12px 8px;}' +
    '.wp-sb-pts b{color:#0f2545;}' +
    '.wp-sb-dim{position:fixed;inset:0;z-index:59;background:rgba(10,18,32,.45);opacity:0;pointer-events:none;transition:opacity .2s;}' +
    '.wp-sb-open{border:0;background:none;color:inherit;font:inherit;font-size:20px;line-height:1;cursor:pointer;padding:4px 8px;margin-right:6px;border-radius:6px;}' +
    '.wp-sb-open.in-side{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;padding:6px 10px;margin:-6px 0 0 -10px;align-self:flex-start;}' +
    '.wp-sb-open.float{position:fixed;left:10px;top:10px;z-index:58;background:#0a1a30;color:#fff;border-radius:10px;padding:8px 11px;box-shadow:0 4px 12px rgba(0,0,0,.2);}' +
    /* 고정 모드(넓은 화면): 본문을 메뉴 너비만큼 밀고, 기존 상단 메뉴는 숨긴다 */
    '@media (min-width:1000px){' +
      'body.wp-sb-fixed{padding-left:256px!important;}' +
      'body.wp-sb-fixed .navbar{display:none!important;}' +
      'body.wp-sb-fixed .wp-sb-open{display:none!important;}' +
      'body.wp-sb-fixed .ch-bar,body.wp-sb-fixed .ch-err{left:256px!important;}' +
    '}' +
    /* 서랍 모드(좁은 화면·접었을 때·넓은 표 페이지): 숨겨 두고 ☰ 로 연다 */
    'body.wp-sb-drawer .wp-sb{transform:translateX(-105%);box-shadow:none;}' +
    'body.wp-sb-drawer.wp-sb-show .wp-sb{transform:none;box-shadow:8px 0 30px rgba(0,0,0,.25);}' +
    'body.wp-sb-drawer.wp-sb-show .wp-sb-dim{opacity:1;pointer-events:auto;}' +
    '@media (max-width:999px){' +
      'body.wp-sb-fixed .wp-sb{transform:translateX(-105%);}' +
      'body.wp-sb-fixed.wp-sb-show .wp-sb{transform:none;box-shadow:8px 0 30px rgba(0,0,0,.25);}' +
      'body.wp-sb-fixed.wp-sb-show .wp-sb-dim{opacity:1;pointer-events:auto;}' +
      '.wp-sb{width:min(280px,84vw);}' +
      '.wp-sb-it{padding:12px 12px;font-size:15px;}' +
    '}' +
    '@media (prefers-reduced-motion:reduce){.wp-sb,.wp-sb-dim,.wp-sb-it{transition:none!important;}}' +
    '@media print{.wp-sb,.wp-sb-dim,.wp-sb-open{display:none!important;} body.wp-sb-fixed{padding-left:0!important;}}';

  var sb = null, me = null;
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shutMap(){ try{ return JSON.parse(localStorage.getItem("wp_menu_shut") || "{}") || {}; }catch(e){ return {}; } }
  function link(href, icon, label){ return '<a class="wp-sb-it' + (page === href ? " on" : "") + '" href="' + href + '"><i>' + icon + '</i>' + esc(label) + '</a>'; }

  function render(cfg){
    if(!sb) return;
    var shut = shutMap(), h = '<div class="wp-sb-head"><a class="wp-sb-brand" href="dashboard.html">With <span>Partner</span></a><button type="button" class="wp-sb-fold" title="메뉴 접기" aria-label="메뉴 접기">«</button></div>';
    h += link("dashboard.html", "🏠", "대시보드");
    cfg.groups.forEach(function(g){
      if(!g.items.length) return;
      var hasCur = g.items.some(function(k){ return ITEMS[k].href === page; });
      h += '<button type="button" class="wp-sb-grp' + (shut[g.id] && !hasCur ? " shut" : "") + '" data-g="' + esc(g.id) + '"><span>' + esc(g.name) + '</span><b>⌄</b></button><div class="wp-sb-list">' +
        g.items.map(function(k){ return link(ITEMS[k].href, ITEMS[k].icon, ITEMS[k].label); }).join("") + '</div>';
    });
    h += '<div class="wp-sb-foot">';
    if(me && me.role !== "admin" && me.role !== "gold") h += '<div class="wp-sb-pts">보유 포인트 <b>' + Number(me.points || 0).toLocaleString() + '</b></div>';
    if(me && me.role === "admin") h += link("admin.html", "⚙️", "관리자") + link("admin-limits.html", "📑", "당타사한도");
    h += link("profile.html", "👤", "프로필") + '<a class="wp-sb-it" href="#" data-act="logout"><i>↩</i>로그아웃</a></div>';
    sb.innerHTML = h;
  }

  function setMode(){
    var drawer = DRAWER_ONLY || isFolded();
    document.body.classList.toggle("wp-sb-drawer", drawer);
    document.body.classList.toggle("wp-sb-fixed", !drawer);
  }
  function show(on){ document.body.classList.toggle("wp-sb-show", !!on); }

  function mount(){
    if(sb) return;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    sb = document.createElement("aside"); sb.className = "wp-sb"; sb.id = "wpSidebar"; sb.setAttribute("aria-label", "메뉴");
    var dim = document.createElement("div"); dim.className = "wp-sb-dim";
    document.body.appendChild(dim); document.body.appendChild(sb);
    // ☰ 버튼: 상단 메뉴가 있으면 그 맨 앞, "보장 한눈에 보기"는 왼쪽 패널 맨 위, 둘 다 없으면 화면 왼쪽 위에 띄운다
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "wp-sb-open"; btn.setAttribute("aria-label", "메뉴 열기"); btn.textContent = "☰";
    var nav = document.querySelector(".navbar"), side = document.querySelector("aside.side");
    if(nav){ nav.insertBefore(btn, nav.firstChild); var brand = nav.querySelector(".brand"); if(brand){ var wrap = document.createElement("span"); wrap.style.cssText = "display:flex;align-items:center;min-width:0;"; nav.insertBefore(wrap, btn); wrap.appendChild(btn); wrap.appendChild(brand); } }
    else if(side){ btn.className += " in-side"; btn.innerHTML = "☰ <span>메뉴</span>"; side.insertBefore(btn, side.firstChild); }
    else { btn.className += " float"; document.body.appendChild(btn); }
    btn.addEventListener("click", function(e){ e.preventDefault(); e.stopPropagation(); show(true); });
    dim.addEventListener("click", function(){ show(false); });
    document.addEventListener("keydown", function(e){ if(e.key === "Escape") show(false); });
    sb.addEventListener("click", function(e){
      var t = e.target.closest ? e.target.closest("[data-act],.wp-sb-grp,.wp-sb-fold") : null; if(!t) return;
      if(t.classList.contains("wp-sb-fold")){
        // 넓은 화면: 접기(다음부터 ☰ 로 열기) <-> 다시 고정. 좁은 화면·넓은 표 페이지: 닫기만.
        if(!DRAWER_ONLY && window.innerWidth >= 1000){ try{ if(isFolded()) localStorage.removeItem("wp_menu_folded"); else localStorage.setItem("wp_menu_folded", "1"); }catch(err){} setMode(); }
        show(false); syncFoldBtn(); return;
      }
      if(t.classList.contains("wp-sb-grp")){
        t.classList.toggle("shut"); var m = shutMap(); if(t.classList.contains("shut")) m[t.dataset.g] = 1; else delete m[t.dataset.g];
        try{ localStorage.setItem("wp_menu_shut", JSON.stringify(m)); }catch(err){} return;
      }
      if(t.dataset.act === "logout"){ e.preventDefault(); if(typeof logout === "function") logout(); }
    });
    setMode();
  }
  function isFolded(){ try{ return localStorage.getItem("wp_menu_folded") === "1"; }catch(e){ return false; } }
  function syncFoldBtn(){
    if(!sb) return; var b = sb.querySelector(".wp-sb-fold"); if(!b) return;
    var t = (DRAWER_ONLY || window.innerWidth < 1000) ? ["✕", "닫기"] : isFolded() ? ["📌", "메뉴 고정"] : ["«", "메뉴 접기"];
    b.textContent = t[0]; b.title = t[1]; b.setAttribute("aria-label", t[1]);
  }
  var lastCfg = null;
  function paint(cfg){ lastCfg = cfg; render(cfg); syncFoldBtn(); try{ window.dispatchEvent(new CustomEvent("wp-menu-change", { detail: cfg })); }catch(e){} }

  async function start(){
    try{
      if(typeof supabaseClient === "undefined" || !supabaseClient.auth) return;
      var s = await supabaseClient.auth.getSession();
      if(!s || !s.data || !s.data.session) return;            // 로그인하지 않았으면 메뉴 없음(각 페이지가 알아서 로그인으로 보낸다)
      mount();
      paint(normalize(cached()));                              // 저장해 둔 설정으로 바로 그리고
      window.addEventListener("resize", syncFoldBtn);
      fetchCfg().then(paint);   // 서버 값으로 한 번 더 맞춘다
      if(typeof getMyProfile === "function") getMyProfile().then(function(p){ me = p; if(lastCfg){ render(lastCfg); syncFoldBtn(); } }).catch(function(){});
    }catch(e){}
  }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
