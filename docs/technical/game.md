# The game in the page

The home page is an ordinary page of text, and also the level of a small platform game. A character walks on the words, sits on the title being read, and does a trick for each project. "Play this page" gives him to the visitor, who collects the full stops of every sentence.

The code is in `src/game/`. The pages know nothing of it, except for a few hooks in the markup (see [Adding a project](#adding-a-project)).

## The page as a level

`page.ts` splits the text into one `<span>` per word, and the large title into one per letter. It then measures them and makes a list of **grounds**: rectangles he can stand on. Words, letters and the button give way under his feet. The lines between sections, the top of the pictures, the end of the page and a line of selected text do not.

The top of a word is the top of its ink, so he stands on the "a" of "games" and not on the empty space above it.

Every word is in the page twice. The words he walks on are hidden from screen readers, and a hidden copy of the whole sentence is there for them.

On a phone the pictures are under the text, and are taller than a jump. `readPage` adds invisible **ledges** across them so that he can climb.

## One frame

1. `follow.ts` picks where he should be: the title nearest to the line being read. It starts a script that takes him there.
2. `step.ts` moves the world by steps of 1/120 of a second at most. A slow computer runs more steps per frame, so a jump has the same height on every screen.
3. In the game, the camera follows the ground he stands on.
4. `draw.ts` moves him, then draws the loose pieces (grains, confetti, shots) on a canvas over the page. The words stay HTML and move with CSS transforms.

All of it works on one plain object, the `State` of `state.ts`. `physics.ts`, `route.ts`, `pilot.ts`, `step.ts` and `stops.ts` never touch the page, so the tests run without a browser.

## How he moves

**One set of legs.** When he moves by himself he presses the same keys as the player: `pilot.ts` sets left, right, down and jump, and `physics.ts` cannot tell who pressed them.

**The jump** rises for as long as the key is held, up to a limit. A press shorter than 0.12 s is a hop: it goes through the line above and brings him back to the line he left.

**The route** is a shortest path over the grounds. From each one he can walk to a neighbour, jump up to `REACH` (253 px), or drop. `REACH` is 7% less than a full jump, as a margin. The planner counts on 90% of the distance he covers to the side in a drop.

**The layout must respect `REACH`.** A gap with no ground taller than that cuts the page in two. The first screen has a maximum height in `page.css` for this reason. `route.test.ts` checks every line of the home page at four window sizes, on layouts read from the browser into `fixtures/`.

After a change of layout or of content, read them again. Run `npm run dev`, set the window to each size, wait until he sits on the button, run this in the console, and paste the result into the file of that size:

```js
{
  const { edge, grounds, me, pageEnd, perches, view } = game;
  const r = n => Math.round(n * 10) / 10;
  copy(JSON.stringify({
    view: { width: view.width, height: view.height },
    edge: { left: r(edge.left), right: r(edge.right) },
    me: { w: r(me.w), h: r(me.h) },
    pageEnd: r(pageEnd),
    perches: perches.map(({ g, f }) => [grounds.indexOf(g), f]),
    grounds: grounds.map(g => [g.kind, r(g.x0), r(g.y0), r(g.w), r(g.h), r(g.size), r(g.baseline)]),
  }));
}
```

`game` is the `State`. It is there on the dev server and in a build made with `npx astro build --mode check`, never on the published site.

**On a phone** there are four buttons: left, right, down and jump. They press the keys of the keyboard. Down lets go of the line he stands on, which is the only way past the lines that cross the whole page.

## Scripts and tricks

A script is a generator. Each `yield` hands over a task, which is called at every step until it returns true:

```ts
yield goTo(s, title, 0.6);
yield wait(0.4);
yield hopUp(s);
```

Anything the visitor does (scrolling on, picking him up, starting the game) cancels the script.

A **toy** in `tricks/` is what a project adds to the level, both while reading (its `script`) and while playing. `tricks/index.ts` creates the toys whose project is on the page.

| `data-trick` | While reading | While playing |
| --- | --- | --- |
| `idle` | He sleeps on the title and wakes up rich | Waves of minions to jump on |
| `ai` | A "Uses AI" badge lands on his head | Each word he lands on gets a badge |
| `phone` | He runs through the game inside the phone | The phone shows the page live |
| `ship` | He shoots the title to pieces | He flies the ship for 12 seconds |

## Adding a project

Add it to `src/data/projects.ts`. A project with no picture and no trick shows as text, and its title and sentences become part of the level. Then read the layouts again, as above.

## When the game is not there

- **No JavaScript, or an error:** the page is complete and "Play this page" is hidden. `main.ts` catches an error at the start or in a frame, removes the character and shows all the words. The page waits for the script for 3 seconds at most. When the game starts later than that, the opening is skipped, since the page is already being read.
- **Reduced motion:** he sits on the button and nothing moves until "Play this page" is pressed. The keys do not start the game.
- **No view transitions in the browser:** the night theme appears at once, without the circle.
