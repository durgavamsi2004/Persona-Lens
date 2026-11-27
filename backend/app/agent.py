import hashlib, ipaddress, os, re, socket, threading
import operator
from concurrent.futures import ThreadPoolExecutor
from typing import Annotated, Any, Callable, TypedDict, cast
from urllib.parse import parse_qsl, urljoin, urlsplit, urlunsplit

from langgraph.graph import END, START, StateGraph
from playwright.sync_api import Error as PlaywrightError, sync_playwright
from .personas import PERSONAS

PERSONA_BY_ID: dict[str, Any] = {}
for _persona in PERSONAS:
    PERSONA_BY_ID[str(_persona["id"])] = _persona

AUDIT_JS = r"""() => {
 const parse=c=>{if(c==='transparent')return {r:255,g:255,b:255,a:0};const n=(c.match(/[\d.]+/g)||[]).map(Number);return {r:n[0]??255,g:n[1]??255,b:n[2]??255,a:n.length>3?n[3]:1}};
 const over=(top,bottom)=>{const a=top.a+bottom.a*(1-top.a);if(!a)return {r:255,g:255,b:255,a:1};return {r:(top.r*top.a+bottom.r*bottom.a*(1-top.a))/a,g:(top.g*top.a+bottom.g*bottom.a*(1-top.a))/a,b:(top.b*top.a+bottom.b*bottom.a*(1-top.a))/a,a}};
 const colorString=c=>`rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
 const lum=c=>{const v=[c.r,c.g,c.b].map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const bg=e=>{const layers=[];while(e){const c=parse(getComputedStyle(e).backgroundColor);if(c.a>0)layers.push(c);e=e.parentElement}let c={r:255,g:255,b:255,a:1};for(let i=layers.length-1;i>=0;i--)c=over(layers[i],c);return colorString(c)};
 const ratio=e=>{const b=parse(bg(e)),f=over(parse(getComputedStyle(e).color),b),a=lum(f),z=lum(b);return (Math.max(a,z)+.05)/(Math.min(a,z)+.05)};
 const selector=e=>{
   if(e===document.body)return 'body';
   if(e.id&&document.querySelectorAll('#'+CSS.escape(e.id)).length===1)return '#'+CSS.escape(e.id);
   const parts=[];
   while(e&&e.nodeType===1&&e!==document.body){let i=1;for(let s=e.previousElementSibling;s;s=s.previousElementSibling)if(s.tagName===e.tagName)i++;parts.unshift(e.tagName.toLowerCase()+':nth-of-type('+i+')');e=e.parentElement}
   return 'body > '+parts.join(' > ')
 };
 const position=e=>{const r=e.getBoundingClientRect(),d=document.documentElement;return {x:r.left+window.scrollX,y:r.top+window.scrollY,width:r.width,height:r.height,pageWidth:window.innerWidth,pageHeight:Math.max(d.scrollHeight,document.body.scrollHeight,window.innerHeight)}};
 const visible=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
 const text=e=>(e.innerText||e.getAttribute('aria-label')||e.getAttribute('alt')||'').trim().replace(/\s+/g,' ');
 const inputs=[...document.querySelectorAll('input,select,textarea')].filter(visible).map(e=>{
   const labels=e.labels?[...e.labels].map(x=>text(x)).filter(Boolean):[];
   const labelledBy=(e.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>document.getElementById(id)).filter(Boolean).map(text);
   const name=e.getAttribute('aria-label')||labelledBy.join(' ')||labels.join(' ')||e.getAttribute('title')||'';
   return {selector:selector(e),id:e.id,tag:e.tagName.toLowerCase(),type:e.type||'',labelled:!!name,accessibleName:name,ph:e.placeholder||'',position:position(e)}
 });
 const clickables=[...document.querySelectorAll('button,a[href],input[type=button],input[type=submit],[onclick],[role=button]')].filter(visible).map(e=>{
   const r=e.getBoundingClientRect(),s=getComputedStyle(e);
   const role=e.getAttribute('role')||'';
   const foreground=colorString(over(parse(s.color),parse(bg(e))));
   return {selector:selector(e),tag:e.tagName.toLowerCase(),role,text:text(e).slice(0,120),semantic:e.tagName==='BUTTON'||e.tagName==='A'&&e.hasAttribute('href')||['button','link'].includes(role),w:r.width,h:r.height,ratio:ratio(e),fs:parseFloat(s.fontSize),weight:s.fontWeight,foreground,background:bg(e),tabIndex:e.tabIndex,position:position(e)}
 });
 const focusableSelector='a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])';
 const allFocusable=[...document.querySelectorAll(focusableSelector)];
 const focusables=allFocusable.filter(e=>visible(e)&&!e.disabled&&e.tabIndex>=0).map(e=>({index:allFocusable.indexOf(e),selector:selector(e),text:text(e).slice(0,100),tag:e.tagName.toLowerCase(),position:position(e)}));
 const textNodes=[...document.querySelectorAll('body,body *')].filter(e=>e.children.length===0&&text(e)&&visible(e)).map(e=>({selector:selector(e),text:text(e).slice(0,100),fontSize:parseFloat(getComputedStyle(e).fontSize),position:position(e)}));
 const smallestText=textNodes.sort((a,b)=>a.fontSize-b.fontSize)[0]||{selector:'body',text:'',fontSize:16,position:position(document.body)};
 const low=textNodes.map(item=>{const e=document.querySelector(item.selector),background=e?parse(bg(e)):{r:255,g:255,b:255,a:1};return {selector:item.selector,text:item.text.slice(0,30),ratio:e?ratio(e):0,fontSize:item.fontSize,foreground:e?colorString(over(parse(getComputedStyle(e).color),background)):'',background:e?colorString(background):'',position:item.position}}).filter(item=>item.ratio<7).sort((a,b)=>a.ratio-b.ratio).slice(0,20);
 const images=[...document.images].filter(visible).map(e=>({selector:selector(e),alt:e.getAttribute('alt'),decorative:e.getAttribute('role')==='presentation'||e.getAttribute('aria-hidden')==='true',position:position(e)}));
 return {inputs,clickables,focusables,minFont:smallestText.fontSize,smallestText,low,text:document.body.innerText,title:document.title,lang:document.documentElement.lang||'',images}
}"""


