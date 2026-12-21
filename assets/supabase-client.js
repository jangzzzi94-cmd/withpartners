// ⚠️ 아래 두 값을 새로 만든 Supabase 프로젝트 값으로 교체하세요.
// Supabase 대시보드 > Project Settings > API 에서 확인 가능합니다.
const SUPABASE_URL = "https://qfojyatehzgmwasccpub.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_-tJjxiwEzKFENFKrqcM0nA_Nzlopgqf";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* ---- 접속 중 표시 (Supabase Realtime Presence) ----
   로그인한 회원이 사이트 페이지를 열어두고 있으면 "wp-online" 채널에 자기 회원 id로 접속 표시를 남긴다.
   관리자 페이지는 이 목록을 받아 회원 목록에 초록불로 보여준다. 탭을 닫거나 로그아웃하면 자동으로 빠진다.
   (DB에 저장하지 않고, 접속 중인 동안만 유지되는 표시다) */
let __wpPresence = null;
async function startOnlinePresence(){
  try{
    if(__wpPresence || typeof supabaseClient.channel !== "function") return;
    const { data: { session } } = await supabaseClient.auth.getSession();
    if(!session) return;
    const ch = supabaseClient.channel("wp-online", { config: { presence: { key: session.user.id } } });
    __wpPresence = ch;
    ch.on("presence", { event: "sync" }, function(){
      const ids = Object.keys(ch.presenceState() || {});
      window.__wpOnlineIds = new Set(ids);
      window.dispatchEvent(new CustomEvent("wp-online-change", { detail: ids }));
    });
    ch.subscribe(async function(status){
      if(status === "SUBSCRIBED"){ try{ await ch.track({ online_at: new Date().toISOString() }); }catch(e){} }
    });
  }catch(e){ console.warn("접속 표시 실패", e); }
}
try{
  startOnlinePresence();
  supabaseClient.auth.onAuthStateChange(function(evt){
    if(evt === "SIGNED_IN") startOnlinePresence();
    if(evt === "SIGNED_OUT" && __wpPresence){ try{ supabaseClient.removeChannel(__wpPresence); }catch(e){} __wpPresence = null; }
  });
}catch(e){}

async function requireLogin(){
  const { data: { session } } = await supabaseClient.auth.getSession();
  if(!session){
    window.location.href = "login.html";
    return null;
  }
  const { data: profile } = await supabaseClient
    .from("profiles")
    .select("status")
    .eq("id", session.user.id)
    .single();
  if(profile && profile.status === "suspended"){
    await supabaseClient.auth.signOut();
    window.location.href = "login.html?suspended=1";
    return null;
  }
  return session;
}

async function logout(){
  await supabaseClient.auth.signOut();
  window.location.href = "login.html";
}

async function getMyProfile(){
  const { data: { session } } = await supabaseClient.auth.getSession();
  if(!session) return null;
  const BASE_COLS = "id, email, role, points, nickname, name, birth, suspended, created_at";
  let { data, error } = await supabaseClient
    .from("profiles")
    .select(BASE_COLS + ", fax")
    .eq("id", session.user.id)
    .single();
  if(error){
    // profiles 테이블에 fax 칸이 아직 없는 경우에도 로그인/프로필이 멈추지 않게 한 번 더 읽는다
    const retry = await supabaseClient
      .from("profiles")
      .select(BASE_COLS)
      .eq("id", session.user.id)
      .single();
    data = retry.data; error = retry.error;
  }
  if(error){
    console.error(error);
    return null;
  }
  // 회원가입할 때 적어둔 팩스번호가 아직 프로필에 옮겨지지 않았다면 한 번만 옮겨 적는다
  try{
    const meta = (session.user && session.user.user_metadata) || {};
    const metaFax = String(meta.fax || "").trim();
    if(data && metaFax && !String(data.fax || "").trim()){
      const up = await supabaseClient.from("profiles").update({ fax: metaFax }).eq("id", session.user.id);
      if(!up.error) data.fax = metaFax;
    }
  }catch(e){ /* fax 칸이 없으면 그냥 넘어간다 */ }
  return data;
}

// 팩스번호 저장 (fax 칸이 아직 없으면 알려준다)
async function updateMyFax(fax){
  const { data: { session } } = await supabaseClient.auth.getSession();
  if(!session) return { ok:false, message:"로그인이 필요합니다." };
  const { error } = await supabaseClient
    .from("profiles")
    .update({ fax: String(fax || "").trim() || null })
    .eq("id", session.user.id);
  if(error) return { ok:false, message: error.message };
  return { ok:true };
}

