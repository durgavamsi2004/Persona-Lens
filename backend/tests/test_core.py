import json, os, tempfile
import pytest
from threading import Lock
os.environ["DATA_DIR"] = tempfile.mkdtemp()
from fastapi.testclient import TestClient
from backend.app.main import app, RUNS
from backend.app.agent import summarize
c = TestClient(app)

def test_save_serializes_concurrent_run_writes(tmp_path, monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from backend.app import main
    monkeypatch.setattr(main, "ROOT", tmp_path)
    run = {"id": "concurrent-save", "status": "running", "findings": []}

    def save_revision(revision):
        main.save(dict(run, revision=revision))

    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(save_revision, range(100)))

    persisted = json.loads((tmp_path / "run_concurrent-save.json").read_text(encoding="utf-8"))
    assert 0 <= persisted["revision"] < 100
    assert not list(tmp_path.glob(".run_concurrent-save.*.json.tmp"))

def test_demo_versions_and_journeys():
    assert 'class="btn"' in c.get("/demo/v1/signup").text
    assert "<button" in c.get("/demo/v2/signup").text
    for j in ("signup", "checkout", "contact"):
        assert c.get(f"/demo/v2/{j}/done").status_code == 200
    assert c.get("/demo/v1/nope").status_code == 404

def test_summarize_dedupes_and_prioritises():
    f = lambda p, s, t="contrast": dict(type=t, journey="signup", severity=s, persona=p, voice="x", title="t", why="w", fix="f", step=0)
    out = summarize([f("a", 2), f("b", 4), f("a", 1, "jargon")])
    assert [o["type"] for o in out] == ["contrast", "jargon"]
    assert out[0]["severity"] == 4 and out[0]["personas"] == ["a", "b"]

def test_summarize_keeps_findings_separate_by_page_and_merges_evidence():
    base = dict(type="contrast", journey="website", severity=3, persona="a", voice="x",
                title="Low contrast", why="w", fix="f", step=0)
    findings = [
        dict(base, page_url="https://example.com/a", evidence={"items": [
            {"selector": "#save", "observed": "2:1", "positions": [
                {"persona": "a", "shot": "/a.png", "x": 20, "y": 30}
            ]}
        ]}),
        dict(base, persona="b", page_url="https://example.com/a", evidence={"items": [
            {"selector": "#save", "observed": "2:1", "positions": [
                {"persona": "b", "shot": "/b.png", "x": 40, "y": 50}
            ]}
        ]}),
        dict(base, page_url="https://example.com/b", evidence={"items": [{"selector": "#next", "observed": "3:1"}]}),
    ]
    result = summarize(findings)
    assert len(result) == 2
    assert result[0]["personas"] == ["a", "b"]
    assert len(result[0]["evidence"]["items"]) == 1
    assert {position["persona"] for position in result[0]["evidence"]["items"][0]["positions"]} == {"a", "b"}
    assert {item["page_url"] for item in result} == {"https://example.com/a", "https://example.com/b"}

def test_audit_js_records_screenshot_relative_positions():
    from backend.app.agent import AUDIT_JS
    from playwright.sync_api import sync_playwright
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page(viewport={"width": 800, "height": 600})
            page.set_content(
                '<html><body style="height:1200px;margin:0">'
                '<input id="target" style="position:absolute;left:40px;top:900px;width:240px;height:40px">'
                '</body></html>'
            )
            audit = page.evaluate(AUDIT_JS)
        finally:
            browser.close()

    position = audit["inputs"][0]["position"]
    assert position["x"] == 40
    assert position["y"] == 900
    assert position["pageWidth"] == 800
    assert position["pageHeight"] >= 1200

