# Day 4 emblem plan: a container with a scoured barcode

## The object

A shipping container on the pier, its barcode a short pattern of coloured bars with one worn blank
patch: the damaged stripe the day repairs by finding the short loop that fills the gap.

## Palette

| Key | Token | Use |
| --- | --- | --- |
| `a` | `--cool-a` | lit top rail and left edge (light from the top left, as on days 1 and 3); a barcode bar |
| `m` | `--cool-mid` | container body |
| `d` | `--dim` | corrugation ridges, shaded right and bottom edges, the label, the scoured gap, the pier |
| `b` | `--cool-b` | a barcode bar; the water |
| `w` | `--warm-a` | the one warm accent: a barcode bar |

Five keys. The story's barcodes have six rainbow colours, but red is kept for warnings and the palette
allows five tokens, so the bars repeat three colours (`w b a`). The repeat is what matters: the
printer's loop is a short pattern laid down again and again.

## Sketch (the still, 16 by 16)

```
................
................
................
.aaaaaaaaaaaaaa.
.ammdmmdmmdmmdd.
.ammdmmdmmdmmdd.
.addddddddddddd.
.awbawbadddwbad.
.awbawbadddwbad.
.awbawbadddwbad.
.addddddddddddd.
.ammdmmdmmdmmdd.
.dddddddddddddd.
..d..........d..
dddddddddddddddd
.b..bb...b..bb..
```

- The container is 14 wide and 10 tall, side on, with a ridge every third column so its corrugation
  does not compete with the bars.
- The barcode is a dark label band, 3 rows tall, with the pattern `w b a` four times; the third repeat
  (columns 8 to 10) is scoured away to the dark label.
- Below: corner feet, the pier deck, and a line of waves.
- Silhouette at 1x: a long box on a plank over water. At 40 pixels the bars read as a striped band with
  a dark hole, which is the point.

## Motion

On hover the printer's loop fills the gap, one bar at a time, like the strip being reprinted.

| Frame | Shows |
| --- | --- |
| 0 (the still) | the scoured gap |
| 1 | gap column 8 becomes `w` |
| 2 | plus column 9 becomes `b` |
| 3 | plus column 10 becomes `a`: the barcode is whole |

4 frames at 4 fps, then back to the gap, one repair per second. Only the three gap pixels per row
change; the container and pier never move. Under reduced motion the seal shows frame 0.

## Checks when building

Render at 1x, 2x and as the seal next to the day 1 train and the day 3 pines with `extras-frames`;
confirm the box reads as a container (not a crate or a train car) at 40 pixels and that the gap is
visible as a hole in the stripes.
