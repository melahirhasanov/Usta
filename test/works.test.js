const test = require("node:test");
const assert = require("node:assert/strict");
const { latestWorkIds, attachWorks } = require("../services/works");

const post = (id) => ({ _id: id, media: `${id}.jpg`, mediaType: "image", title: id });

test("siyahıda ustanın son 3 işi, yenidən köhnəyə", () => {
  const [m] = attachWorks([{ _id: "m", posts: ["a", "b", "c", "d"] }], ["b", "c", "d"].map(post));
  assert.deepEqual(m.works.map((w) => w.title), ["d", "c", "b"]);
});

test("nümunə profil, işsiz usta və silinmiş post", () => {
  assert.deepEqual(latestWorkIds({ isDemo: true, posts: ["a"] }), []);
  const [empty, missing] = attachWorks([{ _id: "1" }, { _id: "2", posts: ["yox", "a"] }], [post("a")]);
  assert.deepEqual(empty.works, []);
  assert.equal(missing.works.length, 1);
});
