// orders.test.js
// Ownership tests for the order routes: owner, non-owner, admin, missing record.
// Mounts only the orders router on a fresh app, so index.js (Kafka) never starts.

const os = require('os');
const path = require('path');
const fs = require('fs');

// Set before any app module loads: a throwaway database and a test signing secret.
const dbFile = path.join(os.tmpdir(), `orders-test-${process.pid}.sqlite`);
process.env.DB_PATH = dbFile;
process.env.JWT_SECRET = 'test-secret';

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const db = require('../db/database');
const { createTables } = require('../db/schema');
const ordersRouter = require('./orders');

const app = express();
app.use('/api/orders', ordersRouter);

// Builds an Authorization header the same way auth.js signs login tokens.
const authAs = (id, role = 'user') =>
  `Bearer ${jwt.sign({ id, role }, process.env.JWT_SECRET, { algorithm: 'HS256' })}`;

let orderId; // an order owned by user 1

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  createTables();
  db.prepare(
    "INSERT INTO users (id, username, email, password_hash) VALUES (1, 'owner', 'owner@test', 'x')"
  ).run();
  orderId = db.prepare(
    "INSERT INTO orders (user_id, items, total) VALUES (1, '[\"widget\"]', 9.99)"
  ).run().lastInsertRowid;
});

afterAll(() => {
  db.close();
  fs.rmSync(dbFile, { force: true });
});

describe('GET /api/orders/:userId', () => {
  test('owner gets their orders', async () => {
    const res = await request(app).get('/api/orders/1').set('Authorization', authAs(1));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  test('non-owner gets 404 and no order data', async () => {
    const res = await request(app).get('/api/orders/1').set('Authorization', authAs(2));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  test('admin can read any user\'s orders', async () => {
    const res = await request(app).get('/api/orders/1').set('Authorization', authAs(99, 'admin'));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  test('missing record (unknown user) gets the same 404', async () => {
    const res = await request(app).get('/api/orders/999').set('Authorization', authAs(1));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});

describe('GET /api/orders/order/:id', () => {
  test('owner gets the order', async () => {
    const res = await request(app).get(`/api/orders/order/${orderId}`).set('Authorization', authAs(1));
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual(['widget']);
  });

  test('non-owner gets 404 and no order data', async () => {
    const res = await request(app).get(`/api/orders/order/${orderId}`).set('Authorization', authAs(2));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  test('admin can read any order', async () => {
    const res = await request(app).get(`/api/orders/order/${orderId}`).set('Authorization', authAs(99, 'admin'));
    expect(res.status).toBe(200);
  });

  test('missing record gets the same 404 as non-owner', async () => {
    const res = await request(app).get('/api/orders/order/999999').set('Authorization', authAs(1));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});
