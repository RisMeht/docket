/**
 * "Connect Docket": a bookmark the student drags to their bookmarks bar
 * once and clicks on their Canvas. Running on Canvas, it shows the same
 * Allow card as the extension, then does what a student would do by hand on
 * Account > Settings: create a personal access token called "Docket"
 * (Canvas's own settings page calls the same endpoint, with the same
 * session cookie and CSRF token).
 *
 * The key goes back to Docket without ever touching a URL:
 *   - to the Docket tab that opened Canvas, by postMessage aimed at Docket's
 *     exact origin; that tab answers with an ack, or
 *   - with no ack (Canvas opened by hand, or the opener was cut off), in a
 *     form POST to Docket's /api/canvas/bookmark over HTTPS.
 *
 * Schools can cap how long a token lasts (Nueva allows 30 days), so it tries
 * a long expiry first and shorter ones after, like the extension.
 */
export const BOOKMARK_MESSAGE = "docket-canvas-token";

export interface CanvasTokenMessage {
  source: typeof BOOKMARK_MESSAGE;
  token?: string;
  host?: string;
  expires?: string;
  error?: string;
  /** "ran": the bookmark just started on Canvas (before it asks anything). */
  stage?: string;
}

const CSS = [
  ":host{all:initial}",
  ".c{box-sizing:border-box;width:min(360px,calc(100vw - 32px));padding:20px;border-radius:22px;font:400 14px/1.45 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#0c1320;background:rgba(255,255,255,.92);-webkit-backdrop-filter:blur(24px) saturate(1.8);backdrop-filter:blur(24px) saturate(1.8);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 .5px rgba(12,19,32,.12),0 24px 60px -20px rgba(16,40,80,.45);animation:in .42s cubic-bezier(.22,1,.36,1) both}",
  "@keyframes in{from{opacity:0;transform:translateY(-8px) scale(.97)}to{opacity:1;transform:none}}",
  "@media (prefers-reduced-motion:reduce){.c{animation:none}}",
  ".h{display:flex;align-items:center;gap:10px;font-weight:650;font-size:15px}",
  "h2{margin:14px 0 6px;font-size:18px;font-weight:650;letter-spacing:-.02em;line-height:1.25}",
  "p{margin:0;color:#485264}ul{margin:10px 0 0;padding:0 0 0 18px;color:#485264}li{margin:2px 0}",
  ".b{display:flex;gap:8px;margin-top:16px}",
  "button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 18px;border-radius:999px;font-weight:600;font-size:14px}",
  "button:active{transform:scale(.97)}button:focus-visible{outline:2px solid #1b76d0;outline-offset:2px}",
  ".p{background:#1b76d0;color:#fff;flex:1}.p:hover{background:#1662ac}.q{background:rgba(12,19,32,.06)}",
  ".f{margin-top:12px;font-size:12.5px;color:#667085}.ok{color:#15803d}.er{color:#c53030}",
].join("");
const LOGO = "<svg width='26' height='26' viewBox='0 0 32 32' aria-hidden='true'><rect width='32' height='32' rx='9' fill='#1b76d0'/><path d='M9.5 16.6L13.8 20.8L22.5 11.4' stroke='#fff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round' fill='none'/></svg>";
const ASK = "<h2 id=t>Connect Docket to your Canvas?</h2><p>Docket will make a Canvas access key named &ldquo;Docket&rdquo; for your account, so it can bring in:</p><ul><li>Every assignment and due date</li><li>What&rsquo;s missing and what&rsquo;s done</li><li>Your grades</li></ul><div class=b><button class=p id=a>Allow</button><button class=q id=n>Not now</button></div><p class=f>Docket never sees your Canvas password. You can delete the key any time in Canvas under Account, Settings.</p>";

