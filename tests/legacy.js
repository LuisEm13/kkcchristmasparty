import { initial, person } from "../src/model.js";
export function oldEvent() {
  const d = initial();
  d.version = 1;
  delete d.voids;
  for (const k of ["exclude", "board", "individual"]) delete d.settings[k];
  Object.assign(d.settings, {
    name: "North Pole Party",
    rule: 2,
    music: 17,
    fullscreen: false,
  });
  Object.assign(d.config, {
    board: false,
    individual: true,
    mode: 2,
    picks: ["old"],
    duration: "5",
    count: "1",
  });
  d.prizes = [{ id: "old", name: "Hamper", category: "Major", available: 2 }];
  d.people = ["Chris", "Chris", "Holly"].map((name) => {
    const p = person(name);
    delete p.wins;
    return p;
  });
  const race = (n, index) => ({
    id: "id" + n,
    title: n === 1 ? "Race 1" : "Round " + n,
    date: 1000 * n,
    total: 3,
    duration: 30,
    count: 1,
    prizes: d.prizes,
    mode: 1,
    rule: 0,
    winners: [
      { ...d.people[index], place: 1, prize: d.prizes[0], claimed: true },
    ],
  });
  d.history = [race(3, 0), { ...race(2, 1), void: "Rehearsal" }, race(1, 2)];
  d.people[2].restored = ["id1"];
  return d;
}
export function pausedEvent() {
  const d = oldEvent();
  d.active = {
    id: "locked",
    title: "Next",
    demo: false,
    count: 1,
    duration: 5,
    rule: 2,
    mode: 2,
    prizes: d.prizes,
    awards: d.prizes,
    started: 1000,
    paused: 7700,
    music: true,
    sfx: true,
    board: false,
    individual: true,
    order: [2, 1].map((i, lane) => {
      const { name, id, look } = d.people[i];
      return { name, id, look, lane, duplicate: false };
    }),
  };
  return d;
}
