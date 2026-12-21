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
      'body.wp-sb-fixed .ch-bar,body.wp-sb-fixed .ch-err{left:256px!important;}' +
      /* 접어 둔 상태: 화면 왼쪽 끝에 마우스를 대면 미끄러져 나오고, 벗어나면 다시 들어간다 */
      '.wp-sb-edge{position:fixed;left:0;top:0;bottom:0;width:10px;z-index:58;display:none;}' +
      'body.wp-sb-drawer .wp-sb-edge{display:block;}' +
      'body.wp-sb-drawer.wp-sb-peek .wp-sb{transform:none;box-shadow:8px 0 30px rgba(0,0,0,.18);}' +
    '}' +
    /* 위쪽 흰색 줄: 왼쪽 = ☰ 와 지금 위치, 오른쪽 = 보유 포인트와 내 이름(누르면 프로필·이용 규칙·로그아웃) */
    'body.wp-tb-on .navbar{display:none!important;}' +
    '.wp-tb{position:sticky;top:0;z-index:55;display:flex;align-items:center;gap:12px;height:56px;padding:0 20px 0 12px;background:#fff;border-bottom:1px solid #dfe5ec;font-family:-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Segoe UI",sans-serif;font-size:14px;line-height:1.4;color:#1c2b3a;box-sizing:border-box;}' +
    '.wp-tb *{box-sizing:border-box;}' +
    '.wp-tb .wp-sb-open{width:38px;height:38px;margin:0;padding:0;border-radius:10px;background:#f3f6fa;color:#0f2545;font-size:18px;flex:none;}' +
    '.wp-tb .wp-sb-open:hover{background:#e8eef8;}' +
    '.wp-tb-crumb{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#8794a3;}' +
    '.wp-tb-crumb b{color:#0a1a30;font-weight:800;}' +
    '.wp-tb-crumb i{font-style:normal;margin:0 8px;color:#c6d0dc;}' +
    '.wp-tb-pts{flex:none;background:#eef2f8;color:#2b5190;border-radius:999px;padding:6px 14px;font-size:12.5px;text-decoration:none;white-space:nowrap;}' +
    '.wp-tb-pts b{font-size:14px;margin-left:4px;color:#1f3f74;}' +
    '.wp-tb-me{position:relative;flex:none;}' +
    '.wp-tb-user{display:flex;align-items:center;gap:8px;border:1px solid #dfe5ec;background:#fff;border-radius:999px;padding:4px 12px 4px 4px;font:inherit;font-weight:700;color:#0a1a30;cursor:pointer;max-width:190px;}' +
    '.wp-tb-user:hover{border-color:#b9c6d6;}' +
    '.wp-tb-user span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.wp-tb-user em{font-style:normal;font-size:10px;color:#8794a3;}' +
    '.wp-av{flex:none;width:30px;height:30px;border-radius:50%;background:linear-gradient(160deg,#9db4e6,#5f82cf);display:grid;place-items:center;overflow:hidden;}' +
    '.wp-av svg,.wp-av img{width:100%;height:100%;display:block;object-fit:cover;}' +
    '.wp-av.big{width:44px;height:44px;}' +
    '.wp-tb-pop{position:absolute;right:0;top:calc(100% + 8px);width:240px;background:#fff;border:1px solid #dfe5ec;border-radius:16px;box-shadow:0 14px 34px rgba(15,37,69,.16);padding:10px;display:none;z-index:70;}' +
    '.wp-tb-me.open .wp-tb-pop{display:block;}' +
    '.wp-tb-who{display:flex;align-items:center;gap:10px;padding:8px 8px 12px;border-bottom:1px solid #dfe5ec;margin-bottom:6px;min-width:0;}' +
    '.wp-tb-who div{min-width:0;} .wp-tb-who b{display:block;color:#0a1a30;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} .wp-tb-who small{color:#8794a3;font-size:12px;}' +
    '.wp-tb-pop a{display:flex;align-items:center;gap:8px;padding:10px 10px;border-radius:10px;color:#1c2b3a;text-decoration:none;}' +
    '.wp-tb-pop a:hover{background:#f3f6fa;}' +
    '.wp-tb-pop a.out{color:#c0392b;}' +
    '@media (max-width:999px){.wp-tb{padding:0 10px 0 8px;gap:8px;height:52px;} .wp-tb-user span,.wp-tb-user em{display:none;} .wp-tb-user{padding:3px;} .wp-tb-pts{padding:5px 10px;} .wp-tb-pts .l{display:none;}}' +
    '@media print{.wp-tb{display:none!important;}}' +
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
    'html.wp-sb-lock,html.wp-sb-lock body{overflow:hidden!important;overscroll-behavior:none;}' +
    '.wp-sb{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}' +
    /* 휴대폰 주소창이 접히면서 화면이 길어져도 아래가 비지 않게 넉넉히 내려 둔다 */
    '@media (max-width:999px){.wp-sb{bottom:-160px;padding-bottom:172px;} .wp-sb-dim{bottom:-160px;}}' +
    '@media (prefers-reduced-motion:reduce){.wp-sb,.wp-sb-dim,.wp-sb-it{transition:none!important;}}' +
    '@media print{.wp-sb,.wp-sb-dim,.wp-sb-open{display:none!important;} body.wp-sb-fixed{padding-left:0!important;}}';

  var sb = null, me = null, tb = null;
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
    // 위쪽 흰색 줄이 있는 페이지는 포인트·프로필·로그아웃이 그쪽(이름을 누르면)에 있으므로 여기서는 관리자 메뉴만 둔다
    var foot = "";
    if(!tb && me && me.role !== "admin" && me.role !== "gold") foot += '<div class="wp-sb-pts">보유 포인트 <b>' + Number(me.points || 0).toLocaleString() + '</b></div>';
    if(me && me.role === "admin") foot += link("admin.html", "⚙️", "관리자") + link("admin-limits.html", "📑", "당타사한도");
    if(!tb) foot += link("profile.html", "👤", "프로필") + '<a class="wp-sb-it" href="#" data-act="logout"><i>↩</i>로그아웃</a>';
    if(foot) h += '<div class="wp-sb-foot">' + foot + '</div>';
    sb.innerHTML = h;
    renderTop(cfg);
  }
  // 프로필 사진: profiles.avatar_url 에 작은 이미지(200x200)로 저장한다. 없으면 기본 그림.
  var AV_SVG = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7" fill="#fff"/><path d="M6 40c0-9 6.5-14 14-14s14 5 14 14z" fill="#fff"/></svg>';
  var avatarUrl = "", uid = "";
  function okAvatar(u){ return typeof u === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(u); }
  function avatarInner(){ return okAvatar(avatarUrl) ? '<img src="' + avatarUrl + '" alt="">' : AV_SVG; }
  function setAvatarLocal(u){
    avatarUrl = okAvatar(u) ? u : "";
    try{ if(uid){ if(avatarUrl) localStorage.setItem("wp_avatar_" + uid, avatarUrl); else localStorage.removeItem("wp_avatar_" + uid); } }catch(e){}
    if(lastCfg) renderTop(lastCfg);
    try{ window.dispatchEvent(new CustomEvent("wp-avatar-change", { detail: avatarUrl })); }catch(e){}
  }
  window.wpGetAvatar = function(){ return avatarUrl; };
  window.wpAvatarDefault = AV_SVG;
  window.wpSetAvatar = async function(dataUrl){
    if(dataUrl !== null && !okAvatar(dataUrl)) throw new Error("이미지 형식이 올바르지 않습니다.");
    var r = await supabaseClient.rpc("set_my_avatar", { p_avatar: dataUrl });
    if(r.error) throw r.error;
    setAvatarLocal(dataUrl || "");
  };
  async function loadAvatar(){
    try{
      try{ var c = localStorage.getItem("wp_avatar_" + uid); if(okAvatar(c)){ avatarUrl = c; if(lastCfg) renderTop(lastCfg); } }catch(e){}
      var r = await supabaseClient.from("profiles").select("avatar_url").eq("id", uid).maybeSingle();
      if(!r.error) setAvatarLocal((r.data && r.data.avatar_url) || "");
    }catch(e){}
  }
  function renderTop(cfg){
    if(!tb) return;
    var crumb = "", lab = { "dashboard.html": "대시보드", "profile.html": "프로필", "admin.html": "관리자", "admin-limits.html": "당타사한도" }[page];
    cfg.groups.forEach(function(g){ g.items.forEach(function(k){ if(ITEMS[k].href === page) crumb = esc(g.name) + '<i>/</i><b>' + esc(ITEMS[k].label) + '</b>'; }); });
    if(!crumb) crumb = '<b>' + esc(lab || document.title.split("|")[0].trim()) + '</b>';
    var name = me ? (me.name || me.nickname || (me.email || "").split("@")[0] || "내 정보") : "";
    var free = me && (me.role === "admin" || me.role === "gold");
    var pts = me ? Number(me.points || 0).toLocaleString() + "P" : "";
    var wasOpen = !!tb.querySelector(".wp-tb-me.open");
    tb.querySelector(".wp-tb-crumb").innerHTML = crumb;
    tb.querySelector(".wp-tb-right").innerHTML = !me ? "" :
      (free ? '<span class="wp-tb-pts">' + (me.role === "admin" ? "관리자" : "무제한 이용") + '</span>' : '<a class="wp-tb-pts" href="charge.html" title="포인트 충전"><span class="l">보유</span><b>' + pts + '</b></a>') +
      '<div class="wp-tb-me' + (wasOpen ? " open" : "") + '"><button type="button" class="wp-tb-user" aria-haspopup="true"><span class="wp-av">' + avatarInner() + '</span><span>' + esc(name) + '</span><em>▼</em></button>' +
      '<div class="wp-tb-pop"><div class="wp-tb-who"><span class="wp-av big">' + avatarInner() + '</span><div><b>' + esc(name) + '</b><small>' + (free ? (me.role === "admin" ? "관리자" : "무제한 이용") : "보유 포인트 " + pts) + '</small></div></div>' +
      '<a href="profile.html">👤 프로필 · 사진 바꾸기</a><a href="dashboard.html?rules=1" data-act="rules">📌 이용 규칙</a><a href="#" class="out" data-act="logout">↩ 로그아웃</a></div></div>';
  }

  function setMode(){
    var drawer = DRAWER_ONLY || isFolded();
    document.body.classList.toggle("wp-sb-drawer", drawer);
    document.body.classList.toggle("wp-sb-fixed", !drawer);
  }
  // 서랍을 열면 뒤 화면은 움직이지 않게 고정하고, 닫으면 풀어 준다
  function show(on){ document.body.classList.toggle("wp-sb-show", !!on); document.documentElement.classList.toggle("wp-sb-lock", !!on); }

  function mount(){
    if(sb) return;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    sb = document.createElement("aside"); sb.className = "wp-sb"; sb.id = "wpSidebar"; sb.setAttribute("aria-label", "메뉴");
    var dim = document.createElement("div"); dim.className = "wp-sb-dim";
    document.body.appendChild(dim); document.body.appendChild(sb);
    var edge = document.createElement("div"); edge.className = "wp-sb-edge"; document.body.appendChild(edge);
    var peekTimer = null;
    function peek(on){ clearTimeout(peekTimer); if(on) document.body.classList.add("wp-sb-peek"); else peekTimer = setTimeout(function(){ document.body.classList.remove("wp-sb-peek"); }, 220); }
    edge.addEventListener("mouseenter", function(){ if(window.innerWidth >= 1000) peek(true); });
    edge.addEventListener("mouseleave", function(e){ if(!sb.contains(e.relatedTarget)) peek(false); });
    sb.addEventListener("mouseenter", function(){ if(document.body.classList.contains("wp-sb-peek")) peek(true); });
    sb.addEventListener("mouseleave", function(){ peek(false); });
    // ☰ 버튼: 상단 메뉴가 있으면 그 맨 앞, "보장 한눈에 보기"는 왼쪽 패널 맨 위, 둘 다 없으면 화면 왼쪽 위에 띄운다
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "wp-sb-open"; btn.setAttribute("aria-label", "메뉴 열기"); btn.textContent = "☰";
    var nav = document.querySelector(".navbar"), side = document.querySelector("aside.side");
    if(!DRAWER_ONLY){
      // 위쪽 흰색 줄을 만들고(기존 남색 상단 메뉴는 숨김) ☰ 를 그 안에 넣는다
      tb = document.createElement("div"); tb.className = "wp-tb"; tb.id = "wpTopbar";
      tb.innerHTML = '<div class="wp-tb-crumb"></div><div class="wp-tb-right" style="display:flex;align-items:center;gap:10px;flex:none;"></div>';
      tb.insertBefore(btn, tb.firstChild);
      document.body.insertBefore(tb, document.body.firstChild);
      document.body.classList.add("wp-tb-on");
      tb.addEventListener("click", function(e){
        var u = e.target.closest ? e.target.closest(".wp-tb-user") : null, a = e.target.closest ? e.target.closest("[data-act]") : null, meBox = tb.querySelector(".wp-tb-me");
        if(u && meBox){ e.stopPropagation(); meBox.classList.toggle("open"); return; }
        if(a && a.dataset.act === "logout"){ e.preventDefault(); if(typeof logout === "function") logout(); }
        if(a && a.dataset.act === "rules"){ var rb = document.getElementById("showRulesBtn"); if(rb){ e.preventDefault(); if(meBox) meBox.classList.remove("open"); rb.click(); } }
      });
      document.addEventListener("click", function(e){ var meBox = tb.querySelector(".wp-tb-me"); if(meBox && !meBox.contains(e.target)) meBox.classList.remove("open"); });
      // 다른 페이지에서 "이용 규칙"을 눌러 대시보드로 왔으면 바로 열어 준다
      if(page === "dashboard.html" && /[?&]rules=1/.test(location.search)) setTimeout(function(){ var rb = document.getElementById("showRulesBtn"); if(rb) rb.click(); try{ history.replaceState(null, "", "dashboard.html"); }catch(e){} }, 900);
    }
    else if(nav){ nav.insertBefore(btn, nav.firstChild); var brand = nav.querySelector(".brand"); if(brand){ var wrap = document.createElement("span"); wrap.style.cssText = "display:flex;align-items:center;min-width:0;"; nav.insertBefore(wrap, btn); wrap.appendChild(btn); wrap.appendChild(brand); } }
    else if(side){ btn.className += " in-side"; btn.innerHTML = "☰ <span>메뉴</span>"; side.insertBefore(btn, side.firstChild); }
    else { btn.className += " float"; document.body.appendChild(btn); }
    btn.addEventListener("click", function(e){
      e.preventDefault(); e.stopPropagation();
      // 넓은 화면에서 위쪽 줄의 ☰ : 왼쪽 메뉴를 접었다 폈다 한다. 그 밖에는 서랍처럼 연다.
      if(tb && window.innerWidth >= 1000){ try{ if(isFolded()) localStorage.removeItem("wp_menu_folded"); else localStorage.setItem("wp_menu_folded", "1"); }catch(err){} show(false); setMode(); syncFoldBtn(); return; }
      show(true);
    });
    dim.addEventListener("click", function(){ show(false); });
    dim.addEventListener("touchmove", function(e){ e.preventDefault(); }, { passive: false });
    document.addEventListener("keydown", function(e){ if(e.key === "Escape"){ show(false); var mb = tb && tb.querySelector(".wp-tb-me"); if(mb) mb.classList.remove("open"); } });
    sb.addEventListener("click", function(e){
      var t = e.target.closest ? e.target.closest("[data-act],.wp-sb-grp,.wp-sb-fold") : null; if(!t) return;
      if(t.classList.contains("wp-sb-fold")){
        // 넓은 화면: 접기(다음부터 ☰ 로 열기) <-> 다시 고정. 좁은 화면·넓은 표 페이지: 닫기만.
        if(!DRAWER_ONLY && window.innerWidth >= 1000){ try{ if(isFolded()) localStorage.removeItem("wp_menu_folded"); else localStorage.setItem("wp_menu_folded", "1"); }catch(err){} setMode(); }
        show(false); document.body.classList.remove("wp-sb-peek"); syncFoldBtn(); return;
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
      uid = s.data.session.user.id;
      mount();
      paint(normalize(cached()));                              // 저장해 둔 설정으로 바로 그리고
      window.addEventListener("resize", syncFoldBtn);
      loadAvatar();
      fetchCfg().then(paint);   // 서버 값으로 한 번 더 맞춘다
      if(typeof getMyProfile === "function") getMyProfile().then(function(p){ me = p; if(lastCfg){ render(lastCfg); syncFoldBtn(); } }).catch(function(){});
    }catch(e){}
  }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
