const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const BASE_URL = process.env.API_URL || "http://localhost:3000";

describe("notes-api integration", () => {
  it("GET /health returns ok", async () => {
    const res = await fetch(`${BASE_URL}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { status: "ok" });
  });

  it("POST /notes creates a note and invalidates cache, GET /notes uses postgres then redis", async () => {
    const payload = { title: "Test Note", body: "Created by node:test" };

    const createRes = await fetch(`${BASE_URL}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.title, payload.title);
    assert.equal(created.body, payload.body);
    assert.ok(Number.isInteger(created.id));

    // First read after write should miss cache and query Postgres
    const firstRead = await fetch(`${BASE_URL}/notes`);
    assert.equal(firstRead.status, 200);
    const firstBody = await firstRead.json();
    assert.equal(firstBody.source, "postgres");
    assert.ok(firstBody.data.some((n) => n.id === created.id));

    // Second read within TTL should hit Redis cache
    const secondRead = await fetch(`${BASE_URL}/notes`);
    assert.equal(secondRead.status, 200);
    const secondBody = await secondRead.json();
    assert.equal(secondBody.source, "redis");
    assert.ok(secondBody.data.some((n) => n.id === created.id));

    // Another write should invalidate the Redis cache
    const secondCreate = await fetch(`${BASE_URL}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Second Note", body: "Invalidates cache" }),
    });
    assert.equal(secondCreate.status, 201);

    const thirdRead = await fetch(`${BASE_URL}/notes`);
    assert.equal(thirdRead.status, 200);
    const thirdBody = await thirdRead.json();
    assert.equal(thirdBody.source, "postgres");
  });
});
