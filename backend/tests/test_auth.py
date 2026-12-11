def test_register_and_login(client):
    resp = client.post("/api/auth/register", json={"full_name": "Alice", "email": "alice@example.com", "password": "strongpass1"})
    assert resp.status_code == 201
    assert resp.json()["user"]["email"] == "alice@example.com"

    resp = client.post("/api/auth/login", json={"email": "alice@example.com", "password": "strongpass1"})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


def test_login_wrong_password(client):
    client.post("/api/auth/register", json={"full_name": "Bob", "email": "bob@example.com", "password": "strongpass1"})
    resp = client.post("/api/auth/login", json={"email": "bob@example.com", "password": "wrongpass"})
    assert resp.status_code == 401


def test_duplicate_registration(client):
    payload = {"full_name": "Carl", "email": "carl@example.com", "password": "strongpass1"}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 400


def test_me_requires_token(client):
    resp = client.get("/api/auth/me")
    assert resp.status_code in (401, 403)


def test_login_locks_after_five_failures(client):
    client.post("/api/auth/register", json={"full_name": "Locked Out", "email": "locked@example.com", "password": "rightpass1"})
    for _ in range(5):
        assert client.post("/api/auth/login", json={"email": "locked@example.com", "password": "wrongpass"}).status_code == 401
    resp = client.post("/api/auth/login", json={"email": "locked@example.com", "password": "rightpass1"})
    assert resp.status_code == 429 and int(resp.headers["Retry-After"]) > 0
    # other accounts are unaffected
    client.post("/api/auth/register", json={"full_name": "Other User", "email": "other@example.com", "password": "rightpass1"})
    assert client.post("/api/auth/login", json={"email": "other@example.com", "password": "rightpass1"}).status_code == 200


def test_success_resets_failed_login_count(client):
    client.post("/api/auth/register", json={"full_name": "Typo User", "email": "typo@example.com", "password": "rightpass1"})
    for _ in range(2):
        for _ in range(4):
            client.post("/api/auth/login", json={"email": "typo@example.com", "password": "wrongpass"})
        assert client.post("/api/auth/login", json={"email": "typo@example.com", "password": "rightpass1"}).status_code == 200


def test_production_refuses_a_placeholder_secret():
    import pytest
    from app.core.config import Settings
    for weak in ("change-this-to-a-random-64-char-secret", "insecure-dev-secret-change-me", "short"):
        with pytest.raises(ValueError):
            Settings(ENVIRONMENT="production", SECRET_KEY=weak)
    Settings(ENVIRONMENT="production", SECRET_KEY="x" * 40)
    Settings(ENVIRONMENT="development", SECRET_KEY="insecure-dev-secret-change-me")