def test_review_flow_and_jira_export():
    RUNS["t"] = dict(id="t", version="v1", status="done", created=0, journeys=[], findings=[
        dict(id="signup:contrast", type="contrast", journey="signup", severity=4, title="Low contrast", why="w", fix="f", personas=["a"], status="pending",
             page_url="https://example.com/signup", evidence={"observed": "2.1:1", "expected": "4.5:1", "items": [{"selector": "#save", "observed": "2.1:1"}]},
             confidence=0.96, wcag_criterion="WCAG 2.2 SC 1.4.3", suggested_owner="Design system",
             estimated_effort="Small", acceptance_criteria="Text meets contrast threshold."),
        dict(id="website:jargon", type="jargon", journey="website", severity=2, title="Potential jargon", why="w", fix="f", personas=["a"], status="false_positive")])
    csv_report = c.get("/api/runs/t/jira.csv").text
    assert "Low contrast" in csv_report
    assert "#save" in csv_report and "Design system" in csv_report and "Text meets contrast threshold." in csv_report
    assert "Potential jargon" not in c.get("/api/runs/t/jira.csv").text
    assert c.patch("/api/runs/t/findings/website:jargon", json={"status": "pending"}).status_code == 200
    assert c.patch("/api/runs/t/findings/signup:contrast", json={"status": "rejected"}).status_code == 200
    assert "Low contrast" not in c.get("/api/runs/t/jira.csv").text
    assert c.post("/api/runs", json={"version": "v9"}).status_code == 400

def test_unknown_run_and_finding_return_404():
    assert c.get("/api/runs/missing").status_code == 404
    assert c.get("/api/runs/missing/jira.csv").status_code == 404
    assert c.patch("/api/runs/missing/findings/unknown", json={"status": "accepted"}).status_code == 404
    assert c.patch("/api/runs/t/findings/unknown", json={"status": "accepted"}).status_code == 404

def test_agents_run_in_parallel_and_report_status(monkeypatch):
    import threading, time
    from backend.app import agent as ag
    live, peak, lock, events = [0], [0], threading.Lock(), []
    def fake(p, jr, url, base, shots, run_id, crew=None):
        with lock: live[0] += 1; peak[0] = max(peak[0], live[0])
        time.sleep(0.05)
        with lock: live[0] -= 1
        step = dict(n=0, action="Open", note="ok", shot="/s.png", friction=False)
        return dict(persona=p["id"], journey=jr, name=p["name"], goal="g", completed=True, steps=[step]), []
    monkeypatch.setattr(ag, "run_persona", fake)
    journeys, findings = ag.run_all("v1", "par", "http://x", tempfile.mkdtemp(), on_event=lambda *a: events.append(a))
    assert peak[0] > 1 and len(journeys) == 15 and findings == []
    assert [name for name in ag.UX_TEST_GRAPH.get_graph().nodes if name.startswith("persona_")] == [
        f"persona_{p['id']}" for p in ag.PERSONAS
    ]
    assert [(j["journey"], j["persona"]) for j in journeys][:6] == [("signup", p["id"]) for p in ag.PERSONAS] + [("checkout", ag.PERSONAS[0]["id"])]
    last = {}
    for aid, status, *_ in events: last[aid] = status
    assert set(last) == {p["id"] for p in ag.PERSONAS} | {"narrator", "analyst"}
    assert set(last.values()) == {"completed"}

def test_langgraph_narrates_and_triages_browser_findings(monkeypatch):
    from backend.app import agent as ag
    def fake(p, jr, url, base, shots, run_id, crew=None):
        step = dict(n=0, action="Open", note="ok", shot="/s.png", friction=True)
        journey = dict(persona=p["id"], journey=jr, name=p["name"], goal="g", completed=True, steps=[step])
        finding = dict(type="contrast", severity=2, persona=p["id"], journey=jr, title="Low contrast",
                       why="Hard to read", fix="Increase contrast", step=0)
        return journey, [finding]

    monkeypatch.setattr(ag, "run_persona", fake)
    monkeypatch.setattr(ag, "narrate", lambda persona, finding: f"{persona['id']} noticed it")
    monkeypatch.setattr(ag, "analyse", lambda findings: "Fix contrast first.")
    events = []
    journeys, findings = ag.run_all("v1", "graph", "http://x", tempfile.mkdtemp(), on_event=lambda *a: events.append(a))

    assert len(journeys) == 15
    assert len(findings) == len(ag.JOURNEY_KEYS)
    assert all(len(f["personas"]) == len(ag.PERSONAS) for f in findings)
    assert all(len(f["voices"]) == len(ag.PERSONAS) for f in findings)
    assert {"narrator", "analyst"} <= {event[0] for event in events}
    assert any(event[0] == "analyst" and event[1] == "completed" and event[2] == "Fix contrast first." for event in events)