function script(docketOrigin: string) {
  // Written to survive being squeezed onto one line: semicolons everywhere,
  // no comments, no template literals, no double quotes inside strings.
  return `(async()=>{
var D=${JSON.stringify(docketOrigin)};var S=${JSON.stringify(BOOKMARK_MESSAGE)};var A=S+"-ack";
if(window.__docketConnect){return;}window.__docketConnect=1;
try{if(window.opener){window.opener.postMessage({source:S,stage:"ran",host:location.host},D);}}catch(x){}
var wrap=document.createElement("div");wrap.style.cssText="position:fixed;z-index:2147483647;top:16px;right:16px";
var root=wrap.attachShadow?wrap.attachShadow({mode:"open"}):wrap;
root.innerHTML="<style>${CSS}</style><div class=c role=dialog aria-labelledby=t><div class=h>${LOGO}Docket</div><div id=b></div></div>";
document.documentElement.appendChild(wrap);
var body=root.querySelector("#b");
var bye=function(){wrap.remove();window.__docketConnect=0;};
var show=function(cls,title,text,button){body.textContent="";var h=document.createElement("h2");h.id="t";h.className=cls;h.textContent=title;body.appendChild(h);if(text){var p=document.createElement("p");p.textContent=text;body.appendChild(p);}
return new Promise(function(res){if(!button){res();return;}var row=document.createElement("div");row.className="b";var x=document.createElement("button");x.className="p";x.textContent=button;x.onclick=function(){res();};row.appendChild(x);body.appendChild(row);x.focus();});};
var send=function(p){p.source=S;return new Promise(function(res){var got=false;var on=function(e){if(e.origin===D&&e.data&&e.data.source===A){got=true;window.removeEventListener("message",on);res(true);}};window.addEventListener("message",on);var o=window.opener;if(o){try{o.postMessage(p,D);}catch(x){o=null;}}setTimeout(function(){if(!got){window.removeEventListener("message",on);res(false);}},o?1500:0);});};
var post=function(p){var f=document.createElement("form");f.method="POST";f.action=D+"/api/canvas/bookmark";f.style.display="none";["token","host","expires"].forEach(function(k){var i=document.createElement("input");i.type="hidden";i.name=k;i.value=p[k]||"";f.appendChild(i);});document.body.appendChild(f);f.submit();};
try{
show("","Checking your Canvas\\u2026","",null);
var me=await fetch("/api/v1/users/self",{credentials:"same-origin",headers:{Accept:"application/json"}}).catch(function(){return null;});
if(!me||!me.ok){send({error:"signin",host:location.host});await show("","Log in to Canvas first","Then click Connect Docket in your bookmarks bar again.","OK");bye();return;}
body.innerHTML="${ASK}";
var yes=await new Promise(function(res){root.querySelector("#a").onclick=function(){res(true);};root.querySelector("#n").onclick=function(){res(false);};root.querySelector("#a").focus();});
if(!yes){send({error:"declined",host:location.host});bye();return;}
show("","Connecting\\u2026","Making your Docket key on Canvas.",null);
var m=document.cookie.match(/(?:^|; )_csrf_token=([^;]+)/);var csrf=m?decodeURIComponent(m[1]):"";
var days=[120,29,6];var last="";
for(var i=0;i<days.length;i++){
var at=new Date(Date.now()+days[i]*864e5);at.setHours(23,0,0,0);
var r=await fetch("/api/v1/users/self/tokens",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json","X-CSRF-Token":csrf},body:JSON.stringify({token:{purpose:"Docket",expires_at:at.toISOString()}})}).catch(function(){return null;});
if(r&&r.ok){var j=await r.json().catch(function(){return {};});
var tok=j&&[j.token,j.visible_token].filter(function(v){return typeof v==="string"&&/^\\d+~[A-Za-z0-9]{40,}$/.test(v);})[0];
if(tok){var y=at.getFullYear(),mo=String(at.getMonth()+1).padStart(2,"0"),d=String(at.getDate()).padStart(2,"0");
var p={token:tok,host:location.host,expires:y+"-"+mo+"-"+d};
if(await send(p)){show("ok","Connected","Going back to Docket\\u2026",null);setTimeout(function(){window.close();bye();},900);return;}
show("ok","Connected","Taking you to Docket\\u2026",null);post(p);return;}
last="no-token";continue;}
last=r?String(r.status):"network";if(r&&(r.status===401||r.status===403))break;}
send({error:"blocked-"+last,host:location.host});
await show("er","Your school blocks this too","Go back to Docket: the last way takes about a minute.","OK");bye();
}catch(e){await show("er","Something went wrong","Click Connect Docket again.","OK");bye();}
})();`;
}

/** The whole connect script on one line, served at /connect-docket.js. */
export function bookmarkletScript(docketOrigin: string) {
  return script(docketOrigin).split("\n").join("");
}

/**
 * The `javascript:` link to drag to the bookmarks bar. It loads the latest
 * script from Docket, so a saved bookmark picks up fixes without being
 * dragged again, and runs its own built-in copy where a school's Canvas
 * doesn't allow outside scripts.
 */
export function bookmarkletHref(docketOrigin: string) {
  const inline = bookmarkletScript(docketOrigin);
  const loader = `(function(){var s=document.createElement("script");s.src=${JSON.stringify(docketOrigin + "/connect-docket.js")}+"?v="+Date.now();s.onerror=function(){${inline}};document.body.appendChild(s);})();`;
  return `javascript:${encodeURIComponent(loader)}`;
}

export function isCanvasTokenMessage(data: unknown): data is CanvasTokenMessage {
  return !!data && typeof data === "object" && (data as { source?: unknown }).source === BOOKMARK_MESSAGE;
}
