"""Demo storefront ("Meridian") that PersonaLens tests.

v1 ships with planted UX/accessibility problems; v2 is the remediated build.
Element ids (#go, #err, field ids) are part of the contract with agent.py.
"""
from fastapi import APIRouter
from fastapi.responses import HTMLResponse

router = APIRouter(prefix="/demo")

J = {
    "signup": dict(
        ok="Create your account", bad="Provision your account credentials", btn="Create account", badbtn="Proceed",
        sub="Start managing your orders in under a minute.",
        f=[("name", "Full name"), ("email", "Email", "email"), ("password", "Password (8+ characters)", "password")],
        x=[("email2", "Confirm email", "email"), ("company", "Company"), ("phone", "Phone")], vf="password", n=8,
        err="Password must be at least 8 characters.", done="Welcome aboard!", done_sub="Your account is ready. We sent a confirmation to your inbox."),
    "checkout": dict(
        ok="Pay for your order", bad="Remit remuneration to finalise transaction", btn="Pay now", badbtn="Initiate",
        sub="Order total: $84.00. Your payment is encrypted.",
        f=[("name", "Name on card"), ("email", "Email for receipt", "email"), ("card", "Card number (16 digits)")],
        x=[("address", "Billing address"), ("phone", "Phone"), ("company", "Company")], vf="card", n=12,
        err="Enter your 16-digit card number.", done="Order confirmed!", done_sub="A receipt is on its way. Delivery in 2-3 business days."),
    "contact": dict(
        ok="Send us a message", bad="Submit your enquiry particulars", btn="Send message", badbtn="Submit",
        sub="We reply to every message within one business day.",
        f=[("name", "Your name"), ("email", "Email", "email"), ("message", "Message")],
        x=[("phone", "Phone"), ("company", "Company"), ("email2", "Confirm email", "email")], vf="message", n=10,
        err="Write a message of at least 10 characters.", done="Thanks, we got your message.", done_sub="A member of our team will be in touch shortly."),
}

CSS_V2 = """*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;font:16px/1.5 Inter,system-ui,-apple-system,'Segoe UI',sans-serif;color:#0f172a}
.top{background:#fff;border-bottom:1px solid #e2e8f0;padding:16px 28px;font-weight:700;font-size:18px;letter-spacing:.01em;color:#1e3a8a}
.card{max-width:460px;margin:44px auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:36px;box-shadow:0 10px 30px -12px rgba(15,23,42,.18)}
h1{font-size:26px;line-height:1.25;margin:0 0 6px;letter-spacing:-.01em}
.sub{color:#334155;margin:0 0 26px}
label{display:block;font-weight:600;margin-bottom:6px}
input,textarea{display:block;width:100%;height:48px;padding:0 14px;border:1.5px solid #64748b;border-radius:10px;font:inherit;margin-bottom:18px;background:#fff;color:#0f172a}
textarea{height:112px;padding:12px 14px;resize:vertical}
input:focus,textarea:focus{outline:3px solid #93c5fd;border-color:#1e3a8a}
#go{display:block;width:100%;height:52px;background:#1e3a8a;color:#fff;border:0;border-radius:10px;font:600 17px/1 Inter,system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer}
#go:hover{background:#172f70}#go:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
#err{color:#b42318;margin-top:14px;font-weight:500}
.note{color:#334155;margin:22px 0 0;text-align:center}"""

CSS_V1 = """body{font-family:system-ui;margin:40px auto;max-width:420px;font-size:12px;color:#aaa}
.strip{font-size:10px;letter-spacing:.2em;color:#ccc;margin-bottom:18px}
input,textarea{display:block;width:100%;padding:4px;margin:6px 0 12px;box-sizing:border-box;border:1px solid #e5e5e5;font-size:12px}
h1{font-size:20px;font-weight:400;color:#bbb}
.btn{background:#9ec5fe;color:#fff;border:0;padding:4px 18px;font-size:11px;display:inline-block;cursor:pointer}
#err{color:#b91c1c;margin-top:10px}"""


def page(v, j):
    c, ok = J[j], v == "v2"

    def field(i, t, ty="text"):
        tag = ("<textarea id=\"{0}\" name=\"{0}\"{1}></textarea>" if i == "message" else "<input id=\"{0}\" name=\"{0}\" type=\"{2}\"{1}>")
        if ok:
            return f'<label for="{i}">{t}</label>' + tag.format(i, " autocomplete=\"on\"", ty)
        return tag.format(i, f' placeholder="{t}"', ty)

    form = "".join(field(*f) for f in c["f"] + ([] if ok else c["x"]))
    if ok:
        btn = f'<button id="go" type="submit">{c["btn"]}</button>'
        body = (f'<div class="top">Meridian</div><main class="card"><h1>{c["ok"]}</h1><p class="sub">{c["sub"]}</p>'
                f'<form id="f" novalidate onsubmit="event.preventDefault();submitForm()">{form}{btn}</form>'
                f'<div id="err" role="alert"></div></main>')
        css, err = CSS_V2, c["err"]
    else:
        btn = f'<div id="go" class="btn" onclick="submitForm()">{c["badbtn"]}</div>'
        body = (f'<div class="strip">MERIDIAN</div><h1>{c["bad"]}</h1>'
                f'<form id="f" onsubmit="event.preventDefault();submitForm()">{form}{btn}</form><div id="err" role="alert"></div>')
        css, err = CSS_V1, "ERR_4021"
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Meridian</title><style>{css}</style></head><body>{body}
<script>function submitForm(){{if(document.getElementById('{c['vf']}').value.length<{c['n']}){{document.getElementById('err').textContent='{err}';return}}location.href='/demo/{v}/{j}/done'}}</script></body></html>"""


DONE_CSS = """body{margin:0;background:#f1f5f9;font:16px/1.5 Inter,system-ui,sans-serif;color:#0f172a}
.card{max-width:460px;margin:80px auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:40px;text-align:center;box-shadow:0 10px 30px -12px rgba(15,23,42,.18)}
.tick{width:56px;height:56px;border-radius:50%;background:#dcfce7;color:#15803d;display:grid;place-items:center;margin:0 auto 18px;font-size:28px}
h1{margin:0 0 8px;font-size:26px}p{margin:0;color:#334155}"""


@router.get("/{v}/{j}", response_class=HTMLResponse)
def s(v: str, j: str):
    return page(v, j) if j in J and v in ("v1", "v2") else HTMLResponse("Not found", 404)


@router.get("/{v}/{j}/done", response_class=HTMLResponse)
def w(v: str, j: str):
    if j not in J:
        return HTMLResponse("Not found", 404)
    c = J[j]
    return (f"<!doctype html><html lang='en'><head><meta charset='utf-8'><title>Meridian</title><style>{DONE_CSS}</style></head>"
            f"<body><main class='card'><div class='tick'>&#10003;</div><h1>{c['done']}</h1><p>{c['done_sub']}</p></main></body></html>")
