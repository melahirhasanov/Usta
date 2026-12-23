const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const express = require("express");
const jwt = require("jsonwebtoken");
process.env.JWT_SECRET ||= "t".repeat(40);
const Master = require("../models/Master");
const Users = require("../models/User");
const Message = require("../models/Message");
const { setupSocket } = require("../socket");
const { io } = require("socket.io-client");

const MASTER = "a".repeat(24);
const CUSTOMER = "b".repeat(24);
const EMAIL = "a@b.co";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lean = (doc) => ({ select: () => ({ lean: async () => doc }) });

// Baza əvəzinə saxta modellər; mayCall sorğusu real baza kimi gecikir
async function start(t, exists = true) {
  t.mock.method(Master, "findById", () => lean({ _id: MASTER, name: "Usta", surname: "U", email: "u@b.co" }));
  t.mock.method(Users, "findById", () => lean({ _id: CUSTOMER, username: "Müştəri", email: EMAIL }));
  t.mock.method(Message, "distinct", async () => []);
  t.mock.method(Master, "exists", async () => (await wait(80), exists));
  const app = express();
  const server = http.createServer(app);
  const srv = setupSocket(server, app, []);
  await new Promise((r) => server.listen(0, r));
  const connect = async (id, role) => {
    const s = io(`http://localhost:${server.address().port}`, { transports: ["websocket"], auth: { token: jwt.sign({ id, role }, process.env.JWT_SECRET) } });
    await new Promise((ok, fail) => s.on("connect", ok).on("connect_error", fail));
    return s;
  };
  const master = await connect(MASTER, "master");
  const customer = await connect(CUSTOMER, "customer");
  t.after(() => (master.close(), customer.close(), srv.close()));
  const got = [];
  master.onAny((event, data) => event.startsWith("call:") && got.push([event, data.candidate ?? data.sdp ?? null]));
  return { customer, got };
}

test("təklif yoxlanılarkən gələn ICE namizədləri itmir və təklifdən sonra çatır", async (t) => {
  const { customer, got } = await start(t);
  customer.emit("call:offer", { to: MASTER, sdp: "sdp", callId: "c1" });
  customer.emit("call:ice", { to: MASTER, candidate: "ice1", callId: "c1" });
  customer.emit("call:ice", { to: MASTER, candidate: "ice2", callId: "c1" });
  await wait(300);
  assert.deepEqual(got, [["call:incoming", "sdp"], ["call:ice", "ice1"], ["call:ice", "ice2"]]);
});

test("yoxlama bitməmiş ləğv edilən zəng qarşı tərəfdə asılı qalmır", async (t) => {
  const { customer, got } = await start(t);
  customer.emit("call:offer", { to: MASTER, sdp: "sdp", callId: "c2" });
  customer.emit("call:end", { to: MASTER, callId: "c2" });
  await wait(300);
  assert.equal(got.at(-1)?.[0], "call:ended");
});

test("icazəsiz zəngin heç bir siqnalı ötürülmür", async (t) => {
  const { customer, got } = await start(t, false);
  const unavailable = new Promise((r) => customer.on("call:unavailable", r));
  customer.emit("call:offer", { to: MASTER, sdp: "sdp", callId: "c3" });
  customer.emit("call:ice", { to: MASTER, candidate: "ice", callId: "c3" });
  assert.equal((await unavailable).callId, "c3");
  await wait(100);
  assert.deepEqual(got, []);
});
