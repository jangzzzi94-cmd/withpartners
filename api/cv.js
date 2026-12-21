// 고객용 "보장 한눈에 보기" 링크의 미리보기(카카오톡 등)에 "ㅁㅁㅁ님 보장 한눈에 보기" 제목을 넣어 주고,
// 곧바로 실제 화면(coverage-view.html?s=...)으로 넘긴다. 이름 말고는 아무것도 내려주지 않는다.
const SB_URL = "https://qfojyatehzgmwasccpub.supabase.co";
const SB_KEY = "sb_publishable_-tJjxiwEzKFENFKrqcM0nA_Nzlopgqf";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
module.exports = async (req, res) => {
  const s = String((req.query && req.query.s) || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 80);
  let name = "";
  try{
    const r = await fetch(SB_URL + "/rest/v1/rpc/get_coverage_share_name", {
      method: "POST",
      headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_id: s })
    });
    if(r.ok){ const j = await r.json(); if(typeof j === "string") name = j.slice(0, 30); }
  }catch(e){}
  const title = esc((name ? name + "님 " : "") + "보장 한눈에 보기");
  const dest = "/coverage-view.html?s=" + s;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<meta property="og:title" content="${title}"><meta property="og:description" content="가입하신 보험의 보장 내용을 한눈에 확인하세요."><meta property="og:type" content="website"><meta property="og:site_name" content="With Partner"><meta property="og:image" content="https://www.withpt.co.kr/assets/og-afg.png"><meta property="og:image:width" content="800"><meta property="og:image:height" content="400">
<meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=${dest}"><script>location.replace(${JSON.stringify(dest)});</script></head><body></body></html>`);
};
