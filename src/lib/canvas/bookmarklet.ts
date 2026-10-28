/**
 * "Connect Docket": a bookmark the student drags to their bookmarks bar
 * once and clicks on their Canvas. Running on Canvas, it can do what a
 * student would do by hand on Account > Settings: create a personal access
 * token called "Docket" (Canvas's own settings page calls the same
 * endpoint, with the same session cookie and CSRF token). Then it hands the
 * token back to the Docket tab that opened Canvas, or opens Docket with it
 * in the URL fragment (never sent to a server) when there is no opener.
 *
 * Schools can cap how long a token lasts (Nueva allows 30 days), so it tries
 * a long expiry first and shorter ones after.
 */
export const BOOKMARK_MESSAGE = "docket-canvas-token";

export interface CanvasTokenMessage {
  source: typeof BOOKMARK_MESSAGE;
  token?: string;
  host?: string;
  expires?: string;
  error?: string;
}

function script(docketOrigin: string) {
  // Written to survive being squeezed onto one line: semicolons everywhere,
  // no comments, no template literals.
  return `(async()=>{
var D=${JSON.stringify(docketOrigin)};
var box=document.createElement("div");
box.style.cssText="position:fixed;z-index:2147483647;left:50%;top:24px;transform:translateX(-50%);background:#101114;color:#fff;font:600 15px/1.3 system-ui,sans-serif;padding:14px 20px;border-radius:999px;box-shadow:0 12px 40px rgba(0,0,0,.3)";
var say=function(t){box.textContent=t;};
say("Connecting Docket\\u2026");document.body.appendChild(box);
var send=function(p){p.source=${JSON.stringify(BOOKMARK_MESSAGE)};
if(window.opener){try{window.opener.postMessage(p,D);if(p.token){say("Connected. Going back to Docket\\u2026");setTimeout(function(){window.close();},900);}return;}catch(e){}}
var q=new URLSearchParams();for(var k in p){if(k!=="source")q.set(k,p[k]);}
location.href=D+"/canvas-connect#"+q.toString();};
var me=await fetch("/api/v1/users/self",{credentials:"same-origin",headers:{Accept:"application/json"}}).catch(function(){return null;});
if(!me||!me.ok){say("Open your Canvas and sign in, then click Connect Docket again.");setTimeout(function(){box.remove();},5000);return;}
var m=document.cookie.match(/(?:^|; )_csrf_token=([^;]+)/);var csrf=m?decodeURIComponent(m[1]):"";
var days=[120,29,6];var last="";
for(var i=0;i<days.length;i++){
var at=new Date(Date.now()+days[i]*864e5);at.setHours(23,0,0,0);
var r=await fetch("/api/v1/users/self/tokens",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json","X-CSRF-Token":csrf},body:JSON.stringify({token:{purpose:"Docket",expires_at:at.toISOString()}})}).catch(function(){return null;});
if(r&&r.ok){var j=await r.json().catch(function(){return {};});
var tok=j&&[j.token,j.visible_token].filter(function(v){return typeof v==="string"&&/^\\d+~[A-Za-z0-9]{40,}$/.test(v);})[0];
if(tok){j.token=tok;var y=at.getFullYear(),mo=String(at.getMonth()+1).padStart(2,"0"),d=String(at.getDate()).padStart(2,"0");
send({token:j.token,host:location.host,expires:y+"-"+mo+"-"+d});return;}}
last=r?String(r.status):"network";if(r&&(r.status===401||r.status===403))break;}
say("Your school doesn't let Docket make a token here. Go back to Docket for the other way.");
send({error:"blocked-"+last,host:location.host});setTimeout(function(){box.remove();},6000);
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
