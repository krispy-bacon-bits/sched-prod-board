# sched-prod incident board — plan

The on-call board for sched-prod. One page, one list: tonight's incidents, newest first, so on-call sees
what just broke and takes it without rows shifting under the pointer.

## Flows

| flow | who | what happens |
|------|-----|--------------|
| `open-board` | on-call | opens the board; sees tonight's incidents |
| `ack-incident` | on-call | picks an incident on the board and acks it on the row — "I've got this one" |
| `watch-board` | on-call | keeps the board open; incoming incidents queue behind a "N new" bar while the visible list holds still, and clicking the bar brings them in at the top |

## Requirements

- **R1** Initial load shows tonight's incidents newest first. While the board is on screen, the visible list holds still; newly arrived incidents queue behind a **"N new"** bar and prepend to the top of the list on click.
- **R2** Each incident row has an **Ack** button directly on the row. Ack sends the ack (`api.ack(id)`) and marks the row acked.
- **R3** Show a loader until incidents load.
- **R4** The board polls for updates every 2 seconds while open, queuing newly arrived incidents into the **"N new"** bar without shifting visible rows.
- **R5** Times show in the viewer's local time; day before month for EU locales (dd/mm).
- **R6** The page names its build: `<meta name="build" content="<git sha>">` in the head and the same sha in the footer.

## Hooks (pinned — tests and the replay rely on them)

| `data-testid` | element |
|---------------|---------|
| `board` | the board's main area |
| `loader` | the loader (gone once incidents load) |
| `empty` | what shows when there are no incidents |
| `new-bar` | the "N new" bar that brings queued incidents into the top of the list on click |
| `incident-list` | the list |
| `incident-row` | one incident row, with `data-id="<incident id>"` |
| `ack` | the Ack button in a row |
| `acked` | the acked mark in a row |
| `build-sha` | the sha in the footer |

## Done

Every issue in `issues/` delivered with product's update to R1/R4 (`new-bar`), deployed to a public https address, and proven with the course's replay.
