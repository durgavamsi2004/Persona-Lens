PERSONAS = [
 dict(id="first_time", name="Maya, first-time user", bio="New to online sign-ups, reads everything, worried about trust", goal="Create an account without help",
      traits=dict(font_min=12, target=24, contrast=4.5, keyboard=False, zoom=1, jargon=True, max_fields=5)),
 dict(id="elderly", name="Harold, 72", bio="Retired, large fingers, small text is hard to read", goal="Create an account",
      traits=dict(font_min=16, target=44, contrast=4.5, keyboard=False, zoom=1.25, jargon=False, max_fields=4)),
 dict(id="low_vision", name="Priya, low vision", bio="Uses 200% zoom and keyboard navigation", goal="Create an account with keyboard only",
      traits=dict(font_min=16, target=44, contrast=7.0, keyboard=True, zoom=2, jargon=False, max_fields=5)),
 dict(id="non_native", name="Luca, non-native English", bio="Fluent in two languages, struggles with idioms and jargon", goal="Create an account",
      traits=dict(font_min=12, target=24, contrast=4.5, keyboard=False, zoom=1, jargon=True, max_fields=5)),
 dict(id="power", name="Dev, impatient power user", bio="Tabs through forms, abandons at needless fields", goal="Sign up in under 30 seconds",
      traits=dict(font_min=11, target=24, contrast=4.5, keyboard=True, zoom=1, jargon=False, max_fields=3)),
]

# LLM-backed agents. Configure OpenAI models or Azure deployments in .env.
LLM_AGENTS = [
 dict(id="narrator", name="Narrator", role="LLM · writes each persona's first-person reaction"),
 dict(id="analyst", name="Analyst", role="LLM · triages findings and writes the summary"),
]