async function getPointCosts(){
  const defaults = { history: 1000, coverage: 3000, family_coverage: 1000 };
  const { data, error } = await supabaseClient.from("point_costs").select("feature, cost");
  if(error || !data){
    console.error(error);
    return defaults;
  }
  const map = Object.assign({}, defaults);
  data.forEach(function(r){ map[r.feature] = r.cost; });
  return map;
}

// 포인트 차감이 없는 사용(무료 기간·골드 회원 등)도 관리자 로그에 "사용" 기록을 남긴다. 실패해도 화면 작업은 막지 않는다.
async function logUsage(feature){
  try{ await supabaseClient.rpc("log_usage", { p_feature: feature }); }catch(e){ console.warn("사용 기록 실패", e); }
}

async function spendPoints(feature){
  const { data, error } = await supabaseClient.rpc("spend_points", { p_feature: feature });
  if(error){
    console.error(error);
    return false;
  }
  return data === true;
}

async function adminListProfiles(){
  const { data, error } = await supabaseClient.rpc('admin_list_profiles');
  if(error){ console.error(error); return []; }
  return data || [];
}

async function createCoverageJob(){
  const { data, error } = await supabaseClient.rpc('create_coverage_job');
  if(error){ console.error(error); return null; }
  return data || null;
}

async function touchCoverageJob(jobId){
  if(!jobId) return false;
  const { data, error } = await supabaseClient.rpc('touch_coverage_job', { p_job_id: jobId });
  if(error){ console.error(error); return false; }
  return data === true;
}

async function getOwnCoverageJob(jobId){
  if(!jobId) return null;
  const { data, error } = await supabaseClient
    .from('coverage_jobs')
    .select('id')
    .eq('id', jobId)
    .maybeSingle();
  if(error){ console.error(error); return null; }
  return data;
}

async function requireAdmin(){
  const session = await requireLogin();
  if(!session) return null;
  const profile = await getMyProfile();
  if(!profile || profile.role !== 'admin'){
    window.location.href = 'dashboard.html';
    return null;
  }
  return profile;
}

/* ---- 회원 탈퇴 ---- */
async function deleteMyAccount(){
  const { error } = await supabaseClient.rpc('delete_my_account');
  if(error){ console.error(error); return { ok:false, message:error.message }; }
  try{ await supabaseClient.auth.signOut(); }catch(e){}
  return { ok:true };
}

async function adminDeleteAccount(userId){
  const { error } = await supabaseClient.rpc('admin_delete_account', { p_user_id: userId });
  if(error){ console.error(error); return { ok:false, message:error.message }; }
  return { ok:true };
}

/* ---- 이용 규칙(사용방법) ---- */
async function getSiteRules(){
  const { data, error } = await supabaseClient
    .from('site_rules')
    .select('id, title, content, sort_order, updated_at')
    .order('sort_order', { ascending: true });
  if(error){ console.error(error); return []; }
  return data || [];
}

