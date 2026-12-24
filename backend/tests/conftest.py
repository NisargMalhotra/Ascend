"""Pytest configuration and shared fixtures."""

from __future__ import annotations

import os
import secrets

# Ensure tests run cleanly even in a fresh clone without backend/.env.
os.environ.setdefault("JWT_SECRET_KEY", secrets.token_urlsafe(48))

import pytest  # noqa: E402, F401