def test_llm_uses_openai_sdk_and_role_model(monkeypatch):
    from types import SimpleNamespace
    from backend.app import agent as ag
    calls = {}

    class FakeOpenAI:
        def __init__(self, **kwargs):
            calls["client"] = kwargs
            self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))

        def create(self, **kwargs):
            calls["request"] = kwargs
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="  OpenAI response  "))])

    monkeypatch.setattr("openai.OpenAI", FakeOpenAI)
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setenv("OPENAI_MODEL", "general-model")
    monkeypatch.setenv("OPENAI_BASE_URL", "https://example.openai.azure.com/openai/v1")
    monkeypatch.setenv("OPENAI_ANALYST_MODEL", "analyst-model")
    for key in ("AZURE_OPENAI_API_KEY", "AZURE_OPENAI_ENDPOINT", "AZURE_OPENAI_DEPLOYMENT"):
        monkeypatch.delenv(key, raising=False)

    assert ag.llm("analyst", "Summarize findings") == "OpenAI response"
    assert calls["client"] == {
        "api_key": "test-key",
        "base_url": "https://example.openai.azure.com/openai/v1",
    }
    assert calls["request"]["model"] == "analyst-model"
    conversation = [
        {"role": "system", "content": "Context"},
        {"role": "user", "content": "What changed?"},
        {"role": "assistant", "content": "The contrast improved."},
    ]
    assert ag.llm_messages("analyst", conversation) == "OpenAI response"
    assert calls["request"]["messages"] == conversation

