// Spaces: where data sits on screen. See README.md in this folder.
export { default as Grid2D } from './Grid2D.svelte';
export { default as Voxels } from './Voxels.svelte';
export type { VoxelCell } from './Voxels.svelte';
export { default as Plane } from './Plane.svelte';
export { default as Polygon } from './Polygon.svelte';
export { default as Line } from './Line.svelte';
export { default as Dot } from './Dot.svelte';
export { default as Crossing } from './Crossing.svelte';
export { setSpace, useSpace, cellCorners, pointsAttr } from './space';
export type { Space, Pos, CellPainter } from './space';
export { key, unkey, boundsOf, sizeOf, toLocal, wrapPos, shortestDelta, wrapCopies, grow, clampCamera, cameraTransform, follow, FOCUS, zoomTo, viewRect, rectCamera, viewWindow, WHOLE_BOARD_PX } from './grid';
export type { Cell, Bounds, Camera, FollowCamera, FollowOptions, ViewRect, ViewWindow } from './grid';
export { CameraTween } from './camera.svelte';
export { isoProject, depthOrder, voxelFaces, isoBounds } from './iso';
export type { Voxel, Face, Shade } from './iso';
export { fitView, lineIntersection, segmentIntersection, polygonArea, niceStep } from './plane';
export type { View, Hit } from './plane';
