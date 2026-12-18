"""Cloudflare Python Worker entry point for the Pulse FastAPI application."""
from workers import asgi

from backend.main import app

# Wrangler routes /api/* through this ASGI application. Static frontend assets
# are served directly by Cloudflare Workers Static Assets.
Default = asgi.entrypoint(app)