def test_llm_keeps_azure_openai_sdk_support(monkeypatch):
    from types import SimpleNamespace
    from backend.app import agent as ag
    calls = {}

    class FakeAzureOpenAI:
        def __init__(self, **kwargs):
            calls["client"] = kwargs
            self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))

        def create(self, **request):
            calls["request"] = request
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="Azure response"))])

    monkeypatch.setattr("openai.AzureOpenAI", FakeAzureOpenAI)
    for key in ("OPENAI_API_KEY", "OPENAI_MODEL", "OPENAI_ANALYST_MODEL"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("AZURE_OPENAI_API_KEY", "azure-test-key")
    monkeypatch.setenv("AZURE_OPENAI_ENDPOINT", "https://example.openai.azure.com/")
    monkeypatch.setenv("AZURE_OPENAI_DEPLOYMENT", "azure-model")
    monkeypatch.setenv("AZURE_OPENAI_API_VERSION", "2024-10-21")

    assert ag.llm("analyst", "Summarize findings") == "Azure response"
    assert calls["client"] == {
        "api_key": "azure-test-key",
        "azure_endpoint": "https://example.openai.azure.com/",
        "api_version": "2024-10-21",
    }
    assert calls["request"]["model"] == "azure-model"


def test_agent_chat_is_scoped_to_run_and_persists_conversation(monkeypatch):
    from backend.app import main
    rid = "chat-test"
    main.RUNS[rid] = dict(
        id=rid, version="website", status="done", crawl=False,
        target_url="https://example.com/", target_pages=["https://example.com/"],
        report_summary="The primary action has low contrast.",
        agents={"low_vision": {"status": "completed", "action": "Checked contrast and keyboard access"}},
        agent_log=[dict(agent="low_vision", action="Checked contrast", ts=1)],
        findings=[dict(
            id="contrast", title="Low contrast on Continue", severity=4, type="contrast",
            why="The action is difficult to distinguish.", fix="Increase the foreground/background contrast.",
            personas=["low_vision"], page_url="https://example.com/signup",
            evidence={"observed": "2.1:1", "expected": "7:1", "items": [
                {"selector": "#continue", "observed": "2.1:1"},
            ]},
            wcag_criterion="WCAG 2.2 SC 1.4.3", confidence=0.98,
        )],
    )
    main.AGENT_CHATS[rid] = {}
    calls = {}

    def fake_llm(role, messages, max_tokens):
        calls["role"] = role
        calls["messages"] = messages
        calls["max_tokens"] = max_tokens
        return "Raise contrast to at least 7:1, then remeasure the control."

    monkeypatch.setattr(main, "llm_messages", fake_llm)
    endpoint = f"/api/runs/{rid}/agents/low_vision/chat"
    assert c.get(endpoint).json() == {"agent_id": "low_vision", "messages": []}
    response = c.post(endpoint, json={"message": "How should I fix this?"})
    assert response.status_code == 200
    messages = response.json()["messages"]
    assert [message["role"] for message in messages] == ["user", "assistant"]
    assert messages[1]["content"].startswith("Raise contrast")
    assert calls["role"] == "analyst" and calls["max_tokens"] == 900
    prompt = calls["messages"][0]["content"]
    assert "https://example.com/signup" in prompt and "#continue" in prompt
    response = c.post(endpoint, json={"message": "What test confirms that?"})
    assert response.status_code == 200 and len(response.json()["messages"]) == 4
    assert [item["role"] for item in calls["messages"][-3:]] == ["user", "assistant", "user"]
    assert c.get(endpoint).json()["messages"] == response.json()["messages"]
    assert main.chat_path(rid).exists()

    assert c.post(endpoint, json={"message": "   "}).status_code == 400
    assert c.post(endpoint, json={"message": "x" * 2001}).status_code == 422
    assert c.get(f"/api/runs/{rid}/agents/not-an-agent/chat").status_code == 404


def test_agent_chat_surfaces_missing_llm_configuration(monkeypatch):
    from backend.app import main
    rid = "chat-unconfigured"
    main.RUNS[rid] = dict(
        id=rid, version="website", status="done", crawl=False, target_url="https://example.com/",
        agents={}, agent_log=[], findings=[],
    )
    main.AGENT_CHATS[rid] = {}
    monkeypatch.setattr(main, "llm_messages", lambda *args, **kwargs: None)
    response = c.post(f"/api/runs/{rid}/agents/analyst/chat", json={"message": "What stands out?"})
    assert response.status_code == 503
    assert "Configure OPENAI_API_KEY and OPENAI_MODEL" in response.json()["detail"]
    assert main.AGENT_CHATS[rid].get("analyst") is None


def test_new_run_exposes_agent_board(monkeypatch):
    monkeypatch.setattr("backend.app.main.work", lambda rid: None)
    r = c.post("/api/runs", json={"version": "v1"}).json()
    assert {"narrator", "analyst", "elderly"} <= set(r["agents"])
    assert r["agents"]["narrator"]["kind"] == "llm" and r["agents"]["elderly"]["kind"] == "browser"
    assert r["agents"]["low_vision"]["name"] == "Low-vision navigator"
    assert r["agents"]["analyst"]["name"] == "UX findings analyst"

def test_public_run_normalizes_legacy_agent_labels():
    from backend.app.main import public_run
    legacy = {"agents": {"analyst": {"name": "Analyst", "kind": "llm"}}}
    visible = public_run(legacy)
    assert visible["agents"]["analyst"]["name"] == "UX findings analyst"
    assert legacy["agents"]["analyst"]["name"] == "Analyst"

def test_public_url_validation_blocks_local_hosts_and_nonstandard_ports(monkeypatch):
    from backend.app.agent import validate_public_url

    for url in ("http://localhost", "http://127.0.0.1", "http://user:pass@example.com", "https://example.com:8443", "ftp://example.com", "https://example.com/logout", "https://example.com/?action=delete"):
        with pytest.raises(ValueError):
            validate_public_url(url)

    monkeypatch.setattr("backend.app.agent.socket.getaddrinfo",
                        lambda *args, **kwargs: [(None, None, None, None, ("10.0.0.8", 443))])
    with pytest.raises(ValueError, match="publicly reachable"):
        validate_public_url("https://private.example")

def test_crawl_candidates_are_canonical_same_origin_and_skip_mutating_paths(monkeypatch):
    from backend.app import agent as ag

    monkeypatch.setattr(ag, "validate_public_url", lambda url: url)
    origin = ag._origin_key("https://example.com/start")
    assert ag._crawl_candidate("https://example.com/start", "/help?campaign=x#top", origin) == "https://example.com/help"
    assert ag._crawl_candidate("https://example.com/start", "https://other.example/help", origin) is None
    assert ag._crawl_candidate("https://example.com/start", "/logout", origin) is None
    assert ag._crawl_candidate("https://example.com/start", "mailto:test@example.com", origin) is None

def test_site_crawler_is_bounded_same_origin_and_get_only(monkeypatch):
    from backend.app import agent as ag

    monkeypatch.setattr(ag, "validate_public_url", lambda url: url)
    class Route:
        def __init__(self, method, url):
            self.request = type("Request", (), {"method": method, "url": url})()
            self.result = None
        def abort(self): self.result = "aborted"
        def continue_(self): self.result = "continued"

    class Page:
        def __init__(self):
            self.url = ""
            self.handler = None
            self.blocked_methods = []
        def route(self, pattern, handler): self.handler = handler
        def goto(self, url, **kwargs):
            self.url = url
            post = Route("POST", url)
            self.handler(post)
            self.blocked_methods.append((post.request.method, post.result))
        def eval_on_selector_all(self, *_):
            return {
                "https://example.com/": ["/one", "/logout", "https://outside.example/page"],
                "https://example.com/one": ["/two"],
            }.get(self.url, [])

    page = Page()
    class Browser:
        def new_page(self, **kwargs): return page
        def close(self): pass
    class FakePlaywright:
        def __enter__(self):
            return type("Playwright", (), {"chromium": type("Chromium", (), {"launch": lambda *_: Browser()})()})()
        def __exit__(self, *args): pass
    monkeypatch.setattr(ag, "sync_playwright", FakePlaywright)

    pages, errors = ag.discover_site_pages("https://example.com/", max_pages=2, max_depth=1)
    assert pages == ["https://example.com/", "https://example.com/one"]
    assert errors == []
    assert page.blocked_methods == [("POST", "aborted"), ("POST", "aborted")]

def test_low_vision_persona_uses_reflow_viewport_and_checks_tab_reachability(monkeypatch, tmp_path):
    from backend.app import agent as ag

    audit = dict(
        inputs=[], clickables=[], focusables=[
            dict(index=0, selector="#first", text="First", tag="button"),
            dict(index=1, selector="#last", text="Last", tag="button"),
        ],
        minFont=16, smallestText=dict(selector="body", text="Text", fontSize=16),
        low=[], text="Page content", title="Example", lang="en", images=[],
    )
    context_options = {}
    class Keyboard:
        def press(self, key): assert key == "Tab"
    class Page:
        url = "https://example.com/"
        keyboard = Keyboard()
        def route(self, *args): pass
        def goto(self, *args, **kwargs): pass
        def wait_for_timeout(self, *args): pass
        def evaluate(self, script):
            if script == ag.AUDIT_JS: return audit
            if "blur()" in script: return None
            return 0
        def screenshot(self, path, **kwargs): open(path, "wb").close()
    class Browser:
        def new_context(self, **kwargs):
            context_options.update(kwargs)
            return self
        def new_page(self): return Page()
        def close(self): pass
    class FakePlaywright:
        def __enter__(self):
            return type("Playwright", (), {"chromium": type("Chromium", (), {"launch": lambda *_: Browser()})()})()
        def __exit__(self, *args): pass
    monkeypatch.setattr(ag, "sync_playwright", FakePlaywright)
    monkeypatch.setattr(ag, "validate_public_url", lambda url: url)
    _, findings = ag.run_website_persona(
        ag.PERSONA_BY_ID["low_vision"], "https://example.com/", str(tmp_path), "keyboard-test", ag.Crew(),
    )
    keyboard_findings = [finding for finding in findings if finding["type"] == "keyboard-order"]
    assert context_options == {"viewport": {"width": 550, "height": 800}, "device_scale_factor": 1}
    assert len(keyboard_findings) == 1
    assert keyboard_findings[0]["evidence"]["items"][0]["selector"] == "#last"
    assert keyboard_findings[0]["wcag_criterion"] == "WCAG 2.2 SC 2.1.1 Keyboard"

def test_website_run_creates_five_persona_sessions_and_returns_graph_summary(monkeypatch):
    from backend.app import agent as ag

    monkeypatch.setattr(ag, "validate_public_url", lambda url: url)
    def fake_audit(persona, url, root, run_id, crew, page_index=0, allowed_origin=None):
        crew.emit(persona["id"], "working", "Read-only page audit", "website")
        return dict(persona=persona["id"], journey="website", name=persona["name"], goal="g",
                    completed=True, target_url=url, steps=[dict(n=0, action="Audit", note="Checked",
                    shot="/shot.png", friction=False)]), []

    monkeypatch.setattr(ag, "run_website_persona", fake_audit)
    monkeypatch.setattr(ag, "analyse", lambda findings: "Website report summary.")
    journeys, findings, summary = ag.run_all(
        "website", "website-test", "http://unused", tempfile.mkdtemp(),
        target_url="https://example.com", include_summary=True,
    )

    assert len(journeys) == len(ag.PERSONAS)
    assert {journey["journey"] for journey in journeys} == {"website"}
    assert findings == []
    assert summary == "Website report summary."

def test_website_run_audits_each_page_for_each_persona(monkeypatch):
    from backend.app import agent as ag

    pages = ["https://example.com/", "https://example.com/about"]
    monkeypatch.setattr(ag, "validate_public_url", lambda url: url)
    observed = []
    def fake_audit(persona, url, root, run_id, crew, page_index=0, allowed_origin=None):
        observed.append((persona["id"], url, page_index, allowed_origin))
        return dict(persona=persona["id"], journey="website", name=persona["name"], goal="g",
                    completed=True, target_url=url, steps=[dict(n=0, action="Audit", note="Checked",
                    shot=f"/{page_index}.png", friction=False)]), []

    monkeypatch.setattr(ag, "run_website_persona", fake_audit)
    monkeypatch.setattr(ag, "analyse", lambda findings: "")
    progress = []
    journeys, _ = ag.run_all(
        "website", "multi-page", "http://unused", tempfile.mkdtemp(),
        on_progress=lambda *values: progress.append(values),
        target_url=pages[0], target_urls=pages, strict_origin=True,
    )
    assert len(journeys) == len(ag.PERSONAS) * len(pages)
    assert {item[1] for item in observed} == set(pages)
    assert {item[2] for item in observed} == {0, 1}
    assert all(item[3] == pages[0] for item in observed)
    assert progress[-1][:2] == (len(ag.PERSONAS) * len(pages), len(ag.PERSONAS) * len(pages))

def test_website_persona_emits_live_progress_for_each_audit_stage(monkeypatch, tmp_path):
    from backend.app import agent as ag

    audit = dict(inputs=[dict(id="email", selector="#email", tag="input", labelled=False, accessibleName="", ph="",
                              position=dict(x=24, y=180, width=320, height=40, pageWidth=800, pageHeight=1200))],
                 clickables=[dict(selector="#continue", tag="button", role="", text="Continue", semantic=True,
                                  w=100, h=44, ratio=5, fs=16, weight="400", foreground="#000",
                                  background="#fff", tabIndex=0)],
                 focusables=[], minFont=16, smallestText=dict(selector="body", text="Create an account", fontSize=16),
                 low=[], text="Create an account", title="Example", lang="en", images=[])

    class FakePage:
        def route(self, *args): pass
        def goto(self, *args, **kwargs): pass
        def wait_for_timeout(self, *args): pass
        def evaluate(self, *args): return audit
        def screenshot(self, path, **kwargs): open(path, "wb").close()

    class FakeBrowser:
        def new_context(self, **kwargs): return self
        def new_page(self): return FakePage()
        def close(self): pass

    class FakePlaywright:
        def __enter__(self):
            return type("Playwright", (), {"chromium": type("Chromium", (), {"launch": lambda *_: FakeBrowser()})()})()
        def __exit__(self, *args): pass

    monkeypatch.setattr(ag, "sync_playwright", FakePlaywright)
    monkeypatch.setattr(ag, "validate_public_url", lambda url: url)
    events = []
    crew = ag.Crew(lambda *event: events.append(event))

    journey, findings = ag.run_website_persona(
        ag.PERSONAS[0], "https://example.com/", str(tmp_path), "live-progress", crew,
    )
    actions = [event[2] for event in events]

    assert journey["completed"] is True and len(findings) == 1
    position = findings[0]["evidence"]["items"][0]["positions"][0]
    assert position["persona"] == ag.PERSONAS[0]["id"]
    assert position["shot"] == findings[0]["shot"]
    assert position["y"] == 180
    assert any("Page loaded" in action for action in actions)
    assert any("Checking accessible names" in action for action in actions)
    assert any("Checking text size and control contrast" in action for action in actions)
    assert any("Checking keyboard semantics and target sizes" in action for action in actions)
    assert any("Checking image alternatives and page language" in action for action in actions)
    assert actions[-1].startswith("Read-only checks complete")

def test_create_website_run_rejects_private_url_and_sets_website_run_metadata(monkeypatch):
    from backend.app import main

    assert c.post("/api/runs", json={"url": "http://127.0.0.1"}).status_code == 400
    monkeypatch.setattr(main, "validate_public_url", lambda url: url)
    monkeypatch.setattr(main, "work", lambda rid: None)
    response = c.post("/api/runs", json={"url": "https://example.com/a"}).json()

    assert response["version"] == "website"
    assert response["target_url"] == "https://example.com/a"
    assert response["progress"]["total"] == len(main.PERSONAS)
    assert response["agent_log"] == []

def test_create_crawl_run_exposes_caps_and_crawler_status(monkeypatch):
    from backend.app import main

    monkeypatch.setattr(main, "validate_public_url", lambda url: url)
    monkeypatch.setattr(main, "work", lambda rid: None)
    response = c.post("/api/runs", json={
        "url": "https://example.com/", "crawl": True, "max_pages": 8, "max_depth": 2,
    })
    run = response.json()
    assert response.status_code == 200
    assert run["progress"]["total"] == len(main.PERSONAS) * 8
    assert run["agents"]["crawler"]["status"] == "waiting"
    assert run["crawl_status"] == "pending" and run["target_pages"] == []
    assert c.post("/api/runs", json={"crawl": True}).status_code == 400
    assert c.post("/api/runs", json={"url": "https://example.com/", "crawl": True, "max_pages": 11}).status_code == 422

def test_website_work_persists_agent_log_and_graph_summary(monkeypatch):
    from backend.app import main

    rid = "website-log-test"
    main.RUNS[rid] = dict(
        id=rid, version="website", target_url="https://example.com", status="running",
        agents=main.new_agents(), agent_log=[], progress={},
    )
    def fake_run_all(version, run_id, base, root, on_progress, on_event, target_url, include_summary, target_urls=None, strict_origin=False):
        on_event("first_time", "working", "Opened website", "website")
        on_progress(5, 5, "First-Time Visitor", "website")
        return [], [], "Summary from the Analyst node."

    monkeypatch.setattr(main, "run_all", fake_run_all)
    main.work(rid)

    assert main.RUNS[rid]["status"] == "done"
    assert main.RUNS[rid]["report_summary"] == "Summary from the Analyst node."
    assert main.RUNS[rid]["agent_log"][0]["action"] == "Opened website"
    assert main.RUNS[rid]["agents"]["first_time"]["status"] == "working"
    assert main.event_path(rid).exists()
    assert main.RUNS[rid]["_event_id"] == 3

def test_run_events_are_durable_and_streamed_incrementally():
    from backend.app import main

    rid = "event-stream-test"
    main.RUNS[rid] = dict(id=rid, status="done", agents=main.new_agents(), agent_log=[], progress={})
    main.RUN_LOCKS[rid] = Lock()
    main.event_path(rid).write_text("", encoding="utf-8")
    first = main.publish_event(rid, "agent", agent="first_time", status="working", action="Read labels", journey="website")
    second = main.publish_event(rid, "progress", progress=dict(done=1, total=5, persona="Maya", journey="website"))

    response = c.get(f"/api/runs/{rid}/events")
    contents = response.text
    saved = main.event_path(rid).read_text(encoding="utf-8").splitlines()
    assert response.status_code == 200 and response.headers["content-type"].startswith("text/event-stream")
    assert "event: agent" in contents and "event: progress" in contents
    assert f"id: {first['id']}" in contents and f"id: {second['id']}" in contents
    assert len(saved) == 2
    increment = c.get(f"/api/runs/{rid}/events?after={first['id']}")
    assert "event: agent" not in increment.text and "event: progress" in increment.text
    restored = dict(id=rid, agents=main.new_agents(), agent_log=[], progress={})
    main.restore_events(restored)
    assert restored["_event_id"] == second["id"]
    assert restored["progress"]["done"] == 1

def test_pdf_report_download_contains_completed_audit_details():
    from backend.app.main import RUNS

    rid = "pdf-report-test"
    RUNS[rid] = dict(
        id=rid, version="website", target_url="https://example.com/", status="done",
        crawl=True, max_pages=5, max_depth=1, target_pages=["https://example.com/", "https://example.com/about"],
        crawl_errors=[{"url": "https://example.com/contact", "error": "Timed out"}],
        created=1_800_000_000, report_summary="Prioritize clear labels — especially for first-time users 🧪.",
        journeys=[
            dict(persona="first_time", journey="website", target_url="https://example.com/", completed=True),
            dict(persona="first_time", journey="website", target_url="https://example.com/about", completed=True),
        ],
        findings=[dict(
            id="website:contrast", type="contrast", severity=3, status="pending",
            title="Low contrast", why="The action is difficult to see.",
            fix="Increase the text/background contrast.", personas=["first_time"],
            voices=["I could not find the button."], page_url="https://example.com/",
            evidence={"observed": "2.1:1 contrast", "expected": "4.5:1 contrast",
                      "items": [{"selector": "#save", "observed": "2.1:1", "expected": "4.5:1",
                                 "foreground": "rgb(0, 0, 0)", "background": "rgb(255, 255, 255)"}]},
            confidence=0.96, wcag_criterion="WCAG 2.2 SC 1.4.3",
            suggested_owner="Design system", estimated_effort="Small",
            acceptance_criteria="Text meets contrast threshold.",
        )],
        agents={"analyst": {"name": "Analyst"}},
        agent_log=[dict(agent="analyst", status="completed", action="Prioritized findings", ts=1_800_000_000)],
    )

    response = c.get(f"/api/runs/{rid}/report.pdf")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert f'filename="personalens-report-{rid}.pdf"' in response.headers["content-disposition"]
    assert response.content.startswith(b"%PDF-")
    assert b"/Type /Page" in response.content

def test_pdf_report_requires_a_completed_existing_run():
    from backend.app.main import RUNS
    RUNS["pdf-running-test"] = dict(id="pdf-running-test", status="running")

    assert c.get("/api/runs/missing/report.pdf").status_code == 404
    response = c.get("/api/runs/pdf-running-test/report.pdf")
    assert response.status_code == 409
    assert "after the run has completed" in response.json()["detail"]