class AuditInput(TypedDict):
    selector: str
    id: str
    tag: str
    type: str
    labelled: bool
    accessibleName: str
    ph: str
    position: dict[str, float]


class AuditClickable(TypedDict):
    selector: str
    tag: str
    role: str
    text: str
    semantic: bool
    w: float
    h: float
    ratio: float
    fs: float
    weight: str
    foreground: str
    background: str
    tabIndex: int
    position: dict[str, float]


class AuditResult(TypedDict):
    inputs: list[AuditInput]
    clickables: list[AuditClickable]
    focusables: list[dict[str, Any]]
    minFont: float
    smallestText: dict[str, Any]
    low: list[dict[str, Any]]
    text: str
    title: str
    lang: str
    images: list[dict[str, Any]]


STATE_CHANGING_PATHS = {"logout", "signout", "delete", "remove", "unsubscribe"}


def _is_state_changing_path(path: str, query: str = "") -> bool:
    segments = path.split("/")
    for key, value in parse_qsl(query, keep_blank_values=False):
        segments.extend((key, *value.split("/")))
    return any(segment.lower() in STATE_CHANGING_PATHS for segment in segments)


def validate_public_url(value: str) -> str:
    if len(value) > 2048:
        raise ValueError("URL must be 2048 characters or fewer.")
    parsed = urlsplit(value)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("Enter a complete public HTTP or HTTPS website URL.")
    if parsed.username or parsed.password:
        raise ValueError("URLs containing usernames or passwords are not allowed.")
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("The URL has an invalid port.") from exc
    if port not in (None, 80, 443):
        raise ValueError("Only standard HTTP and HTTPS ports are supported.")

    host = parsed.hostname.rstrip(".").lower()
    if host == "localhost" or host.endswith((".localhost", ".local", ".internal")):
        raise ValueError("Only publicly reachable websites can be tested.")
    try:
        addresses = {ipaddress.ip_address(host)}
    except ValueError:
        try:
            addresses = {
                ipaddress.ip_address(result[4][0])
                for result in socket.getaddrinfo(host, port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
            }
        except (OSError, ValueError) as exc:
            raise ValueError("The website host could not be resolved.") from exc
    if not addresses or any(not address.is_global for address in addresses):
        raise ValueError("Only publicly reachable websites can be tested.")
    if _is_state_changing_path(parsed.path, parsed.query):
        raise ValueError("Paths that may change account or server state are not audited.")
    return urlunsplit((parsed.scheme, parsed.netloc, parsed.path or "/", parsed.query, ""))


def _origin_key(value: str) -> tuple[str, str, int]:
    parsed = urlsplit(value)
    return parsed.scheme.lower(), (parsed.hostname or "").rstrip(".").lower(), parsed.port or (443 if parsed.scheme == "https" else 80)


def _crawl_candidate(base_url: str, href: str, origin: tuple[str, str, int]) -> str | None:
    try:
        candidate = validate_public_url(urljoin(base_url, href))
    except ValueError:
        return None
    parts = urlsplit(candidate)
    if _origin_key(candidate) != origin:
        return None
    if _is_state_changing_path(parts.path, parts.query):
        return None
    return urlunsplit((parts.scheme, parts.netloc, parts.path or "/", "", ""))


def discover_site_pages(
    start_url: str,
    max_pages: int = 5,
    max_depth: int = 1,
    on_event: Callable[[str, str], None] | None = None,
) -> tuple[list[str], list[dict[str, str]]]:
    if not 1 <= max_pages <= 10:
        raise ValueError("The page limit must be between 1 and 10.")
    if not 1 <= max_depth <= 2:
        raise ValueError("The crawl depth must be between 1 and 2.")
    start = validate_public_url(start_url)
    origin = _origin_key(start)
    pages: list[str] = []
    errors: list[dict[str, str]] = []
    queue = [(start, 0)]
    seen = {_crawl_candidate(start, start, origin)}
    attempted = 0
    checked_hosts: dict[str, bool] = {}

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            page = browser.new_page(viewport={"width": 1100, "height": 800})

            def guard_request(route):
                request = route.request
                if request.method not in {"GET", "HEAD"}:
                    route.abort()
                    return
                if getattr(request, "resource_type", "") == "document" and _origin_key(request.url) != origin:
                    route.abort()
                    return
                parts = urlsplit(request.url)
                cache_key = f"{parts.scheme}:{(parts.hostname or '').lower()}:{parts.port}"
                try:
                    if cache_key not in checked_hosts:
                        validate_public_url(request.url)
                        checked_hosts[cache_key] = True
                    if checked_hosts[cache_key]:
                        route.continue_()
                    else:
                        route.abort()
                except ValueError:
                    checked_hosts[cache_key] = False
                    route.abort()

            page.route("**/*", guard_request)
            while queue and attempted < max_pages:
                current, depth = queue.pop(0)
                attempted += 1
                if on_event:
                    on_event("working", f"Opening same-origin page {attempted} of at most {max_pages}: {current}")
                try:
                    page.goto(current, wait_until="domcontentloaded", timeout=20000)
                except PlaywrightError as exc:
                    if current == start:
                        raise RuntimeError(f"Could not load the start page for crawling: {exc}") from exc
                    errors.append({"url": current, "error": str(exc)[:240]})
                    if on_event:
                        on_event("working", f"Skipping an unreachable page: {current}")
                    continue
                if _origin_key(page.url) != origin:
                    if current == start:
                        raise ValueError("The start page redirected outside its original site.")
                    errors.append({"url": current, "error": "Redirected outside the original site."})
                    continue
                loaded_url = validate_public_url(page.url)
                final_url = current if loaded_url == current else (_crawl_candidate(current, loaded_url, origin) or current)
                if final_url not in pages:
                    pages.append(final_url)
                if depth >= max_depth or attempted >= max_pages:
                    continue
                hrefs = page.eval_on_selector_all("a[href]", "links => links.map(link => link.href)")
                for href in hrefs:
                    candidate = _crawl_candidate(current, href, origin)
                    if candidate and candidate not in seen and len(seen) < max_pages * 20:
                        seen.add(candidate)
                        queue.append((candidate, depth + 1))
            return pages, errors
        finally:
            browser.close()


JARGON = re.compile(r"provision|credential|authenticate|proceed|initiate|particulars|remit|remuneration|finalise|enquiry", re.I)
IDIOM = re.compile(r"\b(?:piece of cake|hit the ground running|on the fly|touch base|cut corners|raise the bar|kick off|no-brainer)\b", re.I)

FINDING_TASKS = {
    "a11y-labels": ("Frontend engineering", "Small", "Every form field has a visible label or a programmatic accessible name.", "WCAG 2.2 SC 3.3.2 Labels or Instructions"),
    "legibility": ("Design system", "Small", "Text meets the selected persona's minimum readable size.", "Persona readability heuristic"),
    "contrast": ("Design system", "Small", "Text meets the applicable contrast threshold for its size and weight.", "WCAG 2.2 SC 1.4.3 Contrast (Minimum); persona thresholds may exceed AA"),
    "semantics": ("Frontend engineering", "Small", "Interactive controls expose native or equivalent semantic roles.", "WCAG 2.2 SC 4.1.2 Name, Role, Value"),
    "target-size": ("Frontend engineering", "Small", "Targets meet the WCAG 24 CSS px baseline and persona comfort target where practical.", "WCAG 2.2 SC 2.5.8 Target Size (Minimum); 44px is a persona comfort target"),
    "keyboard-order": ("Frontend engineering", "Medium", "All visible interactive controls are reachable in a logical Tab sequence.", "WCAG 2.2 SC 2.1.1 Keyboard"),
    "image-alt": ("Content design + frontend", "Small", "Meaningful images have useful alternatives; decorative images are ignored.", "WCAG 2.2 SC 1.1.1 Non-text Content"),
    "jargon": ("Content design", "Small", "Page copy avoids flagged jargon and idioms for the selected persona.", "Plain-language heuristic; not a WCAG conformance result"),
    "too-many-steps": ("Product design", "Medium", "Remove non-essential form fields and document the completion path.", "Persona effort heuristic; not a WCAG conformance result"),
    "missing-title": ("Frontend engineering", "Small", "The page has a concise, page-specific document title.", "WCAG 2.2 SC 2.4.2 Page Titled"),
    "missing-language": ("Frontend engineering", "Small", "Set the primary language on the document root.", "WCAG 2.2 SC 3.1.1 Language of Page"),
    "unclear-error": ("Frontend engineering + content design", "Small", "Errors identify the problem and explain how to recover.", "WCAG 2.2 SC 3.3.1 Error Identification"),
    "keyboard-trap": ("Frontend engineering", "Small", "The submit action is reachable in the normal Tab sequence.", "WCAG 2.2 SC 2.1.1 Keyboard"),
}

VOICES = {
 "a11y-labels": {"*": "Once I start typing, the hint vanishes and I forget what the box was for.", "low_vision": "My screen reader just says 'edit text'. I have no idea which field I'm in.", "power": "No labels, so autofill can't be trusted. I'm guessing."},
 "legibility": {"*": "The text is tiny. I keep leaning in and still misread things.", "elderly": "I can't read this without my glasses, and even then it's a squint."},
 "contrast": {"*": "The button is so pale I thought it was disabled.", "low_vision": "The washed-out colours blend into the page. I can barely find the action."},
 "semantics": {"*": "It looks like a button, but it doesn't behave like one.", "low_vision": "Tab skips it entirely. I can't reach it without a mouse.", "power": "Tab jumps right past it. I'm reaching for the mouse, which I hate."},
 "target-size": {"*": "I keep missing the button and tapping the wrong thing.", "elderly": "My fingers are too big for this. I hit it three times before it registered."},
 "jargon": {"*": "'Provision credentials'? I just want to make an account.", "non_native": "I don't know these words. I'm scared to press the wrong thing.", "first_time": "This sounds official and a bit scary. Is it safe to continue?"},
 "too-many-steps": {"*": "Why do they need my company and phone? I'll just leave.", "power": "Six fields for a signup? I'm out. Name, email, password. That's it."},
 "unclear-error": {"*": "'ERR_4021'. What does that mean? What did I do wrong?", "first_time": "It's an error code. Did I break something?", "non_native": "I don't understand the message, and there is nobody to ask."},
 "keyboard-trap": {"*": "I filled everything in and can't submit. I give up.", "low_vision": "Focus never lands on the submit control. I'm stuck.", "power": "Tab, Tab, Enter, nothing. Total dead end."},
}

# OpenAI API models take precedence when OPENAI_API_KEY is set; Azure remains supported.
LLM_DEPLOYMENT_VAR = {"narrator": "LLM_NARRATOR_DEPLOYMENT", "analyst": "LLM_ANALYST_DEPLOYMENT"}
LLM_MODEL_VAR = {"narrator": "OPENAI_NARRATOR_MODEL", "analyst": "OPENAI_ANALYST_MODEL"}

def llm_messages(role, messages, max_tokens=200):
    """Generate text from a conversation using the configured LLM role."""
    openai_key = os.getenv("OPENAI_API_KEY")
    try:
        if openai_key:
            model = os.getenv(LLM_MODEL_VAR[role]) or os.getenv("OPENAI_MODEL")
            if not model:
                print(f"LLM {role} is not configured: set OPENAI_MODEL or its role-specific model.")
                return None
            from openai import OpenAI
            client = OpenAI(api_key=openai_key, base_url=os.getenv("OPENAI_BASE_URL") or None)
            response = client.chat.completions.create(
                model=model, max_completion_tokens=max_tokens, messages=messages)
        else:
            key, endpoint = os.getenv("AZURE_OPENAI_API_KEY"), os.getenv("AZURE_OPENAI_ENDPOINT")
            model = os.getenv(LLM_DEPLOYMENT_VAR[role]) or os.getenv("AZURE_OPENAI_DEPLOYMENT")
            if not (key and endpoint and model): return None
            from openai import AzureOpenAI
            response = AzureOpenAI(
                api_key=key,
                azure_endpoint=endpoint,
                api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21"),
            ).chat.completions.create(model=model, max_completion_tokens=max_tokens, messages=messages)
        return (response.choices[0].message.content or "").strip() or None
    except Exception as e:
        print(f"LLM {role} failed:", e); return None

def llm(role, prompt, max_tokens=200):
    """Text from the LLM assigned to `role`, or None if it is unconfigured or the call fails."""
    return llm_messages(role, [{"role": "user", "content": prompt}], max_tokens)

def narrate(p, f):
    t = llm("narrator", f"You are {p['name']} ({p['bio']}). In 1-2 first-person sentences, describe the experience: {f['title']}. Context: {f['why']}")
    if t: return t
    first = p["name"].split(",")[0]
    q = VOICES.get(f["type"], {})
    return q.get(p["id"]) or q.get("*") or f"{first}: {f['why']}"

def analyse(findings):
    """The Analyst agent's one-paragraph triage note."""
    if not findings: return "No friction found. Every persona completed every journey cleanly."
    top = findings[:3]
    t = llm("analyst", "You are a UX triage analyst. In 2 sentences, tell a product manager what to fix first and why. Findings (most severe first): "
            + "; ".join(f"{x['title']} (severity {x['severity']}/4, {len(x['personas'])} personas)" for x in top), 160)
    return t or f"{len(findings)} findings. Fix first: {top[0]['title']}, which affects {len(top[0]['personas'])} of {len(PERSONAS)} personas."

class Crew:
    """Thread-safe status board for the agents. `cb(agent_id, status, action, journey)` receives every update;
    status is one of working / waiting / completed."""
    def __init__(self, cb=None): self.cb, self.lock, self.narrating = cb, threading.Lock(), 0
    def emit(self, aid, status, action, journey=""):
        if self.cb: self.cb(aid, status, action, journey)
    def narrate_start(self, who, title):
        with self.lock:
            self.narrating += 1; self.emit("narrator", "working", f"Writing {who}'s reaction: {title}")
    def narrate_end(self):
        with self.lock:
            self.narrating -= 1
            if not self.narrating: self.emit("narrator", "waiting", "Waiting for the next finding")

def run_persona(p, jr, url, base, shots, run_id, crew=None) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    crew = crew or Crew()
    t, steps, finds = p["traits"], [], []
    st = dict(done=False)
    def F(typ, sev, title, why, fix, evidence_items=None, observed=None, confidence=0.9):
        owner, effort, acceptance, criterion = FINDING_TASKS[typ]
        f = dict(
            type=typ, severity=min(sev, 4), persona=p["id"], journey=jr, title=title, why=why, fix=fix,
            evidence={"observed": observed or title, "expected": acceptance, "items": (evidence_items or [])[:5]},
            confidence=confidence, wcag_criterion=criterion, suggested_owner=owner,
            estimated_effort=effort, acceptance_criteria=acceptance, step=len(steps),
        )
        finds.append(f); steps[-1]["friction"] = True
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_context(
            viewport={"width": max(320, round(1100 / t["zoom"])), "height": 800},
            device_scale_factor=1,
        ).new_page()
        def snap(action, note):
            n = len(steps); fn = f"{jr}_{p['id']}_{n}.png"
            pg.screenshot(path=os.path.join(shots, fn))
            steps.append(dict(n=n, action=action, note=note, shot=f"/shots/{run_id}/{fn}", friction=False))
            crew.emit(p["id"], "working", f"{action}: {note}", jr)
        pg.goto(base + url); snap("Open sign-up page", "Page loaded")
        a = cast(AuditResult, pg.evaluate(AUDIT_JS))
        unl = [i for i in a["inputs"] if not i["labelled"]]
        if unl: F("a11y-labels", 3 + (p["id"] == "low_vision"), f"{len(unl)} form fields have no label", "Fields rely on placeholder text, which disappears while typing and is not announced reliably by screen readers.", "Add a visible <label for> to every input.", [{"selector": item["selector"], "observed": "No accessible name", "expected": "Visible or programmatic label"} for item in unl], f"{len(unl)} visible form fields lack an accessible name.", 0.99)
        if a["minFont"] < t["font_min"]: F("legibility", 2 + (t["font_min"] >= 16), f"Text as small as {a['minFont']:.0f}px", "Body and button text is below what this persona can comfortably read.", "Use at least 16px base text and relative units.", [{"selector": a["smallestText"]["selector"], "observed": f"{a['minFont']:.1f}px text", "expected": f"At least {t['font_min']}px"}], f"The smallest visible text measured {a['minFont']:.1f}px.", 0.95)
        bad = [c for c in a["clickables"] if c["ratio"] < t["contrast"] and c["text"]]
        if bad: F("contrast", 3 + (t["contrast"] >= 7), f"Low contrast on '{bad[0]['text']}' ({bad[0]['ratio']:.1f}:1)", f"Needs {t['contrast']}:1 for this persona; the main action is hard to see.", "Darken the button background to meet the applicable contrast threshold.", [{"selector": c["selector"], "observed": f"{c['ratio']:.2f}:1 contrast", "expected": f"At least {t['contrast']}:1", "foreground": c["foreground"], "background": c["background"]} for c in bad], f"{len(bad)} visible controls fall below {t['contrast']}:1.", 0.92)
        ns = [c for c in a["clickables"] if not c["semantic"]]
        if ns: F("semantics", 4 if t["keyboard"] else 2, f"'{ns[0]['text']}' is a clickable <div>, not a button", "It cannot be focused or activated by keyboard or screen reader.", "Use <button type=submit>.", [{"selector": c["selector"], "observed": f"{c['tag']} click target", "expected": "Native button or link semantics"} for c in ns], f"{len(ns)} visible click targets are not native buttons or links.", 0.93)
        sm = [c for c in a["clickables"] if c["h"] < t["target"] and c["text"]]
        if sm: F("target-size", 3 if t["target"] >= 44 else 1, f"Tap target only {sm[0]['h']:.0f}px high", "Small targets are easy to miss.", "Increase the target's hit area without relying on its visible icon size.", [{"selector": c["selector"], "observed": f"{c['w']:.0f} by {c['h']:.0f} CSS px", "expected": f"At least {t['target']} CSS px high"} for c in sm], f"{len(sm)} controls are shorter than the persona's {t['target']} CSS px target.", 0.95)
        jargon = JARGON.search(a["text"])
        if p["id"] == "non_native":
            jargon = jargon or IDIOM.search(a["text"])
        if t["jargon"] and jargon: F("jargon", 2, "Jargon in page copy", f"Words like '{jargon.group(0)}' are unfamiliar and reduce trust.", "Use plain language: 'Create your account'.", [{"selector": "body", "observed": f"Potentially difficult wording: {jargon.group(0)}", "expected": "Use a familiar alternative"}], f"Page copy contains wording flagged by the {p['id']} plain-language heuristic.", 0.78)
        if len(a["inputs"]) > t["max_fields"]: F("too-many-steps", 3 if p["id"] == "power" else 2, f"{len(a['inputs'])} required fields for sign-up", "Optional-looking fields (confirm email, company, phone) add effort and cause abandonment.", "Ask only for name, email and password.", [{"selector": item["selector"], "observed": "Visible form field"} for item in a["inputs"][:5]], f"{len(a['inputs'])} visible fields exceed the {t['max_fields']}-field heuristic.", 0.9)
        btn = pg.locator("#go")
        btn.click(); snap("Submit empty form", "Checked how errors are explained")
        err = pg.locator("#err").inner_text()
        if re.search(r"ERR|\d{3,}", err) or len(err) < 12: F("unclear-error", 3, f"Error says '{err}'", "The message names no field and gives no way to recover.", "State the problem and fix: 'Password must be at least 8 characters.'", [{"selector": "#err", "observed": err, "expected": "Plain-language explanation and recovery step"}], f"The displayed error is '{err}'.", 0.88)
        val = lambda i: "test@example.com" if "email" in i else "Passw0rd!23" if i == "password" else "4242424242424242" if i == "card" else "5550100" if i == "phone" else "Test User message"
        for i in a["inputs"]:
            pg.fill(f"#{i['id']}", val(i["id"]))
        snap("Fill the form", f"Entered {len(a['inputs'])} fields")
        reach = True
        if t["keyboard"]:
            pg.focus(f"#{a['inputs'][-1]['id']}"); pg.keyboard.press("Tab")
            reach = pg.evaluate("document.activeElement.id") == "go"
            snap("Tab to the submit action", "Reached" if reach else "Focus skipped the submit control")
            if not reach: F("keyboard-trap", 4, "Submit cannot be reached with the keyboard", "Keyboard-only users cannot finish the journey and abandon.", "Use a native <button> in the logical Tab order.", [{"selector": "#go", "observed": "Submit was not focused after Tab", "expected": "Submit receives keyboard focus"}], "The submit action was not reached during the checked Tab sequence.", 0.98)
        if reach:
            pg.click("#go"); pg.wait_for_timeout(500)
            st["done"] = "/done" in pg.url; snap("Submit", "Reached the confirmation page" if st["done"] else "Did not reach the confirmation page")
        b.close()
    return dict(persona=p["id"], journey=jr, name=p["name"], goal=p["goal"], completed=st["done"], steps=steps), finds

def summarize(finds):
    agg = {}
    for f in finds:
        page_url = f.get("page_url")
        k = (f["journey"], f["type"], page_url)
        if k not in agg:
            suffix = ":" + hashlib.sha1(page_url.encode("utf-8")).hexdigest()[:10] if page_url else ""
            agg[k] = dict(f, id=f["journey"] + ":" + f["type"] + suffix, personas=[], voices=[], shots=[], status="pending")
        a = agg[k]; a["severity"] = max(a["severity"], f["severity"])
        if f["persona"] not in a["personas"]: a["personas"].append(f["persona"]); a["voices"].append(f["voice"])
        for item in f.get("evidence", {}).get("items", []):
            evidence_items = a.setdefault("evidence", {}).setdefault("items", [])
            evidence_key = (item.get("selector"), item.get("observed"))
            existing = next(
                (old for old in evidence_items
                 if (old.get("selector"), old.get("observed")) == evidence_key),
                None,
            )
            if existing is None:
                evidence_items.append(item)
            else:
                positions = existing.setdefault("positions", [])
                for position in item.get("positions", []):
                    position_key = tuple(position.get(key) for key in ("persona", "shot", "x", "y"))
                    if not any(
                        tuple(saved.get(key) for key in ("persona", "shot", "x", "y")) == position_key
                        for saved in positions
                    ):
                        positions.append(position)
        if f.get("confidence") is not None:
            a["confidence"] = max(a.get("confidence", 0), f["confidence"])
    out = list(agg.values())
    for a in out: a["score"] = a["severity"] * 10 + len(a["personas"])
    return sorted(out, key=lambda x: -x["score"])

JOURNEY_KEYS = ("signup", "checkout", "contact")


class UXTestState(TypedDict):
    version: str
    run_id: str
    base: str
    root: str
    target_url: str | None
    target_urls: list[str]
    strict_origin: bool
    crew: Crew
    tracker: "ProgressTracker"
    on_progress: Callable[[int, int, str, str], None] | None
    journey_results: Annotated[list[dict[str, Any]], operator.add]
    finding_results: Annotated[list[dict[str, Any]], operator.add]
    narrated_findings: list[dict[str, Any]]
    journeys: list[dict[str, Any]]
    findings: list[dict[str, Any]]
    analyst_note: str


class ProgressTracker:
    def __init__(self, total: int, callback: Callable[[int, int, str, str], None] | None):
        self.total, self.callback, self.done = total, callback, 0
        self.lock = threading.Lock()

    def report(self, persona: str, journey: str) -> None:
        with self.lock:
            if self.callback:
                self.callback(self.done, self.total, persona, journey)

    def complete(self, persona: str, journey: str) -> None:
        with self.lock:
            self.done += 1
            if self.callback:
                self.callback(self.done, self.total, persona, journey)


def build_persona_node(persona: dict[str, Any]):
    def run(state: UXTestState) -> dict[str, list[dict[str, Any]]]:
        first = persona["name"].split(",")[0]
        journeys, findings = [], []
        crew, tracker = state["crew"], state["tracker"]
        if state["target_url"]:
            targets = state["target_urls"] or [state["target_url"]]
            for page_index, target in enumerate(targets):
                journey_label = f"website page {page_index + 1} of {len(targets)}"
                crew.emit(persona["id"], "working", f"Starting {journey_label}: {target}", "website")
                tracker.report(first, journey_label)
                journey, found = run_website_persona(
                    persona, target, state["root"], state["run_id"], crew, page_index,
                    state["target_url"] if state["strict_origin"] else None,
                )
                for finding in found:
                    finding["shot"] = journey["steps"][min(finding["step"], len(journey["steps"]) - 1)]["shot"]
                journeys.append(journey)
                findings.extend(found)
                tracker.complete(first, journey_label)
                crew.emit(persona["id"], "working", f"Completed {journey_label}", "website")
        else:
            for jr in JOURNEY_KEYS:
                crew.emit(persona["id"], "working", f"Starting the {jr} journey", jr)
                tracker.report(first, jr)
                journey, found = run_persona(
                    persona, jr, f"/demo/{state['version']}/{jr}", state["base"],
                    os.path.join(state["root"], "shots", state["run_id"]), state["run_id"], crew,
                )
                for finding in found:
                    finding["shot"] = journey["steps"][min(finding["step"], len(journey["steps"]) - 1)]["shot"]
                journeys.append(journey)
                findings.extend(found)
                tracker.complete(first, jr)
                crew.emit(persona["id"], "working", "Completed" if journey["completed"] else "Abandoned the journey", jr)
        crew.emit(persona["id"], "completed", "Finished all journeys", "")
        return {"journey_results": journeys, "finding_results": findings}
    return run


def narrate_findings(state: UXTestState) -> dict[str, list[dict[str, Any]]]:
    crew = state["crew"]
    findings = state["finding_results"]
    narrated_by_index: dict[int, dict[str, Any]] = {}

    def narrate_one(index: int, finding: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        persona = PERSONA_BY_ID[finding["persona"]]
        who = persona["name"].split(",")[0]
        crew.narrate_start(who, finding["title"])
        try:
            return index, {**finding, "voice": narrate(persona, finding)}
        finally:
            crew.narrate_end()

    with ThreadPoolExecutor(max_workers=len(PERSONAS)) as executor:
        futures = [executor.submit(narrate_one, i, finding) for i, finding in enumerate(findings)]
        for future in futures:
            index, finding = future.result()
            narrated_by_index[index] = finding
    narrated = [narrated_by_index[index] for index in range(len(findings))]
    crew.emit("narrator", "completed", f"Wrote {len(narrated)} first-person reactions")
    return {"narrated_findings": narrated}


def aggregate_results(state: UXTestState) -> dict[str, Any]:
    persona_order = {persona["id"]: index for index, persona in enumerate(PERSONAS)}
    journey_order = {journey: index for index, journey in enumerate(JOURNEY_KEYS)}
    journeys = sorted(
        state["journey_results"],
        key=lambda item: (journey_order.get(item["journey"], len(JOURNEY_KEYS)), persona_order[item["persona"]]),
    )
    raw_findings = sorted(
        state["narrated_findings"],
        key=lambda item: (journey_order.get(item["journey"], len(JOURNEY_KEYS)), persona_order[item["persona"]], item["step"]),
    )
    findings = summarize(raw_findings)
    for finding in findings:
        finding["shot"] = next(
            item["shot"] for item in raw_findings
            if item["type"] == finding["type"] and item["journey"] == finding["journey"]
        )
    return {"journeys": journeys, "findings": findings}


def analyse_results(state: UXTestState) -> dict[str, str]:
    findings = state["findings"]
    crew = state["crew"]
    crew.emit("analyst", "working", "Triaging findings")
    note = analyse(findings)
    crew.emit("analyst", "completed", note)
    return {"analyst_note": note}


def build_ux_test_graph():
    builder = StateGraph(UXTestState)
    for persona in PERSONAS:
        node = f"persona_{persona['id']}"
        builder.add_node(node, build_persona_node(persona))
        builder.add_edge(START, node)
        builder.add_edge(node, "narrator")
    builder.add_node("narrator", narrate_findings)
    builder.add_edge("narrator", "aggregate")
    builder.add_node("aggregate", aggregate_results)
    builder.add_node("analyst", analyse_results)
    builder.add_edge("aggregate", "analyst")
    builder.add_edge("analyst", END)
    return builder.compile()


UX_TEST_GRAPH = build_ux_test_graph()


def audit_keyboard_reachability(page, focusables: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not focusables:
        return []
    expected = {item["index"] for item in focusables}
    reached: set[int] = set()
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    for _ in range(min(len(focusables) + 2, 100)):
        page.keyboard.press("Tab")
        active_index = page.evaluate("""() => {
          const selector='a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])';
          return [...document.querySelectorAll(selector)].findIndex(element=>element===document.activeElement)
        }""")
        if active_index in expected:
            reached.add(active_index)
        if reached == expected:
            break
    return [item for item in focusables if item["index"] not in reached]


def run_website_persona(
    persona: dict[str, Any],
    url: str,
    root: str,
    run_id: str,
    crew: Crew,
    page_index: int = 0,
    allowed_origin: str | None = None,
):
    target = validate_public_url(url)
    shots = os.path.join(root, "shots", run_id)
    os.makedirs(shots, exist_ok=True)
    traits = persona["traits"]
    findings = []
    expected_origin = _origin_key(allowed_origin) if allowed_origin else None
    viewport_width = max(320, round(1100 / traits["zoom"]))
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            page = browser.new_context(
                viewport={"width": viewport_width, "height": 800},
                device_scale_factor=1,
            ).new_page()
            checked_hosts = {}

            def guard_request(route):
                request = route.request
                if request.method not in {"GET", "HEAD"}:
                    route.abort()
                    return
                request_url = request.url
                if expected_origin and getattr(request, "resource_type", "") == "document" and _origin_key(request_url) != expected_origin:
                    route.abort()
                    return
                parts = urlsplit(request_url)
                host = (parts.hostname or "").lower()
                cache_key = f"{parts.scheme}:{host}:{parts.port}"
                try:
                    if cache_key not in checked_hosts:
                        validate_public_url(request_url)
                        checked_hosts[cache_key] = True
                    if checked_hosts[cache_key]:
                        route.continue_()
                    else:
                        route.abort()
                except ValueError:
                    checked_hosts[cache_key] = False
                    route.abort()

            page.route("**/*", guard_request)
            crew.emit(persona["id"], "working", "Opening a browser for a read-only page audit", "website")
            page.goto(target, wait_until="domcontentloaded", timeout=30000)
            if expected_origin and _origin_key(page.url) != expected_origin:
                raise ValueError("The page redirected outside the original site.")
            page.wait_for_timeout(500)
            crew.emit(persona["id"], "working", "Page loaded; collecting form, text, image, and control details", "website")
            audit = cast(AuditResult, page.evaluate(AUDIT_JS))
            crew.emit(
                persona["id"], "working",
                f"Collected {len(audit['inputs'])} fields, {len(audit['clickables'])} controls, and {len(audit['images'])} images",
                "website",
            )
            filename = f"website_{persona['id']}_{page_index}.png"
            page.screenshot(path=os.path.join(shots, filename), full_page=True)
            shot = f"/shots/{run_id}/{filename}"
            position_by_selector = {
                item["selector"]: item["position"]
                for group in (
                    audit["inputs"], audit["clickables"], audit["focusables"],
                    audit["low"], audit["images"], [audit["smallestText"]],
                )
                for item in group
                if item.get("selector") and item.get("position")
            }

            def finding(
                kind: str,
                severity: int,
                title: str,
                why: str,
                fix: str,
                evidence_items: list[dict[str, Any]] | None = None,
                observed: str = "",
                expected: str = "",
                confidence: float = 0.9,
            ):
                owner, effort, acceptance, criterion = FINDING_TASKS[kind]
                mapped_items = []
                for item in (evidence_items or [])[:5]:
                    mapped = dict(item)
                    position = mapped.pop("position", None) or position_by_selector.get(mapped.get("selector"))
                    if position:
                        mapped["positions"] = [dict(position, persona=persona["id"], shot=shot)]
                    mapped_items.append(mapped)
                findings.append(dict(type=kind, severity=min(severity, 4), persona=persona["id"],
                                     journey="website", page_url=target, title=title, why=why, fix=fix,
                                     evidence={"observed": observed, "expected": expected, "items": mapped_items},
                                     confidence=confidence, wcag_criterion=criterion, suggested_owner=owner,
                                     estimated_effort=effort, acceptance_criteria=acceptance, step=0, shot=shot))

            crew.emit(persona["id"], "working", "Checking accessible names on form fields", "website")
            unlabeled = [item for item in audit["inputs"] if not item["labelled"]]
            if unlabeled:
                finding("a11y-labels", 4 if persona["id"] == "low_vision" else 3,
                        f"{len(unlabeled)} form fields have no accessible label",
                        "A placeholder is not a reliable replacement for a persistent field label.",
                        "Add a visible label or an appropriate accessible name to each field.",
                        [{"selector": item["selector"], "observed": "No accessible name",
                          "expected": "Visible label or programmatic name"} for item in unlabeled],
                        f"{len(unlabeled)} visible form fields lack an accessible name.",
                        "Each field has a visible label or programmatic accessible name.", 0.99)
            crew.emit(persona["id"], "working", f"Checked field labels; {len(unlabeled)} need attention", "website")

            crew.emit(persona["id"], "working", "Checking text size and control contrast", "website")
            if audit["minFont"] < traits["font_min"]:
                finding("legibility", 3 if traits["font_min"] >= 16 else 2,
                        f"Text as small as {audit['minFont']:.0f}px",
                        "Small text can be difficult for this persona to read.",
                        "Use a readable base font size and relative units.",
                        [{"selector": audit["smallestText"]["selector"],
                          "observed": f"{audit['minFont']:.1f}px text",
                          "expected": f"At least {traits['font_min']}px for this persona"}],
                        f"The smallest visible text measured {audit['minFont']:.1f}px.",
                        f"Visible text is at least {traits['font_min']}px.", 0.95)
            low_contrast = [
                item for item in audit["low"] if item["ratio"] < traits["contrast"]
            ] + [
                item for item in audit["clickables"]
                if item["ratio"] < traits["contrast"] and item["text"]
            ]
            if low_contrast:
                finding("contrast", 4 if traits["contrast"] >= 7 else 3,
                        f"Low contrast on '{low_contrast[0]['text']}' ({low_contrast[0]['ratio']:.1f}:1)",
                        f"This persona needs {traits['contrast']}:1 contrast for actionable controls.",
                        "Adjust foreground and background colours to meet the appropriate contrast threshold.",
                        [{"selector": item["selector"], "observed": f"{item['ratio']:.2f}:1 contrast",
                          "expected": f"At least {traits['contrast']}:1",
                          "foreground": item.get("foreground", ""), "background": item.get("background", "")}
                         for item in low_contrast],
                        f"{len(low_contrast)} visible text/control items fall below {traits['contrast']}:1.",
                        f"Text and control labels meet the applicable contrast threshold.", 0.92)
            crew.emit(
                persona["id"], "working",
                f"Checked readability; smallest text is {audit['minFont']:.0f}px and {len(low_contrast)} text/control items have low contrast",
                "website",
            )

            crew.emit(persona["id"], "working", "Checking keyboard semantics and target sizes", "website")
            non_semantic = [item for item in audit["clickables"] if not item["semantic"] and item["text"]]
            if non_semantic:
                finding("semantics", 4 if traits["keyboard"] else 2,
                        f"'{non_semantic[0]['text']}' uses a non-semantic click target",
                        "Clickable non-button elements may not work with keyboard or assistive technology.",
                        "Use a native button or link with the correct semantics.",
                        [{"selector": item["selector"], "observed": f"{item['tag']} click target without a native role",
                          "expected": "Native button/link or complete equivalent semantics"} for item in non_semantic],
                        f"{len(non_semantic)} visible click targets are not native buttons or links.",
                        "Interactive controls expose native or equivalent semantic roles.", 0.93)
            small_targets = [item for item in audit["clickables"] if item["h"] < traits["target"] and item["text"]]
            if small_targets:
                finding("target-size", 3 if traits["target"] >= 44 else 1,
                        f"Tap target is only {small_targets[0]['h']:.0f}px high",
                        "Small controls can be difficult to activate accurately.",
                        "Increase the target's hit area without relying on its visible icon size.",
                        [{"selector": item["selector"], "observed": f"{item['w']:.0f} by {item['h']:.0f} CSS px",
                          "expected": f"At least {traits['target']} CSS px high for this persona"}
                         for item in small_targets],
                        f"{len(small_targets)} labeled controls are shorter than {traits['target']} CSS px.",
                        f"Targets meet the persona's {traits['target']} CSS px comfort target.", 0.95)
            unreachable = []
            if traits["keyboard"]:
                crew.emit(persona["id"], "working", "Traversing visible controls with Tab without activating them", "website")
                unreachable = audit_keyboard_reachability(page, audit["focusables"])
                tab_order = {item["selector"] for item in audit["focusables"]}
                unreachable_selectors = {item["selector"] for item in unreachable}
                for item in audit["clickables"]:
                    if item["selector"] not in tab_order and item["selector"] not in unreachable_selectors:
                        unreachable.append(item)
                        unreachable_selectors.add(item["selector"])
                if unreachable:
                    finding("keyboard-order", 4,
                            f"{len(unreachable)} controls are unreachable with Tab",
                            "Keyboard users may be unable to reach every visible control.",
                            "Ensure visible interactive controls participate in a logical native Tab order.",
                            [{"selector": item["selector"], "observed": "Not reached during forward Tab traversal",
                              "expected": "Reachable by pressing Tab"} for item in unreachable],
                            f"{len(unreachable)} visible/focusable controls were not reached in the audited Tab traversal.",
                            "Every visible focusable control is reachable in a logical Tab sequence.", 0.98)
            crew.emit(
                persona["id"], "working",
                f"Checked {len(audit['clickables'])} controls; {len(non_semantic)} have non-native semantics and {len(small_targets)} are small",
                "website",
            )

            crew.emit(persona["id"], "working", "Checking image alternatives and page language", "website")
            missing_alt = sum(not image["decorative"] and not (image["alt"] or "").strip() for image in audit["images"])
            if missing_alt:
                finding("image-alt", 3, f"{missing_alt} images have no text alternative",
                        "Meaningful images without alternative text are unavailable to screen-reader users.",
                        "Add concise alt text, or mark purely decorative images appropriately.",
                        [{"selector": item["selector"], "observed": "Missing or empty alt text",
                          "expected": "Meaningful alt text or explicit decorative semantics"}
                         for item in audit["images"] if not item["decorative"] and not (item["alt"] or "").strip()],
                        f"{missing_alt} non-decorative images have no text alternative.",
                        "Meaningful images have useful alternatives; decorative images are ignored.", 0.99)
            jargon = JARGON.search(audit["text"])
            if persona["id"] == "non_native":
                jargon = jargon or IDIOM.search(audit["text"])
            if traits["jargon"] and jargon:
                finding("jargon", 2, "Potential jargon in page copy",
                        f"The term '{jargon.group(0)}' may be unclear to some visitors.",
                        "Prefer familiar, plain-language wording.",
                        [{"selector": "body", "observed": f"Potentially difficult wording: {jargon.group(0)}",
                          "expected": "Use a familiar alternative"}],
                        f"The page contains wording flagged by the {persona['id']} plain-language heuristic.",
                        "Page copy avoids flagged jargon and idioms for this persona.", 0.78)
            if len(audit["inputs"]) > traits["max_fields"]:
                finding("too-many-steps", 2, f"{len(audit['inputs'])} form fields on one page",
                        "A long form may add effort before the visitor can complete their goal.",
                        "Remove optional fields or split the task into clearly explained steps.",
                        [{"selector": item["selector"], "observed": "Visible form field"}
                         for item in audit["inputs"][:5]],
                        f"{len(audit['inputs'])} visible fields exceed this persona's {traits['max_fields']}-field heuristic.",
                        f"Remove non-essential fields and test the completion path.", 0.9)
            if not audit["title"].strip():
                finding("missing-title", 3, "The page has no descriptive title",
                        "A useful document title helps people identify the page in browser tabs and assistive technology.",
                        "Add a concise, page-specific HTML title.",
                        [{"selector": "head > title", "observed": "Document title is empty",
                          "expected": "A concise, page-specific title"}],
                        "The document title is empty.", "The page has a concise, page-specific title.", 0.99)
            if not audit["lang"].strip():
                finding("missing-language", 3, "The page does not declare its primary language",
                        "Assistive technology may use the wrong pronunciation rules for page content.",
                        "Set the correct language code on the html element.",
                        [{"selector": "html", "observed": "Missing lang attribute",
                          "expected": "A valid language code, such as en"}],
                        "The document root has no language declaration.",
                        "The primary language is set on the document root.", 0.99)

            crew.emit(
                persona["id"], "working",
                f"Read-only checks complete; recorded {len(findings)} findings and saved a screenshot",
                "website",
            )
            return dict(
                persona=persona["id"], journey="website", name=persona["name"], goal=persona["goal"],
                completed=True, target_url=target,
                steps=[dict(n=0, action="Audit website page", note=f"Read-only inspection of {target}",
                            shot=shot, friction=bool(findings))],
            ), findings
        finally:
            browser.close()


def run_all(
    version,
    run_id,
    base,
    root,
    on_progress=None,
    on_event=None,
    target_url=None,
    include_summary=False,
    target_urls=None,
    strict_origin=False,
):
    """Runs the persona browser nodes in parallel, then aggregates and analyses their findings."""
    target_url = validate_public_url(target_url) if target_url else None
    checked_urls = list(dict.fromkeys(
        validate_public_url(url) for url in (target_urls or ([target_url] if target_url else []))
    ))
    if target_url and any(_origin_key(url) != _origin_key(target_url) for url in checked_urls):
        raise ValueError("All audited pages must belong to the start page's origin.")
    shots = os.path.join(root, "shots", run_id); os.makedirs(shots, exist_ok=True)
    crew = Crew(on_event)
    total = len(PERSONAS) * len(checked_urls) if target_url else len(JOURNEY_KEYS) * len(PERSONAS)
    tracker = ProgressTracker(total, on_progress)
    crew.emit("narrator", "waiting", "Waiting for the first finding"); crew.emit("analyst", "waiting", "Waiting for the persona agents")
    result = UX_TEST_GRAPH.invoke({
        "version": version,
        "run_id": run_id,
        "base": base,
        "root": root,
        "target_url": target_url,
        "target_urls": checked_urls,
        "strict_origin": strict_origin,
        "crew": crew,
        "tracker": tracker,
        "on_progress": on_progress,
        "journey_results": [],
        "finding_results": [],
        "narrated_findings": [],
        "journeys": [],
        "findings": [],
        "analyst_note": "",
    })
    output = (result["journeys"], result["findings"])
    return (*output, result["analyst_note"]) if include_summary else output
