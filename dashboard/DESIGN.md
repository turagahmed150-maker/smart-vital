# Smart Vitals: design direction

This file records what the dashboard should look like and the reason behind each choice. The code follows it. Change this file first if the direction changes.

## Identity

A clinical tool for community nurses and doctors who check many patients a day. It should feel calm and trustworthy, like a well-kept paper chart, not a tech product. Colour is kept for clinical meaning: when something on screen is red, a patient needs attention.

**Design reads**
- **Dashboard:** a signed-in clinical monitoring app for nurses and doctors, in a calm paper-chart style. ENERGY 1 / RHYTHM 2 / MOTION 2.
- **Landing page:** a one-page explainer for markers and visitors, told as a scroll story. ENERGY 2 / RHYTHM 2 / MOTION 3.

## Choices and reasons

| Decision | Choice | Reason |
|---|---|---|
| Base colours | Warm sand canvas, deep moss ink | Warmer and easier on the eyes than white on a screen watched all day. Moss keeps the ink in the same family as the "normal" green, so a calm screen reads calm. |
| Accent | Clay, used only for the chapter numbers on the landing page and sign-in | The single brand accent. It is kept out of the dashboard so it never competes with the status colours. |
| Status colours | Green, amber and red, always with an icon and a word | These follow clinical early-warning convention. Colour is never the only signal, for colour-blind users. |
| Typeface | Atkinson Hyperlegible Next (text) and Atkinson Hyperlegible Mono (patient IDs, readings) | Designed by the Braille Institute for low-vision readers, with distinct 0/O and 1/l/I. A misread vital or patient ID is a clinical risk. |
| Labels | Sentence case, no wide tracking | Easier to read at small sizes. Uppercase is not used for emphasis. |
| Surfaces | Solid tiles with a thin border, no shadow | Readings change every few seconds. Flat, solid tiles keep the numbers the focal point and cost nothing to redraw. |
| Glass | Only on the dashboard top bar and the landing navigation | Content scrolls under these bars. A light blur keeps the page visible beneath them without losing the bar. |
| Shadow | Only on things that float: menus, dialogs, toasts, the selected segment, slider thumbs | Shadow marks elevation, so only elevated elements have it. |
| Glow | Only on a tile whose latest reading is Critical | The one glow on the screen is the patient who needs attention now. |
| Pulse | Critical tiles and Critical dots pulse three times when they turn Critical, then hold a steady ring | Draws the eye when a patient turns Critical without moving forever, in line with alarm practice. Reduced motion shows only the steady ring. |
| Icons | Lucide, at one stroke weight | The set covers the clinical glyphs needed (heart, thermometer, droplet, gauge) at one consistent weight. Each icon names a vital, a state or an action, never decoration. |
| Arrows | Only on the landing page's main call to action and the sign-in "back" link | They show direction where there is a real direction. |
| Empty values | `--` with a screen-reader label | Bedside monitors show `--` when there is no reading, so clinicians already know it. |
| Background | Plain canvas in the dashboard; one soft moss wash at the top of the landing page | The wash sets the landing page's mood. The dashboard has nothing behind the data. |

## Identity motif

The heartbeat trace appears as the logo mark, the ECG line on the sign-in screen and the 3D ribbon on the landing page. It changes colour from calm to Critical as the landing story scrolls.

## Motion

- **Dashboard:** short transitions only. Tiles fade in once, page changes cross-fade, and a new log row is highlighted briefly.
- **Landing page:** the 3D scene follows the scroll. Its idle motion stops 5 seconds after the visitor stops scrolling.
- **Sign-in:** the ECG line draws once.
- **Reduced motion:** with "reduce motion" switched on, all motion is replaced by fades or still frames.