async function adminSaveSiteRule(id, title, content){
  const { error } = await supabaseClient
    .from('site_rules')
    .update({ title, content, updated_at: new Date().toISOString() })
    .eq('id', id);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function adminAddSiteRule(title, content, sortOrder){
  const { data, error } = await supabaseClient
    .from('site_rules')
    .insert({ title, content, sort_order: sortOrder })
    .select('id, title, content, sort_order')
    .single();
  if(error) return { ok:false, message:error.message };
  return { ok:true, row:data };
}

async function adminDeleteSiteRule(id){
  const { error } = await supabaseClient.from('site_rules').delete().eq('id', id);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

/* ---- 포인트 지급/사용 로그 (관리자 전용 조회) ---- */
async function getPointLogs(limit){
  const { data, error } = await supabaseClient
    .from('point_logs')
    .select('id, user_id, delta, reason, note, actor_id, created_at')
    .order('created_at', { ascending:false })
    .limit(limit || 300);
  if(error){ console.error(error); return []; }
  return data || [];
}

/* ---- 포인트 단가 수정 (관리자) ---- */
async function adminUpdatePointCost(feature, cost){
  const { error } = await supabaseClient.from('point_costs').update({ cost }).eq('feature', feature);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

/* ---- 보장분석표 표지 스타일 ---- */
function loadImageFromFile(file){
  return new Promise(function(resolve, reject){
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function(){ URL.revokeObjectURL(url); resolve(img); };
    img.onerror = function(){ URL.revokeObjectURL(url); reject(new Error('이미지 파일을 읽을 수 없습니다.')); };
    img.src = url;
  });
}

async function fileToPngBlob(file, maxSize){
  const img = await loadImageFromFile(file);
  const w0 = img.naturalWidth, h0 = img.naturalHeight;
  if(!w0 || !h0) throw new Error('이미지 크기를 확인할 수 없습니다.');
  const scale = Math.min(1, (maxSize || 1600) / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return new Promise(function(resolve, reject){
    canvas.toBlob(function(blob){
      if(blob) resolve(blob); else reject(new Error('이미지 변환에 실패했습니다.'));
    }, 'image/png');
  });
}

/* ===== 당타사한도 원본 파일 (보험사에서 받은 이미지·엑셀·PDF) ===== */
const LIMIT_FILE_BUCKET = "limit-files";

// 한글 보험사명을 저장소 경로로 쓸 수 없으므로 짧은 영문 키로 바꾼다
function limitFileKey(name){
  let h = 0;
  const s = String(name || "");
  for(let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return "ins" + h.toString(36);
}
function getLimitFileUrl(path){
  const { data } = supabaseClient.storage.from(LIMIT_FILE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
// [{id, insurer, file_path, file_name, mime_type, uploaded_at}, ...] -- 보험사당 여러 개
async function getLimitFiles(){
  const { data, error } = await supabaseClient
    .from("other_company_limit_files")
    .select("id, insurer, file_path, file_name, mime_type, uploaded_at")
    .order("uploaded_at", { ascending: false });
  if(error){ console.error("당타사한도 원본 파일 목록 실패", error); return []; }
  return data || [];
}
async function uploadLimitFile(insurer, file){
  const { data: { session } } = await supabaseClient.auth.getSession();
  if(!session) return { ok:false, message:"로그인이 필요합니다." };
  const name = String(file.name || "file");
  const ext = (name.split(".").pop() || "dat").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "dat";
  const path = "limits/" + limitFileKey(insurer) + "-" + Date.now() + "." + ext;

  const up = await supabaseClient.storage.from(LIMIT_FILE_BUCKET)
    .upload(path, file, { upsert:true, contentType: file.type || "application/octet-stream" });
  if(up.error) return { ok:false, message: up.error.message };

  const row = {
    insurer: insurer, file_path: path, file_name: name,
    mime_type: file.type || "", uploaded_at: new Date().toISOString(),
    uploaded_by: session.user.id
  };
  // 예전 파일도 그대로 둔다 -- 담보마다 "어느 파일에서 온 값인지" 가리키고 있기 때문
  const { data, error } = await supabaseClient.from("other_company_limit_files")
    .insert(row).select("id").single();
  if(error) return { ok:false, message: error.message };
  return { ok:true, path: path, id: data ? data.id : null };
}

function getCoverImageUrl(path){
  const { data } = supabaseClient.storage.from('cover-images').getPublicUrl(path);
  return data.publicUrl + '?v=' + Math.floor(Date.now() / 1000);
}

async function getCoverStyles(){
  const { data, error } = await supabaseClient
    .from('cover_styles')
    .select('id, name, image_path, name_x_ratio, name_y_ratio, is_default, sort_order, created_at')
    .order('sort_order', { ascending:true })
    .order('created_at', { ascending:true });
  if(error){ console.error(error); return []; }
  return data || [];
}

async function uploadCoverStyleImage(styleId, file){
  const blob = await fileToPngBlob(file, 1600);
  const path = 'styles/' + styleId + '.png';
  const { error } = await supabaseClient.storage
    .from('cover-images')
    .upload(path, blob, { upsert:true, contentType:'image/png' });
  if(error) throw new Error(error.message);
  return path;
}

async function createCoverStyle(name, file, nameXRatio, nameYRatio){
  try{
    const styleId = (crypto.randomUUID ? crypto.randomUUID() : (Date.now() + '-' + Math.random().toString(16).slice(2)));
    const path = await uploadCoverStyleImage(styleId, file);
    const { data: existing } = await supabaseClient.from('cover_styles').select('id');
    const isFirst = !existing || existing.length === 0;
    const { error } = await supabaseClient.from('cover_styles').insert({
      id: styleId, name, image_path: path,
      name_x_ratio: nameXRatio, name_y_ratio: nameYRatio, is_default: isFirst,
    });
    if(error) return { ok:false, message:error.message };
    return { ok:true, id: styleId };
  }catch(err){
    return { ok:false, message: err.message };
  }
}

async function updateCoverStyle(styleId, changes){
  const { error } = await supabaseClient.from('cover_styles').update(changes).eq('id', styleId);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function deleteCoverStyle(styleId){
  await supabaseClient.storage.from('cover-images').remove(['styles/' + styleId + '.png']);
  const { error } = await supabaseClient.from('cover_styles').delete().eq('id', styleId);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function setDefaultCoverStyle(styleId){
  const { error } = await supabaseClient.rpc('set_default_cover_style', { p_style_id: styleId });
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function getMyEffectiveCoverStyle(profile){
  if(profile && profile.cover_style_id){
    const { data, error } = await supabaseClient
      .from('cover_styles')
      .select('id, name, image_path, name_x_ratio, name_y_ratio, is_default')
      .eq('id', profile.cover_style_id)
      .maybeSingle();
    if(!error && data) return data;
  }
  const { data, error } = await supabaseClient
    .from('cover_styles')
    .select('id, name, image_path, name_x_ratio, name_y_ratio, is_default')
    .eq('is_default', true)
    .maybeSingle();
  if(error){ console.error(error); return null; }
  return data || null;
}

async function updateMyCoverStyle(styleId){
  const { error } = await supabaseClient.rpc('update_my_cover_style', { p_style_id: styleId });
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

/* ---- 회원 개인 표지 스타일 (owner_id = 본인) ---- */
async function getMyCoverStyles(){
  const { data: { session } } = await supabaseClient.auth.getSession();
  if(!session) return [];
  const { data, error } = await supabaseClient
    .from('cover_styles')
    .select('id, name, image_path, name_x_ratio, name_y_ratio, is_default, owner_id, created_at')
    .eq('owner_id', session.user.id)
    .order('created_at', { ascending:true });
  if(error){ console.error(error); return []; }
  return data || [];
}

async function uploadMyCoverStyleImage(styleId, file){
  const { data: { session } } = await supabaseClient.auth.getSession();
  const blob = await fileToPngBlob(file, 1600);
  const path = 'user-styles/' + session.user.id + '/' + styleId + '.png';
  const { error } = await supabaseClient.storage
    .from('cover-images')
    .upload(path, blob, { upsert:true, contentType:'image/png' });
  if(error) throw new Error(error.message);
  return path;
}

async function createMyCoverStyle(name, file, nameXRatio, nameYRatio){
  try{
    const { data: { session } } = await supabaseClient.auth.getSession();
    const styleId = (crypto.randomUUID ? crypto.randomUUID() : (Date.now() + '-' + Math.random().toString(16).slice(2)));
    const path = await uploadMyCoverStyleImage(styleId, file);
    const { error } = await supabaseClient.from('cover_styles').insert({
      id: styleId, name, image_path: path,
      name_x_ratio: nameXRatio, name_y_ratio: nameYRatio,
      owner_id: session.user.id, is_default: false,
    });
    if(error) return { ok:false, message:error.message };
    return { ok:true, id: styleId };
  }catch(err){
    return { ok:false, message: err.message };
  }
}

async function updateMyCoverStyleRow(styleId, changes){
  const { error } = await supabaseClient.from('cover_styles').update(changes).eq('id', styleId);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function deleteMyCoverStyleRow(styleId){
  const { data: { session } } = await supabaseClient.auth.getSession();
  await supabaseClient.storage.from('cover-images').remove(['user-styles/' + session.user.id + '/' + styleId + '.png']);
  const { error } = await supabaseClient.from('cover_styles').delete().eq('id', styleId);
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function getPublicCoverStyles(){
  const { data, error } = await supabaseClient
    .from('cover_styles')
    .select('id, name, image_path, name_x_ratio, name_y_ratio, is_default, owner_id')
    .is('owner_id', null)
    .order('sort_order', { ascending:true });
  if(error){ console.error(error); return []; }
  return data || [];
}

async function updateMyCoverPosition(x, y){
  const { error } = await supabaseClient.rpc('update_my_cover_position', { p_x: x, p_y: y });
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function updateMyPassword(newPassword){
  const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

async function getFeatureGuide(feature){
  const { data, error } = await supabaseClient
    .from('feature_guides')
    .select('content')
    .eq('feature', feature)
    .maybeSingle();
  if(error){ console.error(error); return ''; }
  return data ? data.content : '';
}

async function adminSaveFeatureGuide(feature, content){
  const { error } = await supabaseClient
    .from('feature_guides')
    .upsert({ feature, content, updated_at: new Date().toISOString() });
  if(error) return { ok:false, message:error.message };
  return { ok:true };
}

// ── 관리자 전용 함수 (admin.html에서만 사용) ──

async function adminListProfiles(){
  const { data, error } = await supabaseClient.rpc("admin_list_profiles");
  if(error){
    console.error(error);
    return [];
  }
  return data || [];
}

// amount는 양수(지급)/음수(차감) 둘 다 가능
async function adminAddPoints(userId, amount, note){
  const { data, error } = await supabaseClient.rpc("admin_add_points", {
    p_user_id: userId, p_amount: amount, p_note: note || null,
  });
  if(error) return { ok:false, message: error.message };
  return { ok:true, points: data };
}

async function adminSetStatus(userId, status){
  const { data, error } = await supabaseClient.rpc("admin_set_status", {
    p_user_id: userId, p_status: status,
  });
  if(error) return { ok:false, message: error.message };
  return { ok:true };
}
// ============================================================
// assets/supabase-client.js 맨 아래에 그대로 붙여넣으세요.
// (기존 내용은 지우지 말고, 파일 끝에 추가하면 됩니다)
//
// 회원 간 마스터 공유 기능용 함수 2개.
// 선행 조건: member_master_share.sql 을 Supabase에서 먼저 실행해야 합니다.
// ============================================================

// 이메일로 "공유 가능한 회원"이 있는지 확인. 있으면 true(O), 없으면 false(X).
// 공유를 꺼둔 회원도 false 로 나옵니다.
async function findSharedMember(email) {
  const { data, error } = await supabaseClient
    .rpc('find_shared_member', { p_email: email });
  if (error) {
    console.error('[findSharedMember]', error);
    return false;
  }
  return data === true;
}

// 해당 이메일 회원의 마스터 플랜 목록을 가져옵니다. (읽기 전용)
async function getMemberMasterPlans(email) {
  const { data, error } = await supabaseClient
    .rpc('get_member_master_plans', { p_email: email });
  if (error) {
    console.error('[getMemberMasterPlans]', error);
    return [];
  }
  return data || [];
}

// 내 프로필의 "마스터 공유" 켜기/끄기
async function setMyMasterSharing(enabled) {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return false;
  const { error } = await supabaseClient
    .from('profiles')
    .update({ share_master: !!enabled })
    .eq('id', user.id);
  if (error) {
    console.error('[setMyMasterSharing]', error);
    return false;
  }
  return true;
}
// ============================================================
// assets/supabase-client.js 맨 아래에 붙여넣으세요.
// (기존 내용은 지우지 말고 파일 끝에 추가. 단, 예전에 넣었던
//  getAdminMasterPlans 함수가 있다면 그건 지워주세요.)
//
// 회원 간 마스터 공유 기능용 함수 4개.
// 선행 조건: member_master_share.sql 을 Supabase에서 먼저 실행해야 합니다.
// ============================================================

// 이메일로 "공유 중인 회원"이 있는지 확인. 있으면 true(O), 없으면 false(X).
// 공유를 꺼둔 회원도 false 로 나옵니다.
async function findSharedMember(email) {
  const { data, error } = await supabaseClient
    .rpc('find_shared_member', { p_email: email });
  if (error) {
    console.error('[findSharedMember]', error);
    return false;
  }
  return data === true;
}

// 해당 이메일 회원의 마스터 플랜 목록을 가져옵니다. (읽기 전용)
async function getMemberMasterPlans(email) {
  const { data, error } = await supabaseClient
    .rpc('get_member_master_plans', { p_email: email });
  if (error) {
    console.error('[getMemberMasterPlans]', error);
    return [];
  }
  return data || [];
}

// 내 "마스터 공유" 설정 읽기
async function getMyMasterSharing() {
  const { data, error } = await supabaseClient.rpc('get_my_master_sharing');
  if (error) {
    console.error('[getMyMasterSharing]', error);
    return false;
  }
  return data === true;
}

// 내 "마스터 공유" 켜기 / 끄기
async function setMyMasterSharing(enabled) {
  const { error } = await supabaseClient
    .rpc('set_my_master_sharing', { p_enabled: !!enabled });
  if (error) {
    console.error('[setMyMasterSharing]', error);
    return false;
  }
  return true;
}

/* ---- 왼쪽 메뉴 ---- 로그인한 모든 페이지에 공통 메뉴(assets/site-menu.js)를 붙인다. 페이지마다 따로 넣지 않아도 된다. */
(function(){ try{ if(window.__wpMenuTag) return; window.__wpMenuTag = true; var s = document.createElement("script"); s.src = "assets/site-menu.js?v=1"; (document.head || document.documentElement).appendChild(s); }catch(e){} })();
